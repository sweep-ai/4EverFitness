import { splitName, validateEmail, validateName, validatePhone } from './validate';

const APPLICANT_KEY = '4ef_applicant';
// Long enough to cover the follow-up sequence that links people back to /training.
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const URL_PARAMS = ['name', 'full_name', 'first_name', 'last_name', 'email', 'phone'];

function readStore(storage) {
  try {
    const raw = storage.getItem(APPLICANT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.saved_at && Date.now() - parsed.saved_at > MAX_AGE_MS) {
      storage.removeItem(APPLICANT_KEY);
      return null;
    }
    const { saved_at: _savedAt, ...contact } = parsed;
    return contact;
  } catch {
    return null;
  }
}

/**
 * Persist the lead's contact details. localStorage (not sessionStorage) so they
 * survive a new tab or a return visit from a follow-up email or text.
 */
export function saveApplicant(data) {
  if (typeof window === 'undefined' || !data) return;
  const value = JSON.stringify({ ...data, saved_at: Date.now() });
  try {
    localStorage.setItem(APPLICANT_KEY, value);
  } catch {
    try {
      sessionStorage.setItem(APPLICANT_KEY, value);
    } catch (err) {
      console.error('[4ef] failed to persist applicant', err);
    }
  }
}

export function getApplicant() {
  if (typeof window === 'undefined') return null;
  return readStore(localStorage) || readStore(sessionStorage);
}

/** True when the stored contact has everything the application needs. */
export function isCompleteApplicant(contact) {
  return Boolean(contact?.name && contact?.email && contact?.phone);
}

/**
 * Pick up contact details passed in the URL (e.g. a GHL follow-up link such as
 * /training?first_name={{contact.first_name}}&last_name=...&email=...&phone=...),
 * merge the valid ones into the stored applicant, and strip them from the
 * address bar so the PII doesn't end up in analytics or referrers.
 */
export function captureApplicantFromUrl() {
  if (typeof window === 'undefined') return getApplicant();
  const url = new URL(window.location.href);
  const params = url.searchParams;
  if (!URL_PARAMS.some((key) => params.has(key))) return getApplicant();

  const rawName =
    params.get('name') ||
    params.get('full_name') ||
    [params.get('first_name'), params.get('last_name')].filter(Boolean).join(' ');

  const incoming = {};
  const name = validateName(rawName);
  if (name.ok) Object.assign(incoming, { name: name.value, ...splitName(name.value) });
  const email = validateEmail(params.get('email'));
  if (email.ok) incoming.email = email.value;
  const phone = validatePhone(params.get('phone'));
  if (phone.ok) incoming.phone = phone.value;

  URL_PARAMS.forEach((key) => params.delete(key));
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);

  const merged = { ...(getApplicant() || {}), ...incoming };
  if (Object.keys(incoming).length) saveApplicant(merged);
  return Object.keys(merged).length ? merged : null;
}
