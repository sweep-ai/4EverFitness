import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApplicant } from '../lib/applicant';
import { trackEvent } from '../lib/sweep';
import { brand } from './content';
import { EVENTS, QUESTIONS, STEP_EVENTS } from './config';
import { ContactConsent, ContactFields, toContactFields, useContactFields } from './forms.jsx';
import { submitApplication, submitApplicationProgress } from './submit';

const CONFIRM_MS = 380;

function isComplete(contact) {
  return Boolean(contact?.name && contact?.email && contact?.phone);
}

/**
 * Application on the training page. Contact details carry over from the opt-in,
 * so most leads only answer the 5 questions. Anyone who lands here without
 * opting in (retargeting, shared link) gets a contact step at the end.
 */
export default function ApplicationForm() {
  const navigate = useNavigate();
  const [stored] = useState(() => getApplicant());
  const needsContact = !isComplete(stored);
  const totalSteps = QUESTIONS.length + (needsContact ? 1 : 0);

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [selectedKey, setSelectedKey] = useState(null);
  const [dq, setDq] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const timer = useRef(null);
  const contactState = useContactFields();

  useEffect(() => () => timer.current && window.clearTimeout(timer.current), []);

  async function finish(nextAnswers, contact, qualified) {
    setSubmitting(true);
    await submitApplication(contact, nextAnswers, { qualified });
    if (qualified) {
      navigate('/booking');
    } else {
      setSubmitting(false);
      setDq(true);
    }
  }

  function handleAnswer(option) {
    if (selectedKey || submitting) return;
    const question = QUESTIONS[step];
    const nextAnswers = { ...answers, [question.id]: option.key };
    setAnswers(nextAnswers);
    setSelectedKey(option.key);

    trackEvent(STEP_EVENTS[step], { step: step + 1, question_id: question.id, answer: option.key });

    timer.current = window.setTimeout(() => {
      setSelectedKey(null);
      const disqualified = question.disqualify?.includes(option.key);
      if (disqualified) {
        trackEvent(EVENTS.disqualified, { step: step + 1, question_id: question.id, answer: option.key });
      }

      const isLastQuestion = step === QUESTIONS.length - 1;
      if (disqualified || isLastQuestion) {
        if (needsContact && !disqualified) {
          setStep(step + 1);
          return;
        }
        if (stored && isComplete(stored)) {
          void finish(nextAnswers, stored, !disqualified);
        } else if (disqualified) {
          setDq(true);
        }
        return;
      }
      // Keep the Sweep lead current so a drop-off still shows how far they got.
      if (stored && isComplete(stored)) {
        submitApplicationProgress(stored, nextAnswers, STEP_EVENTS[step]);
      }
      setStep(step + 1);
    }, CONFIRM_MS);
  }

  function handleContactSubmit(event) {
    event.preventDefault();
    contactState.touchAll();
    if (!contactState.validation.ok || submitting) return;
    void finish(answers, toContactFields(contactState.validation.values), true);
  }

  function handleBack() {
    if (step === 0 || submitting) return;
    setSelectedKey(null);
    setStep(step - 1);
  }

  const onContactStep = needsContact && step === QUESTIONS.length;
  const question = QUESTIONS[step];
  const progress = dq ? 100 : ((step + 1) / totalSteps) * 100;

  return (
    <section id="application-form" className="application-form" aria-labelledby="application-form-title">
      <div className="application-form-header">
        <h2 id="application-form-title" className="application-form-title">
          {dq ? (
            'Thanks For Stopping By'
          ) : (
            <>
              <span className="application-form-title-emphasis">Apply Here</span> to Start Your Transformation
            </>
          )}
        </h2>
        {!dq && (
          <>
            <p className="application-form-subtitle">Online 1:1 coaching · Built around your culture · 1 min</p>
            <span className="application-form-progress">
              {step + 1} / {totalSteps}
            </span>
          </>
        )}
      </div>

      <div
        className="application-form-progress-bar"
        role="progressbar"
        aria-valuenow={dq ? totalSteps : step + 1}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-label="Application progress"
      >
        <div className="application-form-progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="application-form-step-panel">
        {dq ? (
          <div className="application-form-step-content application-form-dq">
            <p className="application-form-dq-headline">Looks like now isn&apos;t the right time, and that&apos;s okay!</p>
            <p className="application-form-dq-subhead">
              Keep watching the free training and follow along on Instagram for more tips in the meantime.
            </p>
            <div className="application-form-resources">
              <a
                className="application-form-resource-link"
                href={brand.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram @andrewaguilarjr
              </a>
            </div>
          </div>
        ) : onContactStep ? (
          <form key="contact" className="application-form-step-content" onSubmit={handleContactSubmit} noValidate>
            <p className="application-form-question">
              Where should we send your call details?<span aria-hidden="true"> *</span>
            </p>
            <div className="application-form-field">
              <ContactFields idPrefix="application" state={contactState} />
              <ContactConsent />
            </div>
            <div className="application-form-actions">
              <button type="button" className="application-form-back" onClick={handleBack} disabled={submitting}>
                Back
              </button>
              <button
                type="submit"
                className="application-form-next"
                disabled={submitting || !contactState.validation.ok}
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        ) : (
          <div key={question.id} className="application-form-step-content">
            <p className="application-form-question" id={`application-question-${question.id}`}>
              {question.prompt}
              <span aria-hidden="true"> *</span>
            </p>
            <div
              className="application-form-field"
              role="radiogroup"
              aria-labelledby={`application-question-${question.id}`}
            >
              <div className={question.layout === 'yesno' ? 'application-form-yesno' : 'application-form-options'}>
                {question.options.map((option) => {
                  const selected = selectedKey === option.key;
                  const className = [
                    'application-form-option',
                    selected ? 'application-form-option--selected application-form-option--confirmed' : '',
                    selectedKey && !selected ? 'application-form-option--disabled' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button
                      key={option.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={className}
                      onClick={() => handleAnswer(option)}
                      disabled={Boolean(selectedKey) || submitting}
                    >
                      {question.layout !== 'yesno' ? (
                        <span className="application-form-option-key">{option.key}</span>
                      ) : null}
                      <span className="application-form-option-label">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {submitting ? <p className="application-form-hint">Submitting your application...</p> : null}
            {step > 0 && !submitting ? (
              <div className="application-form-actions">
                <button type="button" className="application-form-back" onClick={handleBack}>
                  Back
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
