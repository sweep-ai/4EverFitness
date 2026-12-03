import { getApplicant } from './applicant';
import { dualFire, setScheduleEventId } from './meta';
import { getSessionId, getVisitorId, trackEvent } from './sweep';

export const BOOKING_VIEW = import.meta.env.VITE_EVT_BOOKING_VIEW || 'booking_page_view';
export const SCHEDULE_EVENT = import.meta.env.VITE_EVT_SCHEDULE || 'call_scheduled';

/**
 * Meta event_id for a booking made in the Typeform. The Typeform webhook sends
 * the same Schedule from the server with this id, so Meta counts one booking
 * even when only one side gets through (tab closed, pixel blocked).
 */
export function typeformScheduleEventId(responseId) {
  return responseId ? `schedule_${responseId}` : undefined;
}

/** Sweep `call_scheduled` + Meta Schedule (pixel + CAPI) once Calendly confirms a booking. */
export function recordCallScheduled(pageId, extra = {}, { eventId } = {}) {
  const sessionId = getSessionId();
  const applicant = getApplicant();
  const scheduleEventId = setScheduleEventId(eventId);
  trackEvent(
    SCHEDULE_EVENT,
    {
      page_id: pageId,
      name: applicant?.name,
      email: applicant?.email,
      phone: applicant?.phone,
      ...extra,
    },
    `${SCHEDULE_EVENT}_${sessionId}`
  );
  dualFire('Schedule', {
    eventId: scheduleEventId,
    visitor_id: getVisitorId(),
    email: applicant?.email,
    phone: applicant?.phone,
    first_name: applicant?.first_name,
    last_name: applicant?.last_name,
    pixelParams: { content_name: 'Strategy call booked' },
    customData: { content_name: 'Strategy call booked' },
  });
}
