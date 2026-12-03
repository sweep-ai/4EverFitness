import { parseTypeformWebhook, TYPEFORM_FORM_ID, verifyTypeformSignature } from './lib/typeform.js';

/**
 * Typeform webhook → Sweep. Writes the application answers onto the lead's
 * `quiz_answers` (Sweep matches the lead by email). GHL is not touched.
 *
 * Only responses that came through our /training embed are processed: those
 * carry the Sweep `visitor_id` hidden field. Responses from other pages that
 * embed the same form (e.g. lp.andrew-aguilar-jr.com/coaching) are ignored.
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
  if (!lead.visitorId) {
    send(res, 200, { ok: true, skipped: 'not from the VSL funnel' });
    return;
  }
  if (!lead.email && !lead.phone) {
    send(res, 200, { ok: true, skipped: 'no email or phone to match' });
    return;
  }

  const funnelId = (env.SWEEP_FUNNEL_ID || env.VITE_FUNNEL_ID || '').trim();
  const apiBase = (env.SWEEP_API_BASE_URL || env.VITE_API_BASE_URL || 'https://api.sweepai.site').trim();
  if (!funnelId) {
    send(res, 500, { ok: false, error: 'Sweep funnel id is not configured' });
    return;
  }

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
      // Non-2xx makes Typeform retry the delivery.
      send(res, 502, { ok: false, error: `Sweep HTTP ${sweep.status}` });
      return;
    }
    send(res, 200, { ok: true, outcome: lead.outcome, partial: lead.partial });
  } catch (err) {
    console.error('[typeform-webhook] Sweep lead error', err);
    send(res, 502, { ok: false, error: 'Sweep request failed' });
  }
}
