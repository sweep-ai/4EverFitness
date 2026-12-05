import { saveApplicant } from '../lib/applicant';
import { capiBrowserContext, getApplicationEventId, LEAD_KEY, PIXEL_ID, sessionEventId, trackPixelOnce } from '../lib/meta';
import { FUNNEL_ID, getSessionId, getVisitorId, submitLead, trackEvent, trackEventOnce } from '../lib/sweep';
import { EVENTS, FORM_IDS } from './config';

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

/**
 * Stage 1: opt-in. Fires Sweep `optin_submit` + lead (browser only), Meta Lead
 * (pixel + CAPI), and creates the GHL contact (which starts the dialer / follow-up).
 * Resolves within ~2.5s so the redirect to the training never hangs.
 */
export async function submitOptIn(contact) {
  const sessionId = getSessionId();
  const visitorId = getVisitorId();

  saveApplicant(contact);

  trackEventOnce(EVENTS.optInSubmit, { form_id: FORM_IDS.optIn, ...contact, contact }, FORM_IDS.optIn);

  // One Lead per session: a second submit (back button, edited details) reuses
  // the id, so the pixel doesn't fire again and Meta dedupes the server copy.
  const leadEventId = sessionEventId(LEAD_KEY, 'lead');
  advancedMatching(contact);
  trackPixelOnce('Lead', { content_name: 'VSL opt-in' }, leadEventId);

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

  let applicationEventId;
  if (qualified) {
    // Disqualified leads already logged quiz_disqualified at the question they failed.
    trackEventOnce(
      EVENTS.applicationSubmit,
      { form_id: FORM_IDS.application, ...contact, contact, quiz_answers: answers },
      FORM_IDS.application
    );
    // Same id for the session, so a reload of /training can't count a second application.
    applicationEventId = getApplicationEventId();
    advancedMatching(contact);
    trackPixelOnce('SubmitApplication', { content_name: 'VSL application' }, applicationEventId);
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

const PARTIAL_SENT_KEY = '4ef_optin_partial_sent';

// Sweep counts step events per event, so log optin_partial once per session even
// when the lead is updated twice (email, then phone).
function trackPartialOnce() {
  try {
    if (sessionStorage.getItem(PARTIAL_SENT_KEY)) return;
    sessionStorage.setItem(PARTIAL_SENT_KEY, '1');
  } catch {
    // Storage blocked: the idempotency key below still dedupes on the server.
  }
  const sessionId = getSessionId();
  trackEvent(
    EVENTS.optInPartial,
    { form_id: FORM_IDS.optIn, partial: true },
    `${FUNNEL_ID}_${EVENTS.optInPartial}_${sessionId}_${FORM_IDS.optIn}`
  );
}

/**
 * Partial opt-in: someone typed a valid email or phone but hasn't submitted yet.
 * Goes to Sweep only (never GHL or Meta), so the dialer never calls an unsubmitted
 * lead and Meta only sees a Lead on submit. Flagged `partial` so Sweep keeps it out
 * of opt-in counts and the lead digest; the full submit later matches the same Sweep
 * record by email/phone and completes it.
 */
export function submitPartialOptIn(fields) {
  const { email, phone, name, first_name, last_name } = fields;
  if (!email && !phone) return;
  trackPartialOnce();
  void submitLead({
    ...(name ? { name, first_name, last_name } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    visitor_id: getVisitorId(),
    session_id: getSessionId(),
    source: 'vsl_optin_partial',
    funnel_step_reached: EVENTS.optInPartial,
    // Sweep stores it but doesn't count it as an opt-in until the form is submitted.
    partial: true,
  });
}

/**
 * Application progress: after each answer, update the lead with the answers so
 * far and the step reached, so an applicant who drops off still shows how far
 * they got. Sweep only; needs the opt-in contact to match the record.
 */
export function submitApplicationProgress(contact, answers, stepEvent) {
  if (!contact?.email && !contact?.phone) return;
  void submitLead({
    ...contact,
    visitor_id: getVisitorId(),
    session_id: getSessionId(),
    source: 'vsl_application_partial',
    funnel_step_reached: stepEvent,
    quiz_answers: answers,
  });
}
