import { saveApplicant } from '../lib/applicant';
import { capiBrowserContext, generateEventId, PIXEL_ID, persistEventId, trackPixel, LEAD_KEY } from '../lib/meta';
import { FUNNEL_ID, getSessionId, getVisitorId, submitLead, trackEvent } from '../lib/sweep';
import { EVENTS, FORM_IDS } from './config';

const OPTIN_KEY = '4ef_optin_done';

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve({ ok: false, timeout: true }), ms))]);
}

async function postSubmit(payload) {
  try {
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) console.error('[submit] failed', payload.stage, data);
    return data;
  } catch (err) {
    console.error('[submit] network error', payload.stage, err);
    return { ok: false };
  }
}

function advancedMatching(contact) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  window.fbq('init', PIXEL_ID, {
    em: contact.email,
    ph: contact.phone,
    fn: contact.first_name,
    ln: contact.last_name,
    external_id: getVisitorId(),
  });
}

export function hasOptedIn() {
  try {
    return sessionStorage.getItem(OPTIN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Stage 1: opt-in. Fires Sweep `optin_submit` + lead, Meta Lead (pixel + CAPI),
 * and creates the GHL contact (which starts the dialer / follow-up workflows).
 * Resolves within ~2.5s so the redirect to the training never hangs.
 */
export async function submitOptIn(contact) {
  const sessionId = getSessionId();
  const visitorId = getVisitorId();

  saveApplicant(contact);
  try {
    sessionStorage.setItem(OPTIN_KEY, '1');
  } catch {
    /* ignore */
  }

  const idempotencyKey = `${FUNNEL_ID}_${EVENTS.optInSubmit}_${sessionId}_${FORM_IDS.optIn}`;
  trackEvent(EVENTS.optInSubmit, { form_id: FORM_IDS.optIn, ...contact, contact }, idempotencyKey);

  const leadEventId = persistEventId(LEAD_KEY, generateEventId('lead'));
  advancedMatching(contact);
  trackPixel('Lead', { content_name: 'VSL opt-in' }, leadEventId);

  const work = Promise.all([
    submitLead({
      ...contact,
      visitor_id: visitorId,
      session_id: sessionId,
      source: 'vsl_optin',
      funnel_step_reached: EVENTS.optInSubmit,
      notes: 'Opted in for the 4EverFitness free training (VSL funnel).',
    }),
    postSubmit({
      stage: 'optin',
      form_id: FORM_IDS.optIn,
      sweep_event: EVENTS.optInSubmit,
      idempotency_key: idempotencyKey,
      ...contact,
      visitor_id: visitorId,
      session_id: sessionId,
      event_id: leadEventId,
      ...capiBrowserContext(),
    }),
  ]);

  return withTimeout(work, 2500);
}

/**
 * Stage 2: application on the training page. Qualified applications fire Meta
 * SubmitApplication; disqualified ones are saved without a Meta event.
 */
export async function submitApplication(contact, answers, { qualified }) {
  const sessionId = getSessionId();
  const visitorId = getVisitorId();
  saveApplicant(contact);

  const idempotencyKey = `${FUNNEL_ID}_${EVENTS.applicationSubmit}_${sessionId}_${FORM_IDS.application}`;

  let applicationEventId;
  if (qualified) {
    // Disqualified leads already logged quiz_disqualified at the question they failed.
    trackEvent(
      EVENTS.applicationSubmit,
      { form_id: FORM_IDS.application, ...contact, contact, quiz_answers: answers },
      idempotencyKey
    );
    applicationEventId = generateEventId('application');
    advancedMatching(contact);
    trackPixel('SubmitApplication', { content_name: 'VSL application' }, applicationEventId);
  }

  const work = Promise.all([
    submitLead({
      ...contact,
      visitor_id: visitorId,
      session_id: sessionId,
      source: 'vsl_application',
      funnel_step_reached: qualified ? EVENTS.applicationSubmit : EVENTS.disqualified,
      quiz_answers: answers,
      notes: qualified
        ? 'Submitted the 4EverFitness VSL application (qualified).'
        : 'Submitted the 4EverFitness VSL application (disqualified).',
    }),
    postSubmit({
      stage: 'application',
      qualified,
      form_id: FORM_IDS.application,
      sweep_event: qualified ? EVENTS.applicationSubmit : undefined,
      idempotency_key: qualified ? idempotencyKey : undefined,
      ...contact,
      quiz_answers: answers,
      visitor_id: visitorId,
      session_id: sessionId,
      event_id: applicationEventId,
      ...capiBrowserContext(),
    }),
  ]);

  return withTimeout(work, 2500);
}
