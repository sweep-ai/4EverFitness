import { useEffect } from 'react';
import Footer from '../components/Footer.jsx';
import Header from '../components/Header.jsx';
import WistiaPlayer from '../components/WistiaPlayer.jsx';
import { getApplicant } from '../lib/applicant';
import { dualFire, getScheduleEventId, setScheduleEventId } from '../lib/meta';
import { getVisitorId, trackEvent } from '../lib/sweep';

const POST_BOOKING_VIEW = import.meta.env.VITE_EVT_POST_BOOKING_VIEW || 'post_booking_page_view';
const CONFIRM_PHONE = '+14074263304';
const CONFIRM_PHONE_LABEL = '+1 (407) 426-3304';
const EXCLUSIVE_URL = 'https://www.youtube.com/watch?v=-b4aXDAH5wk';
const TOTAL_STEPS = 5;

const GALLERY = [
  {
    type: 'photo',
    name: 'Ili',
    src: '/transformations/Ili.jpg',
    copy: 'Lost 30lbs in only 12 weeks while working 12 hour shifts',
  },
  { type: 'video', name: 'Jose', mediaId: 'wt50jhe7m0' },
  {
    type: 'photo',
    name: 'Wendy',
    src: '/transformations/Wendy.jpg',
    copy: 'Lost 40+lbs in 24 weeks while working as a lawyer, mother, and business owner',
  },
  { type: 'video', name: 'Armando', mediaId: 'ognd5z9jdn' },
  {
    type: 'photo',
    name: 'Carolina',
    src: '/transformations/Testimonials/t-img-3479.webp',
    copy: 'Lost 10+ lbs in her first 4 weeks as an event coordinator',
  },
  { type: 'video', name: 'Matthew', mediaId: 'nj4ab0me7f' },
  {
    type: 'photo',
    name: 'Adriana',
    src: '/transformations/Testimonials/t-dbe6.webp',
    copy: '20lbs in 12 weeks',
  },
  { type: 'video', name: 'Rafa', mediaId: 'ps2vsxfiqz' },
  {
    type: 'photo',
    name: 'Ashley',
    src: '/transformations/Testimonials/Grey Minimalist Before After Beauty Instagram Post.jpeg',
    copy: '20lbs in 12 weeks',
  },
  { type: 'video', name: 'Julian', mediaId: 'tll6v2b9vr' },
  {
    type: 'photo',
    name: 'Maria',
    src: '/transformations/Testimonials/8758D3B6-D79D-4AA6-9AF4-4C7DC66B62CF.JPG',
    copy: '10lbs down in her first month',
  },
  { type: 'video', name: 'Carlos', mediaId: 'njeeh82o3b' },
];

const FAQS = [
  {
    q: 'I work long hours. Will I actually have time for this?',
    a: 'Yes. The system is built for a real work week, not a life with free afternoons. Training is three 45-minute sessions a week, five to seven hours total, and nutrition is built around travel, client dinners, and days that get eaten by meetings. You do not need two hours a day. You need a plan that matches the hours you actually have.',
  },
  {
    q: 'I have tried programs before and always fall off. Why would this be different?',
    a: 'Most programs fail the first time your calendar changes. A crash diet that works for six weeks and unwinds on a work trip is not proof you cannot do this. It is proof the plan was not built to survive your actual week. 4EVERFIT is 1:1 coaching that adjusts as your schedule changes, with weekly check-ins, instead of a static PDF you are supposed to force your life around.',
  },
  {
    q: 'Will I have to give up arroz, tortillas, and family dinners?',
    a: 'No. Most plans tell you to cut carbs, skip the rice, and avoid tortillas, then fall apart the first Sunday at your mom\'s house. This system is built around your actual kitchen. You keep the foods you already eat. You learn how much and when. Family gatherings are part of the plan, not cheat days you have to recover from.',
  },
  {
    q: 'Is this another crash diet or extreme cut?',
    a: 'No. This is not a short restriction you white-knuckle and then regain. Training and nutrition are customized to you: protein-first, with real calorie and macro targets, so the system can hold up after the program ends. Extreme cuts drop weight fast and then raise appetite against you. That is the cycle we are replacing, not repeating.',
  },
  {
    q: 'How much support do I actually get?',
    a: 'Direct access to Andrew, weekly check-ins, and a plan that gets adjusted as your life changes. Not a chatbot. Not a support team you never talk to. Not a PDF you follow alone for six months and hope it worked. This is 1:1 coaching: custom training, custom nutrition, and real accountability.',
  },
  {
    q: 'What happens on the strategy call?',
    a: 'We walk through your schedule, your food, what you have already tried, and whether a system built around your actual week is the right next step. You will leave knowing how 4EVERFIT would run in your life, not with a generic pitch. Come with questions. This call is how we confirm the fit before you start.',
  },
  {
    q: 'How fast will I see results?',
    a: 'Most people start seeing results within the first couple of weeks. It depends on the person and their situation, but things move surprisingly fast when you have a truly personalized system and real accountability.',
  },
];

