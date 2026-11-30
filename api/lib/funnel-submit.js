import { sendMetaCapi } from './meta-capi.js';

const GHL_BASE = 'https://services.leadconnectorhq.com';
const GHL_V1_BASE = 'https://rest.gohighlevel.com/v1';
const GHL_VERSION = '2021-07-28';
const GHL_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

function jsonHeaders(extra = {}) {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': GHL_UA,
    ...extra,
  };
}

async function readJson(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function splitName(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return { firstName: '', lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ') || parts[0],
  };
}

function ghlHeaders(token) {
  return jsonHeaders({
    Authorization: `Bearer ${token}`,
    Version: GHL_VERSION,
  });
}

async function ghlRequest(token, method, url, body) {
  const res = await fetch(url, {
    method,
    headers: ghlHeaders(token),
    body: body == null ? undefined : JSON.stringify(body),
  });
  const data = await readJson(res);
  return { ok: res.ok, status: res.status, data };
}

async function resolveLocationId(token, env) {
  if (env.GHL_LOCATION_ID) return env.GHL_LOCATION_ID;

  const search = await ghlRequest(token, 'GET', `${GHL_BASE}/locations/search?limit=5`);
  const locations = search.data?.locations || search.data?.location || [];
  if (Array.isArray(locations) && locations[0]?.id) return locations[0].id;

  const v1 = await fetch(`${GHL_V1_BASE}/locations/`, {
    method: 'GET',
    headers: jsonHeaders({ Authorization: `Bearer ${token}` }),
  });
  const v1Data = await readJson(v1);
  const v1Locations = v1Data?.locations || v1Data?.location;
  if (Array.isArray(v1Locations) && v1Locations[0]?.id) return v1Locations[0].id;
  if (v1Locations?.id) return v1Locations.id;

  return '';
}

const STAGES = {
  optin: {
    source: '4EverFitness VSL Opt-in',
    tags: ['4everfitness', 'vsl-funnel', 'vsl-optin'],
  },
  application: {
    source: '4EverFitness VSL Application',
    tags: ['4everfitness', 'vsl-funnel', 'vsl-application'],
  },
};

function stageConfig(fields) {
  return STAGES[fields.stage] || STAGES.optin;
}

function stageTags(fields) {
  const tags = [...stageConfig(fields).tags];
  if (fields.stage === 'application') tags.push(fields.qualified ? 'qualified' : 'disqualified');
  return tags;
}

function contactPayload(fields, locationId) {
  const { firstName, lastName } = splitName(fields.name);
  const payload = {
    firstName,
    lastName,
    name: fields.name,
    email: fields.email,
    phone: fields.phone,
    source: stageConfig(fields).source,
  };
  if (locationId) payload.locationId = locationId;
  return payload;
}

/**
 * Adds tags without replacing the ones already on the contact, so the
 * application step keeps the opt-in tags that started the GHL workflows.
 */
async function addGhlTags(token, contactId, tags) {
  if (!contactId || !tags.length) return { ok: false, error: 'No contact or tags' };
  const res = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/${contactId}/tags`, { tags });
  return { ok: res.ok, status: res.status, error: res.ok ? undefined : res.data?.message };
}

export async function createGhlContact(fields, env) {
  const token = (env.GHL_ACCESS_TOKEN || env.GHL_INTEGRATION_TOKEN || '').trim();
  if (!token) {
    return { ok: false, error: 'GHL_ACCESS_TOKEN is not configured' };
  }

  const locationId = await resolveLocationId(token, env);
  const payload = contactPayload(fields, locationId);

  if (locationId) {
    const upsert = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/upsert`, payload);
    if (upsert.ok) {
      const contactId = upsert.data?.contact?.id || upsert.data?.id;
      const tags = await addGhlTags(token, contactId, stageTags(fields));
      return { ok: true, contactId, new: upsert.data?.new, tags };
    }

    const created = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/`, { ...payload, tags: stageTags(fields) });
    if (created.ok) {
      return { ok: true, contactId: created.data?.contact?.id || created.data?.id };
    }

    return {
      ok: false,
      error: created.data?.message || upsert.data?.message || `GHL HTTP ${created.status}`,
      status: created.status || upsert.status,
    };
  }

  const v1 = await fetch(`${GHL_V1_BASE}/contacts/`, {
    method: 'POST',
    headers: jsonHeaders({ Authorization: `Bearer ${token}` }),
    body: JSON.stringify({ ...payload, tags: stageTags(fields) }),
  });
  const v1Data = await readJson(v1);
  if (v1.ok) {
    return { ok: true, contactId: v1Data?.contact?.id || v1Data?.id, data: v1Data };
  }

  return {
    ok: false,
    error:
      v1Data?.message ||
      'GHL locationId is required. Set GHL_LOCATION_ID (sub-account ID from Settings → Business Profile).',
    status: v1.status,
  };
}

/**
 * Server-side copy of the Sweep event + lead, as a backup for the browser call.
 * Uses the same event name and idempotency key the browser sent, so Sweep dedupes.
 */
export async function submitSweep(fields, env) {
  const apiBase = (env.VITE_API_BASE_URL || 'https://api.sweepai.site').replace(/\/$/, '');
  const funnelId = env.VITE_FUNNEL_ID;
  if (!funnelId) return { ok: false, error: 'VITE_FUNNEL_ID is not configured' };
  if (!fields.sweep_event || !fields.idempotency_key) return { ok: false, error: 'sweep_event missing' };

  const { firstName, lastName } = splitName(fields.name);
  const contact = { email: fields.email, name: fields.name, phone: fields.phone };
  const isApplication = fields.stage === 'application';
  const visitorId = fields.visitor_id || `visitor_${Date.now()}`;
  const sessionId = fields.session_id || `session_${Date.now()}`;

  const eventBody = {
    funnel_id: funnelId,
    event_name: fields.sweep_event,
    visitor_id: visitorId,
    session_id: sessionId,
    metadata: {
      form_id: fields.form_id,
      ...contact,
      first_name: firstName,
      last_name: lastName,
      contact,
      ...(isApplication ? { quiz_answers: fields.quiz_answers, qualified: Boolean(fields.qualified) } : {}),
    },
    event_timestamp: new Date().toISOString(),
    idempotency_key: fields.idempotency_key,
  };

  const leadBody = {
    funnel_id: funnelId,
    ...contact,
    first_name: firstName,
    last_name: lastName,
    source: isApplication ? 'vsl_application' : 'vsl_optin',
    funnel_step_reached: fields.sweep_event,
    ...(isApplication ? { quiz_answers: fields.quiz_answers } : {}),
    visitor_id: visitorId,
    session_id: sessionId,
  };

  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const [eventRes, leadRes] = await Promise.all([
    fetch(`${apiBase}/funnels/events`, { method: 'POST', headers, body: JSON.stringify(eventBody) }),
    fetch(`${apiBase}/funnels/leads`, { method: 'POST', headers, body: JSON.stringify(leadBody) }),
  ]);

  const eventData = await readJson(eventRes);
  const leadData = await readJson(leadRes);
  return {
    ok: eventRes.ok && leadRes.ok,
    event: { status: eventRes.status },
    lead: { status: leadRes.status },
    error: eventRes.ok && leadRes.ok ? undefined : eventData.detail || leadData.detail || leadData.message,
  };
}

const META_EVENTS = {
  optin: { eventName: 'Lead', customData: { content_name: 'VSL opt-in' } },
  application: { eventName: 'SubmitApplication', customData: { content_name: 'VSL application', status: 'qualified' } },
};

/** Opt-in → Lead; qualified application → SubmitApplication; DQ → no Meta event. */
function metaEventFor(fields) {
  if (fields.stage === 'application' && !fields.qualified) return null;
  if (!fields.event_id) return null;
  return META_EVENTS[fields.stage] || META_EVENTS.optin;
}

export async function handleFunnelSubmit(fields, env, req = { headers: {} }) {
  const meta = metaEventFor(fields);
  const [sweep, ghl, capi] = await Promise.all([
    submitSweep(fields, env).catch((err) => ({ ok: false, error: err.message })),
    createGhlContact(fields, env).catch((err) => ({ ok: false, error: err.message })),
    meta
      ? sendMetaCapi(env, req, {
          ...fields,
          eventName: meta.eventName,
          eventId: fields.event_id,
          eventSourceUrl: fields.event_source_url,
          customData: meta.customData,
        }).catch((err) => ({ ok: false, error: err.message }))
      : Promise.resolve({ ok: false, skipped: true }),
  ]);
  // GHL is what triggers the dialer and follow-up, so it decides success.
  return { ok: Boolean(ghl.ok || sweep.ok), sweep, ghl, capi };
}
