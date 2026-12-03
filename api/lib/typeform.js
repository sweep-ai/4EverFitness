import { createHmac, timingSafeEqual } from 'node:crypto';

/** Live application form (embed 01KRW0G4XMBE99J37KH01WM165). */
export const TYPEFORM_FORM_ID = 'aegnCPHG';

// Readable keys for the form's questions, by field ref. Unknown refs fall back to the question title.
const QUESTION_KEYS = {
  '5a9b81b2-c854-4ad4-877c-ab3e3270e7a8': 'hispanic_latino',
  'ff24ef79-e379-44c2-89fa-150e0dcd6285': 'current_situation',
  '4f93a3d8-b8c1-4a2b-95fa-24590a41b000': 'goal_6_months',
  '3e34937d-fd6c-42e0-934f-f581549d7f6e': 'online_program_ok',
  '28060d4a-8029-4ed1-9808-42e0858d72cc': 'investment_readiness',
  '7b4cc9a6-c18e-4ba5-8a20-8bf53c08bb0f': 'full_name',
  '50dff76e-ac58-43f4-ae38-b472924fa7e4': 'phone',
  '442c56a5-7476-4e21-95a5-91f1e9e20d62': 'email',
  'ff1f8943-bd2a-45b3-b0d1-774c14379284': 'call_commitment',
  '73cf3ba5-feed-4b2d-b0aa-42b957ad564f': 'calendly_booking',
  '4ef-known-calendly': 'calendly_booking',
};

const ENDING_OUTCOMES = {
  'b1654df1-46c5-4cd8-94a5-f3feb4b2689b': 'qualified_booked',
  'a3693f8f-2139-4858-9d36-e0592b546c3b': 'disqualified',
};

/** Typeform signs the raw body: `Typeform-Signature: sha256=<base64 HMAC-SHA256>`. */
export function verifyTypeformSignature(rawBody, header, secret) {
  if (!secret || !header || !header.startsWith('sha256=')) return false;
  const expected = Buffer.from(
    `sha256=${createHmac('sha256', secret).update(rawBody).digest('base64')}`
  );
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function answerValue(answer) {
  switch (answer.type) {
    case 'choice':
      return answer.choice?.label ?? answer.choice?.other ?? null;
    case 'choices':
      return [...(answer.choices?.labels || []), ...(answer.choices?.other ? [answer.choices.other] : [])];
    case 'boolean':
      return answer.boolean ? 'yes' : 'no';
    case 'phone_number':
      return answer.phone_number;
    default: {
      if (answer.type && answer[answer.type] !== undefined) return answer[answer.type];
      const { type: _type, field: _field, ...rest } = answer;
      const values = Object.values(rest);
      return values.length === 1 ? values[0] : rest;
    }
  }
}

function slug(text) {
  return String(text || 'question')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
}

/** Flatten a webhook payload into what Sweep needs. */
export function parseTypeformWebhook(payload) {
  const response = payload?.form_response || {};
  const hidden = response.hidden || {};
  const titles = Object.fromEntries(
    (response.definition?.fields || []).map((field) => [field.ref, field.title])
  );

  const answers = {};
  for (const answer of response.answers || []) {
    const ref = answer.field?.ref;
    const key = QUESTION_KEYS[ref] || slug(titles[ref] || ref);
    answers[key] = answerValue(answer);
  }

  const partial = payload?.event_type ? payload.event_type !== 'form_response' : false;
  const outcome = partial
    ? 'in_progress'
    : ENDING_OUTCOMES[response.ending?.ref] || 'completed';

  const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

  return {
    formId: response.form_id,
    responseId: response.token,
    submittedAt: response.submitted_at || response.landed_at,
    partial,
    outcome,
    answers,
    visitorId: clean(hidden.visitor_id),
    sessionId: clean(hidden.session_id),
    fbclid: clean(hidden.fbclid),
    // Answers win; the hidden fields cover leads who skipped the contact questions.
    email: clean(answers.email) || clean(hidden.email),
    phone: clean(answers.phone) || clean(hidden.phone),
    name: clean(answers.full_name) || clean(hidden.name),
  };
}