function FaqList() {
  return (
    <div className="faq-list">
      {FAQS.map((item, i) => (
        <details key={item.q} className="faq-item" open={i === FAQS.length - 1}>
          <summary className="faq-q">
            <span>{item.q}</span>
            <span className="faq-toggle" aria-hidden="true" />
          </summary>
          <p className="faq-a">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

function Step({ n, title, children }) {
  return (
    <section className="post-step">
      <p className="step-badge">
        Step {n} of {TOTAL_STEPS}
      </p>
      <h2 className="step-headline">{title}</h2>
      {children}
    </section>
  );
}

function GuideCard({ src, alt, caption, roomy = false }) {
  return (
    <figure className="guide-figure">
      <div className={`guide-card${roomy ? ' guide-card-roomy' : ''}`}>
        <img src={src} alt={alt} />
      </div>
      {caption ? <figcaption className="step-caption">{caption}</figcaption> : null}
    </figure>
  );
}

export default function PostBookingPage() {
  useEffect(() => {
    trackEvent(POST_BOOKING_VIEW, { page_id: 'post-booking' });
    const applicant = getApplicant();
    const scheduleEventId = getScheduleEventId() || setScheduleEventId();
    dualFire('Schedule', {
      eventId: scheduleEventId,
      visitor_id: getVisitorId(),
      email: applicant?.email,
      phone: applicant?.phone,
      first_name: applicant?.first_name,
      last_name: applicant?.last_name,
      pixelParams: { content_name: 'Post-booking' },
      customData: { content_name: 'Post-booking' },
    });

    const robots = document.querySelector('meta[name="robots"]');
    const previous = robots?.getAttribute('content') ?? '';
    if (robots) {
      robots.setAttribute('content', 'noindex, nofollow');
    } else {
      const tag = document.createElement('meta');
      tag.name = 'robots';
      tag.content = 'noindex, nofollow';
      document.head.appendChild(tag);
    }
    document.title = 'Complete These Steps | 4EverFitness';

    return () => {
      const tag = document.querySelector('meta[name="robots"]');
      if (tag && previous) tag.setAttribute('content', previous);
      else if (tag && !previous) tag.remove();
      document.title = '4EverFitness | Free Training';
    };
  }, []);

  return (
    <>
      <Header showHero={false} />
      <main className="page page-post">
        <section className="post-intro">
          <h1 className="page-title">You&apos;re almost there…</h1>
          <p className="mandatory">
            Complete these <strong>mandatory</strong> steps to lock in your strategy call.
          </p>
        </section>

        <section className="post-hero" aria-label="Post-booking video">
          <div className="post-hero-inner">
            <p className="post-hero-title">Watch this first</p>
            <p className="post-hero-cta">Tap play if it doesn&apos;t start on its own</p>
            <WistiaPlayer mediaId="7m8vunggxk" aspect={1.7777777777777777} autoplay />
          </div>
        </section>

        <Step n={1} title="Confirm your call">
          <p className="step-lead">
            You will receive a call or text message from{' '}
            <a className="confirm-phone" href={`tel:${CONFIRM_PHONE}`}>
              {CONFIRM_PHONE_LABEL}
            </a>{' '}
            within the <strong>next 24 hours</strong> to <strong>confirm your call</strong>.
          </p>
          <a className="guide-card phone-card" href={`tel:${CONFIRM_PHONE}`}>
            <span className="phone-card-label">Save this number</span>
            <span className="phone-card-number">{CONFIRM_PHONE_LABEL}</span>
            <span className="phone-card-hint">Call or text — tap to save</span>
          </a>
          <p className="step-caption step-caption-alert">
            If we cannot confirm your call, the call may be cancelled because availability is limited.
          </p>
        </Step>

        <Step n={2} title="Confirm your appointment in your calendar">
          <p className="step-lead">
            Open the calendar invite in your email and tap <strong>Yes</strong> to confirm your appointment.
          </p>
          <GuideCard
            src="/calendar_rsvp.webp"
            alt="Calendar invite with Yes, No, and Maybe RSVP buttons"
            caption='Tap "Yes" on your calendar invite to confirm.'
            roomy
          />
          <p className="step-lead">
            Your Google Meet link will be in the event description. Save it so you can join on call day.
          </p>
          <GuideCard
            src="/meeting_link.webp"
            alt="Google Meet location and join link in the calendar event details"
            caption="Find your Google Meet link in the event details."
            roomy
          />
        </Step>

        <Step n={3} title="Common questions you may have">
          <p className="step-lead">Read these before the call so the most common questions are already handled.</p>
          <FaqList />
        </Step>

        <Step n={4} title="How our process works">
          <p className="step-lead">See how the 4EVERFIT system actually runs around a real work week.</p>
          <div className="step-media">
            <WistiaPlayer mediaId="k4322ib4km" aspect={1.5434083601286173} />
          </div>
        </Step>

        <Step n={5} title="See what our clients are saying">
          <p className="step-lead">Real clients. Watch a few of these before you show up.</p>
          <div className="testimonial-grid">
            {GALLERY.map((item) =>
              item.type === 'photo' ? (
                <figure key={item.name} className="testimonial-card testimonial-card-photo">
                  <figcaption className="testimonial-name">{item.name}</figcaption>
                  <img src={item.src} alt={`${item.name} transformation`} />
                  <p className="testimonial-quote">{item.copy}</p>
                </figure>
              ) : (
                <figure key={item.mediaId} className="testimonial-card">
                  <figcaption className="testimonial-name">{item.name}</figcaption>
                  <WistiaPlayer mediaId={item.mediaId} aspect={0.5625} />
                </figure>
              ),
            )}
          </div>
        </Step>

        <section className="post-step bonus-block">
          <p className="step-badge">Bonus</p>
          <h2 className="step-headline">Watch my exclusive content to get an inside look at the 4EVERFIT Program</h2>
          <p className="step-lead">Tap the thumbnail to open the video in a new window.</p>
          <a className="exclusive-thumb" href={EXCLUSIVE_URL} target="_blank" rel="noopener noreferrer">
            <img src="/6a0a254b2e98e28fa16f6ca1.webp" alt="Exclusive 4EVERFIT Program transformation preview" />
          </a>
        </section>
      </main>
      <Footer />
    </>
  );
}
