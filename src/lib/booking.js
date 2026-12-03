import { getApplicant } from './applicant';
import { dualFire, setScheduleEventId } from './meta';
import { getSessionId, getVisitorId, trackEvent } from './sweep';

export const BOOKING_VIEW = import.meta.env.VITE_EVT_BOOKING_VIEW || 'booking_page_view';
export const SCHEDULE_EVENT = import.meta.env.VITE_EVT_SCHEDULE || 'call_scheduled';

/** Sweep `call_scheduled` + Meta Schedule (pixel + CAPI) once Calendly confirms a booking. */
export function recordCallScheduled(pageId, extra = {}) {
  const sessionId = getSessionId();
  const applicant = getApplicant();
  const scheduleEventId = setScheduleEventId();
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
