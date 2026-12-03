import { buildCapiEvent, buildUserData, sendCapiEvents } from './lib/capi.js';
import { tagPaidApplication } from './lib/funnel-submit.js';
import { parseTypeformWebhook, TYPEFORM_FORM_ID, verifyTypeformSignature } from './lib/typeform.js';

/**
 * Typeform webhook → Sweep and GHL.
 *
 * Sweep: writes the application answers onto the lead's `quiz_answers` (Sweep
 * matches the lead by email). Only responses from our /training embed go to
 * Sweep: those carry the `visitor_id` hidden field. Responses from other pages
 * that embed the same form (e.g. lp.andrew-aguilar-jr.com/coaching) are not ours
 * to attribute.
 *
 * GHL: every completed response (any page) gets its answers written to the
 * contact and the "trigger: paid application completed" tag, which starts the
 * "1. Application Submitted -> Update Pipeline" workflow. Partial responses
 * don't. Booking tags stay with Typeform's Zapier integration.
 *
 * Meta: a booked response from our embed (has `visitor_id`) sends Schedule
 * through the Conversions API with event_id `schedule_<response token>`, the
 * same id the browser uses (src/lib/booking.js), so Meta keeps one. This is the
 * backup for leads who book and close the tab before the browser fires.
 */

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

// Read the raw body ourselves (never touch req.body): the signature is over the exact bytes.
function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('error', reject);
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function stepFor(outcome, env) {
  if (outcome === 'qualified_booked') return env.VITE_EVT_SCHEDULE || 'call_scheduled';
  if (outcome === 'disqualified') return env.VITE_EVT_DQ || 'quiz_disqualified';
  return undefined;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    send(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const env = process.env;
  const raw = await readRawBody(req);
  const signature = req.headers['typeform-signature'];
  if (!verifyTypeformSignature(raw, signature, env.TYPEFORM_WEBHOOK_SECRET)) {
    send(res, 401, { ok: false, error: 'Invalid signature' });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    send(res, 400, { ok: false, error: 'Invalid JSON' });
    return;
  }

  const lead = parseTypeformWebhook(payload);
  // 200 on skips so Typeform doesn't retry (or disable the webhook) for responses we don't want.
  if (lead.formId !== TYPEFORM_FORM_ID) {
    send(res, 200, { ok: true, skipped: 'other form' });
    return;
  }
  if (!lead.email && !lead.phone) {
    send(res, 200, { ok: true, skipped: 'no email or phone to match' });
    return;
  }

  // Sweep first: a Sweep failure returns 502 before GHL runs, so Typeform's retry
  // can't add the GHL trigger tag twice (each add restarts the workflow).
  if (lead.visitorId) {
    const sweep = await sendToSweep(lead, env);
    if (!sweep.ok) {
      send(res, 502, { ok: false, error: sweep.error });
      return;
    }
  }

  let ghl = { skipped: 'partial response' };
  if (!lead.partial) {
    ghl = await tagPaidApplication(lead, env).catch((err) => ({ ok: false, error: err.message }));
    if (!ghl.ok) {
      const status = ghl.tag?.status || ghl.status;
      console.error('[typeform-webhook] GHL failed', status, ghl.tag?.error || ghl.error);
      // Retry only what can recover (GHL down or rate-limited): a non-2xx makes
      // Typeform retry, and Sweep's lead upsert is safe to repeat. A setup error
      // answers 200, because repeated failures can make Typeform disable the
      // webhook, and Sweep would stop getting applications too.
      if (!status || status === 429 || status >= 500) {
        send(res, 502, { ok: false, error: `GHL: ${ghl.tag?.error || ghl.error || 'failed'}` });
        return;
      }
    }
  }

  // Last and never a retry: a non-2xx here would make Typeform resend, and the
  // GHL tag above would restart its workflow.
  const meta = await sendScheduleEvent(lead, env).catch((err) => ({ ok: false, error: err.message }));
  if (meta && !meta.ok) console.error('[typeform-webhook] Meta Schedule failed', meta.status, meta.error);

  send(res, 200, {
    ok: true,
    outcome: lead.outcome,
    partial: lead.partial,
    sweep: lead.visitorId ? 'sent' : 'skipped: not from the VSL funnel',
    ghl: ghl.ok ? 'tagged' : ghl.skipped || `failed: ${ghl.tag?.error || ghl.error}`,
    meta: meta ? (meta.ok ? meta.skipped || 'sent' : `failed: ${meta.error}`) : 'skipped',
  });
}

const SITE_URL = 'https://4everfitness-one.vercel.app';

/** Same id as the browser's Schedule for this response (src/lib/booking.js). */
export function scheduleEventId(responseId) {
  return responseId ? `schedule_${responseId}` : undefined;
}

function splitName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return { first_name: parts[0] || '', last_name: parts.slice(1).join(' ') };
}

/** Booked response from our embed → Meta Schedule (CAPI), deduped with the browser. */
export async function sendScheduleEvent(lead, env) {
  if (lead.partial || lead.outcome !== 'qualified_booked' || !lead.visitorId) return null;
  const eventId = scheduleEventId(lead.responseId);
  if (!eventId) return { ok: false, error: 'No response id for the event id' };

  const submittedMs = Date.parse(lead.submittedAt) || Date.now();
  const userData = buildUserData({
    email: lead.email,
    phone: lead.phone,
    ...splitName(lead.name),
    visitor_id: lead.visitorId,
    ...(lead.fbclid ? { fbc: `fb.1.${submittedMs}.${lead.fbclid}` } : {}),
  });
  const event = buildCapiEvent({
    eventName: 'Schedule',
    eventId,
    eventTime: Math.floor(submittedMs / 1000),
    eventSourceUrl: `${(env.PUBLIC_SITE_URL || SITE_URL).replace(/\/$/, '')}/training`,
    userData,
    customData: { content_name: 'Strategy call booked' },
  });
  return sendCapiEvents(env, [event]);
}

async function sendToSweep(lead, env) {
  const funnelId = (env.SWEEP_FUNNEL_ID || env.VITE_FUNNEL_ID || '').trim();
  const apiBase = (env.SWEEP_API_BASE_URL || env.VITE_API_BASE_URL || 'https://api.sweepai.site').trim();
  if (!funnelId) return { ok: false, error: 'Sweep funnel id is not configured' };

  const step = stepFor(lead.outcome, env);
  const body = {
    funnel_id: funnelId,
    ...(lead.email ? { email: lead.email } : {}),
    ...(lead.phone ? { phone: lead.phone } : {}),
    ...(lead.name ? { name: lead.name } : {}),
    visitor_id: lead.visitorId,
    ...(lead.sessionId ? { session_id: lead.sessionId } : {}),
    source: 'typeform_application',
    ...(step ? { funnel_step_reached: step } : {}),
    quiz_answers: {
      ...lead.answers,
      typeform_response_id: lead.responseId,
      typeform_outcome: lead.outcome,
      typeform_submitted_at: lead.submittedAt,
    },
    ...(lead.partial
      ? {}
      : { notes: `Typeform application ${lead.outcome.replace('_', ' ')} (response ${lead.responseId}).` }),
  };

  try {
    const sweep = await fetch(`${apiBase}/funnels/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!sweep.ok) {
      const detail = await sweep.text().catch(() => '');
      console.error('[typeform-webhook] Sweep lead failed', sweep.status, detail.slice(0, 300));
      return { ok: false, error: `Sweep HTTP ${sweep.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('[typeform-webhook] Sweep lead error', err);
    return { ok: false, error: 'Sweep request failed' };
  }
}
