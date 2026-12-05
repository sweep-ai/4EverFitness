import { createWidget } from '@typeform/embed';
import '@typeform/embed/build/css/widget.css';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { captureApplicantFromUrl, isCompleteApplicant } from '../lib/applicant';
import { recordCallScheduled, typeformScheduleEventId } from '../lib/booking';
import { getSessionId, getVisitorId, trackEventOnce } from '../lib/sweep';
import { EVENTS, FORM_IDS, STEP_EVENTS, TYPEFORM } from './config';
import { submitApplication } from './submit';

/**
 * The live Typeform application (same form and settings as the embed on
 * lp.andrew-aguilar-jr.com/coaching). Typeform runs the questions, the
 * disqualifiers and the Calendly booking; this component only mirrors its
 * progress into Sweep / GHL / Meta and sends bookers to /post-booking.
 *
 *  - Answering one of the 5 screening questions → quiz_start / quiz_step_2..5
 *  - Reaching the Calendly question             → qualified application
 *  - Submitting after the Calendly question     → call booked → /post-booking
 *  - Submitting without reaching it             → disqualified
 */
export default function TypeformApplication() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const contact = captureApplicantFromUrl();
    const hasContact = isCompleteApplicant(contact);
    let currentRef = null;
    let reachedBooking = false;
    let applicationSent = false;

    // Fire the Sweep step event for the screening question that was just answered,
    // once per session (going back and forward in the form doesn't count it again).
    function trackAnswered(questionRef) {
      const index = TYPEFORM.screeningRefs.indexOf(questionRef);
      if (index === -1 || !STEP_EVENTS[index]) return index;
      trackEventOnce(STEP_EVENTS[index], { step: index + 1, question_id: questionRef, source: 'typeform' });
      return index;
    }

    // Position in the form: the 5 screening questions first, everything after them later.
    function formOrder(ref) {
      const index = TYPEFORM.screeningRefs.indexOf(ref);
      return index === -1 ? TYPEFORM.screeningRefs.length : index;
    }

    function sendApplication(qualified) {
      if (applicationSent) return;
      applicationSent = true;
      if (hasContact) {
        void submitApplication(contact, { source: 'typeform' }, { qualified });
      } else if (qualified) {
        // No opt-in contact to match in GHL; Typeform's own integration has it.
        trackEventOnce(EVENTS.applicationSubmit, { form_id: TYPEFORM.formId, source: 'typeform' }, FORM_IDS.application);
      }
    }

    // Opt-in contact → Typeform hidden fields. With the full contact, `known=1`
    // makes the form skip its Full Name / Phone / Email questions (logic on the
    // investment question) and use the Calendly step that reads name/email from
    // these hidden fields. Without it, the form asks as usual.
    // visitor_id/session_id tie the Typeform response (and its webhook) back to
    // this Sweep lead; the webhook ignores responses without them.
    const hidden = { visitor_id: getVisitorId(), session_id: getSessionId() };
    if (hasContact) {
      hidden.name = contact.name;
      hidden.first_name = contact.first_name || contact.name.split(' ')[0];
      hidden.email = contact.email;
      hidden.phone = contact.phone;
      hidden.known = '1';
    }

    const widget = createWidget(TYPEFORM.formId, {
      container,
      hidden,
      transitiveSearchParams: ['fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'],
      hideHeaders: true,
      opacity: 100,
      inlineOnMobile: true,
      // The form's "Qualified" ending redirects to the old /confirmed page.
      // Keep that inside the iframe; onSubmit below routes to /post-booking.
      redirectTarget: '_self',
      iframeProps: { title: 'Fitness Coaching Application' },
      onQuestionChanged: ({ ref }) => {
        // The first question may not report a change on load.
        const firstRef = TYPEFORM.screeningRefs[0];
        const previous = currentRef ?? (ref !== firstRef ? firstRef : null);
        // Only a forward move means the previous question was answered; the back
        // arrow lands on an earlier question and answers nothing.
        if (previous && formOrder(ref) > formOrder(previous)) trackAnswered(previous);
        currentRef = ref;
        if (TYPEFORM.bookingRefs.includes(ref) && !reachedBooking) {
          reachedBooking = true;
          sendApplication(true);
        }
      },
      onSubmit: ({ responseId }) => {
        if (reachedBooking) {
          recordCallScheduled(
            'training',
            { typeform_response_id: responseId },
            { eventId: typeformScheduleEventId(responseId) }
          );
          navigateRef.current('/post-booking', { replace: true });
          return;
        }
        const answered = currentRef ?? TYPEFORM.screeningRefs[0];
        const index = trackAnswered(answered);
        trackEventOnce(EVENTS.disqualified, {
          step: index + 1,
          question_id: answered,
          source: 'typeform',
          typeform_response_id: responseId,
          ...(hasContact ? { name: contact.name, email: contact.email, phone: contact.phone } : {}),
        });
        sendApplication(false);
      },
    });

    return () => widget.unmount();
  }, []);

  return (
    <section id="application-form" className="application-form funnel-typeform" aria-labelledby="application-form-title">
      <div className="application-form-header">
        <h2 id="application-form-title" className="application-form-title">
          <span className="application-form-title-emphasis">Book a Call</span> to Start Your Transformation
        </h2>
        <p className="application-form-subtitle">Online 1:1 coaching · Built around your culture · 1 min</p>
      </div>
      <div ref={containerRef} className="funnel-typeform-embed" />
    </section>
  );
}
