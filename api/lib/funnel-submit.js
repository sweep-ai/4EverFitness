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

// The source field tells the stage apart. The opt-in adds OPTIN_TAG after the
// contact is saved (it starts the follow-up nurture); the application's GHL
// trigger is added by the Typeform webhook (tagPaidApplication), which has the
// answers its workflow branches on.
const STAGES = {
  optin: { source: '4EverFitness VSL Opt-in' },
  application: { source: '4EverFitness VSL Application' },
};

function stageConfig(fields) {
  return STAGES[fields.stage] || STAGES.optin;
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

/** Adds tags without replacing the ones already on the contact. */
async function addGhlTags(token, contactId, tags) {
  if (!contactId || !tags.length) return { ok: false, error: 'No contact or tags' };
  const res = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/${contactId}/tags`, { tags });
  return { ok: res.ok, status: res.status, error: res.ok ? undefined : res.data?.message };
}

/**
 * Tag that starts GHL's "1. Application Submitted -> Follow-Up" nurture on every
 * completed opt-in. Booking ("booked: strategy session", from Zapier) takes the
 * contact out of it in "2. Call Booked -> Update Pipeline".
 */
export const OPTIN_TAG = 'trigger: vsl opt-in completed';

/** Pipeline and stage an opt-in lands in, matched by name unless IDs are set. */
const OPTIN_PIPELINE_NAME = 'Koa - SALES';
const OPTIN_STAGE_NAME = 'Inquired (Not Booked)';

function sameName(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

async function resolveOptInStage(token, locationId, env) {
  if (env.GHL_OPTIN_PIPELINE_ID && env.GHL_OPTIN_STAGE_ID) {
    return { pipelineId: env.GHL_OPTIN_PIPELINE_ID, stageId: env.GHL_OPTIN_STAGE_ID };
  }
  const res = await ghlRequest(
    token,
    'GET',
    `${GHL_BASE}/opportunities/pipelines?locationId=${encodeURIComponent(locationId)}`
  );
  if (!res.ok) return { error: res.data?.message || `GHL pipelines HTTP ${res.status}`, status: res.status };
  const pipelineName = env.GHL_OPTIN_PIPELINE_NAME || OPTIN_PIPELINE_NAME;
  const stageName = env.GHL_OPTIN_STAGE_NAME || OPTIN_STAGE_NAME;
  const pipeline = (res.data?.pipelines || []).find((p) => sameName(p.name, pipelineName));
  if (!pipeline) return { error: `Pipeline "${pipelineName}" not found` };
  const stage = (pipeline.stages || []).find((st) => sameName(st.name, stageName));
  if (!stage) return { error: `Stage "${stageName}" not found in "${pipelineName}"` };
  return { pipelineId: pipeline.id, stageId: stage.id };
}

/**
 * Opt-in → an open opportunity in the sales pipeline at "Inquired (Not Booked)".
 * Skips the contact if it already has one in that pipeline, so a repeat opt-in
 * never moves a lead back a stage. The application's Update Pipeline workflow
 * runs "Find Opportunity" first, so it reuses this one instead of adding a second.
 */
async function ensureOptInOpportunity(token, locationId, contactId, fields, env) {
  if (!contactId) return { ok: false, error: 'No contact id' };
  const target = await resolveOptInStage(token, locationId, env);
  if (target.error) return { ok: false, error: target.error, status: target.status };

  const search = await ghlRequest(
    token,
    'GET',
    `${GHL_BASE}/opportunities/search?location_id=${encodeURIComponent(locationId)}` +
      `&contact_id=${encodeURIComponent(contactId)}&pipeline_id=${encodeURIComponent(target.pipelineId)}`
  );
  if (!search.ok) {
    return { ok: false, error: search.data?.message || `GHL search HTTP ${search.status}`, status: search.status };
  }
  const existing = search.data?.opportunities?.[0];
  if (existing) return { ok: true, existing: true, id: existing.id };

  const created = await ghlRequest(token, 'POST', `${GHL_BASE}/opportunities/`, {
    locationId,
    pipelineId: target.pipelineId,
    pipelineStageId: target.stageId,
    contactId,
    name: fields.name || fields.email || 'VSL opt-in',
    status: 'open',
    source: stageConfig(fields).source,
  });
  if (!created.ok) {
    return { ok: false, error: created.data?.message || `GHL opportunity HTTP ${created.status}`, status: created.status };
  }
  return { ok: true, created: true, id: created.data?.opportunity?.id || created.data?.id };
}

export async function createGhlContact(fields, env) {
  const token = (env.GHL_ACCESS_TOKEN || env.GHL_INTEGRATION_TOKEN || '').trim();
  if (!token) {
    return { ok: false, error: 'GHL_ACCESS_TOKEN is not configured' };
  }

  const locationId = await resolveLocationId(token, env);
  const payload = contactPayload(fields, locationId);

  if (locationId) {
    let contactId = '';
    let isNew;
    const upsert = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/upsert`, payload);
    if (upsert.ok) {
      contactId = upsert.data?.contact?.id || upsert.data?.id;
      isNew = upsert.data?.new;
    } else {
      const created = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/`, payload);
      if (created.ok) contactId = created.data?.contact?.id || created.data?.id;
      else {
        return {
          ok: false,
          error: created.data?.message || upsert.data?.message || `GHL HTTP ${created.status}`,
          status: created.status || upsert.status,
        };
      }
    }

    const result = { ok: true, contactId, new: isNew };
    if (fields.stage !== 'application') {
      // The contact is saved either way; a pipeline or tag failure is reported, not fatal.
      // Opportunity first, so the nurture the tag starts finds the lead in the pipeline.
      result.opportunity = await ensureOptInOpportunity(token, locationId, contactId, fields, env).catch((err) => ({
        ok: false,
        error: err.message,
      }));
      result.tag = await addGhlTags(token, contactId, [OPTIN_TAG]).catch((err) => ({ ok: false, error: err.message }));
    }
    return result;
  }

  const v1 = await fetch(`${GHL_V1_BASE}/contacts/`, {
    method: 'POST',
    headers: jsonHeaders({ Authorization: `Bearer ${token}` }),
    body: JSON.stringify(payload),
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

/** Tag that starts GHL's "1. Application Submitted -> Update Pipeline" workflow. */
export const PAID_APPLICATION_TAG = 'trigger: paid application completed';

/**
 * 4EVER FITNESS custom fields that "1. Application Submitted -> Update Pipeline"
 * reads. Its qualified branch needs How Serious not containing "Just exploring
 * options" and Is Hispanic/Latino 2 containing "True". IDs are this GHL
 * location's; override with GHL_FIELD_IDS (JSON) if the fields are rebuilt.
 */
const DEFAULT_FIELD_IDS = {
  hispanic: 'XsNNo38PfO8r2XU7pAV9', // Is Hispanic/Latino
  hispanic2: 'Hnl4zmY5ux6PZpc6UfGG', // Is Hispanic/Latino 2 (the workflow's check)
  currentSituation: 'c6eg03eePXhLQdgOEs07', // Current Situation
  primaryGoal: 'DmKlRgyN6lqD3WbiFDEr', // Primary Goal
  howSerious: 'jy8fN7KSa1nJalyAgNfR', // How Serious (the workflow's check)
  fbclid: '5sJeOEXcVQRiIKt9koHx', // FBCLID (read by the workflow's Meta event)
};

function fieldIds(env) {
  try {
    return { ...DEFAULT_FIELD_IDS, ...(env.GHL_FIELD_IDS ? JSON.parse(env.GHL_FIELD_IDS) : {}) };
  } catch {
    return DEFAULT_FIELD_IDS;
  }
}

function asText(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return String(value).trim();
}

/** Typeform yes/no or "Yes"/"Sí" → the "True"/"False" text the workflow compares. */
function trueFalse(value) {
  const text = asText(value).toLowerCase();
  if (!text) return '';
  return /^(yes|s[ií]|true)(?![a-z])/.test(text) ? 'True' : 'False';
}

/** Application answers (Typeform keys) → GHL customFields, skipping blanks. */
export function applicationCustomFields(answers = {}, extra = {}, env = {}) {
  const ids = fieldIds(env);
  const hispanic = trueFalse(answers.hispanic_latino);
  const values = {
    hispanic,
    hispanic2: hispanic,
    currentSituation: asText(answers.current_situation),
    primaryGoal: asText(answers.goal_6_months),
    // The Typeform's readiness question replaced the old "How serious" one (both
    // are the disqualify gate); this mapping needs one live response to confirm.
    howSerious: asText(answers.investment_readiness),
    fbclid: asText(extra.fbclid),
  };
  return Object.entries(values)
    .filter(([key, value]) => value && ids[key])
    .map(([key, value]) => ({ id: ids[key], field_value: value }));
}

/**
 * Completed application → GHL: write the answers the Update Pipeline workflow
 * branches on, then add its trigger tag. Fields go first so the workflow reads
 * them when the tag starts it. Never sets source or other tags, so whatever
 * created the contact (the opt-in, or Typeform's Zapier) keeps its own.
 */
export async function tagPaidApplication({ name, email, phone, answers, fbclid }, env) {
  const token = (env.GHL_ACCESS_TOKEN || env.GHL_INTEGRATION_TOKEN || '').trim();
  if (!token) return { ok: false, error: 'GHL_ACCESS_TOKEN is not configured' };
  if (!email && !phone) return { ok: false, error: 'No email or phone' };

  const locationId = await resolveLocationId(token, env);
  if (!locationId) return { ok: false, error: 'GHL locationId is not configured' };

  const { firstName, lastName } = splitName(name);
  const payload = {
    locationId,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(name ? { name, firstName, lastName } : {}),
    customFields: applicationCustomFields(answers, { fbclid }, env),
  };

  const upsert = await ghlRequest(token, 'POST', `${GHL_BASE}/contacts/upsert`, payload);
  if (!upsert.ok) {
    return { ok: false, status: upsert.status, error: upsert.data?.message || `GHL HTTP ${upsert.status}` };
  }
  const contactId = upsert.data?.contact?.id || upsert.data?.id;
  const tag = await addGhlTags(token, contactId, [PAID_APPLICATION_TAG]);
  return { ok: Boolean(tag.ok), contactId, tag };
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
  // Sweep gets the lead and events from the browser only (serialized there), so
  // the server never races it into a duplicate Sweep record.
  const [ghl, capi] = await Promise.all([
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
  // GHL holds the contact the team works from, so it decides success.
  return { ok: Boolean(ghl.ok), ghl, capi };
}
