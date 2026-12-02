import { useMemo, useState } from 'react';
import {
  PHONE_COUNTRIES,
  countryCallingCode,
  formatPhoneInput,
  splitName,
  validateEmail,
  validateName,
  validatePhone,
} from '../lib/validate';

export function validateOptIn({ name, email, phone, country }) {
  const n = validateName(name);
  const e = validateEmail(email);
  const p = validatePhone(phone, country);
  return {
    ok: n.ok && e.ok && p.ok,
    values: { name: n.value, email: e.value, phone: p.value },
    errors: {
      name: n.ok ? '' : n.error,
      email: e.ok ? '' : e.error,
      phone: p.ok ? '' : p.error,
    },
  };
}

export function toContactFields(values) {
  const { first_name, last_name } = splitName(values.name);
  return {
    name: values.name,
    first_name,
    last_name,
    email: values.email,
    phone: values.phone,
  };
}

const EMPTY = { name: '', email: '', phone: '', country: 'US' };

/** Name, email and phone fields with inline validation. */
export function useContactFields(initial = EMPTY) {
  const [contact, setContact] = useState({ ...EMPTY, ...initial });
  const [touched, setTouched] = useState({});
  const validation = useMemo(() => validateOptIn(contact), [contact]);

  const setField = (field, value) => setContact((prev) => ({ ...prev, [field]: value }));
  const touchAll = () => setTouched({ name: true, email: true, phone: true });

  return { contact, touched, setTouched, setField, touchAll, validation };
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="application-form-field-error" role="alert">
      {message}
    </p>
  );
}

export function ContactFields({ idPrefix, state, onFieldBlur }) {
  const { contact, touched, setTouched, setField, validation } = state;
  const blur = (field) => {
    setTouched((t) => ({ ...t, [field]: true }));
    onFieldBlur?.(field);
  };
  const showError = (field) => (touched[field] ? validation.errors[field] : '');

  return (
    <div className="application-form-contact-fields">
      <div className="application-form-contact-field">
        <label className="funnel-visually-hidden" htmlFor={`${idPrefix}-name`}>
          Full name
        </label>
        <input
          id={`${idPrefix}-name`}
          className={`application-form-input${showError('name') ? ' application-form-input--error' : ''}`}
          type="text"
          autoComplete="name"
          placeholder="Full name"
          value={contact.name}
          onChange={(e) => setField('name', e.target.value)}
          onBlur={() => blur('name')}
        />
        <FieldError id={`${idPrefix}-name-error`} message={showError('name')} />
      </div>

      <div className="application-form-contact-field">
        <label className="funnel-visually-hidden" htmlFor={`${idPrefix}-email`}>
          Best email
        </label>
        <input
          id={`${idPrefix}-email`}
          className={`application-form-input${showError('email') ? ' application-form-input--error' : ''}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Best email"
          value={contact.email}
          onChange={(e) => setField('email', e.target.value)}
          onBlur={() => blur('email')}
        />
        <FieldError id={`${idPrefix}-email-error`} message={showError('email')} />
      </div>

      <div className="application-form-contact-field">
        <label className="funnel-visually-hidden" htmlFor={`${idPrefix}-phone`}>
          Phone number
        </label>
        <div className="funnel-phone-row">
          <select
            aria-label="Country code"
            className="application-form-input funnel-phone-country"
            value={contact.country}
            onChange={(e) => {
              setField('country', e.target.value);
              setField('phone', '');
            }}
          >
            {PHONE_COUNTRIES.map((c) => (
              <option key={c.iso} value={c.iso}>
                {c.iso} {countryCallingCode(c.iso)}
              </option>
            ))}
          </select>
          <input
            id={`${idPrefix}-phone`}
            className={`application-form-input${showError('phone') ? ' application-form-input--error' : ''}`}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Phone number"
            value={contact.phone}
            onChange={(e) => setField('phone', formatPhoneInput(e.target.value, contact.country))}
            onBlur={() => blur('phone')}
          />
        </div>
        <FieldError id={`${idPrefix}-phone-error`} message={showError('phone')} />
      </div>
    </div>
  );
}

/** Express-consent copy for the dialer and SMS follow-up. */
export function ContactConsent() {
  return (
    <p className="funnel-consent">
      By submitting, you agree that 4EverFitness may call and text you at the number above about the free training
      and coaching, including with automated technology. Consent is not a condition of purchase. Msg &amp; data rates
      may apply. Reply STOP to opt out.
    </p>
  );
}
