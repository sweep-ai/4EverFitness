import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { captureApplicantFromUrl } from '../lib/applicant';
import { drainQueue, trackEventOnce } from '../lib/sweep';
import TypeformApplication from './TypeformApplication.jsx';
import {
  ClientStories,
  CtaButton,
  ExclusiveProgram,
  FinalCta,
  FounderManifesto,
  FunnelLayout,
  PageHero,
  ProofStrip,
  StickyCtaBar,
  TransformationsSection,
} from './components.jsx';
import { EVENTS, FORM_IDS, videos } from './config';
import {
  branding,
  clientStories,
  menTestimonials,
  optInCopy,
  trainingCopy,
  transformationsCopy,
  womenTestimonials,
} from './content';
import { ContactConsent, ContactFields, toContactFields, useContactFields } from './forms.jsx';
import { submitOptIn, submitPartialOptIn } from './submit';
import VslPlayer from './VslPlayer.jsx';
import './funnel.css';

const OPTIN_TARGET = 'optin-form';
const APPLY_TARGET = 'application-form';

function useFunnelPageView(eventName, pageId, title) {
  useEffect(() => {
    trackEventOnce(eventName, { page_id: pageId });
    void drainQueue();
    if (title) document.title = title;
  }, [eventName, pageId, title]);
}

function OptInForm() {
  const navigate = useNavigate();
  // Returning visitors (or follow-up links with contact params) see their details filled in.
  const [stored] = useState(() => captureApplicantFromUrl());
  const state = useContactFields({
    name: stored?.name || '',
    email: stored?.email || '',
    phone: stored?.phone || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const lastPartial = useRef('');

  // Capture an abandoned opt-in as soon as a valid email or phone is entered.
  function handleFieldBlur() {
    if (submitting) return;
    const { values, errors } = state.validation;
    const fields = toContactFields({
      name: errors.name ? '' : values.name,
      email: errors.email ? '' : values.email,
      phone: errors.phone ? '' : values.phone,
    });
    if (!fields.email && !fields.phone) return;
    const signature = [fields.name, fields.email, fields.phone].join('|');
    if (signature === lastPartial.current) return;
    lastPartial.current = signature;
    submitPartialOptIn(fields);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    state.touchAll();
    if (!state.validation.ok || submitting) return;
    setSubmitting(true);
    await submitOptIn(toContactFields(state.validation.values));
    navigate('/training');
  }

  return (
    <section id={OPTIN_TARGET} className="application-form funnel-optin" aria-labelledby="optin-form-title">
      <div className="application-form-header">
        <h2 id="optin-form-title" className="application-form-title">
          <span className="application-form-title-emphasis">{optInCopy.formTitleEmphasis}</span>{' '}
          {optInCopy.formTitle}
        </h2>
        <p className="application-form-subtitle">{optInCopy.formSubtitle}</p>
      </div>
      <form onSubmit={handleSubmit} noValidate data-form-id={FORM_IDS.optIn}>
        <ContactFields idPrefix="optin" state={state} onFieldBlur={handleFieldBlur} />
        <div className="application-form-actions">
          <button type="submit" className="application-form-next funnel-optin-submit" disabled={submitting}>
            {submitting ? 'Unlocking...' : optInCopy.submitLabel}
          </button>
        </div>
        <ContactConsent />
        <p className="funnel-privacy">{optInCopy.privacyNote}</p>
      </form>
    </section>
  );
}

/** Stage 1: short pre-VSL + opt-in. */
export function OptInPage() {
  useFunnelPageView(EVENTS.optInView, 'optin', '4EverFitness | Free Training');

  return (
    <FunnelLayout>
      <main className="page-main">
        <PageHero
          headline={optInCopy.headline}
          headlineHighlight={optInCopy.headlineHighlight}
          headlineUnderline={optInCopy.headlineUnderline}
          subhead={optInCopy.subhead}
          mobilePhoto={branding.heroMobile}
        >
          <ProofStrip />
        </PageHero>
        <div className="container">
          <button
            type="button"
            className="funnel-apply-above-video-btn"
            onClick={() => document.getElementById(OPTIN_TARGET)?.scrollIntoView({ behavior: 'smooth' })}
          >
            Get Free Access
          </button>
          <VslPlayer
            {...videos.preVsl}
            startWithSound
            onPlay={() => trackEventOnce(EVENTS.preVslPlay, { page_id: 'optin', video: 'pre_vsl' })}
          />
          <OptInForm />
        </div>
        <TransformationsSection copy={transformationsCopy} men={menTestimonials} women={womenTestimonials} />
        <div className="container">
          <CtaButton targetId={OPTIN_TARGET} label="Watch The Free Training" />
        </div>
        <StickyCtaBar targetId={OPTIN_TARGET} label="Get Free Access" />
      </main>
    </FunnelLayout>
  );
}

/** Stage 2: full VSL + application → booking. */
export function TrainingPage() {
  useFunnelPageView(EVENTS.vslView, 'training', '4EverFitness | The Free Training');

  return (
    <FunnelLayout>
      <main className="page-main">
        <PageHero>
          <p className="funnel-unlocked">
            <span className="funnel-unlocked-check" aria-hidden="true">
              ✓
            </span>
            {trainingCopy.kicker}
          </p>
          <div className="page-hero-video">
            <h1 className="page-hero-headline page-hero-video-headline">Watch Training Below</h1>
            <VslPlayer
              {...videos.mainVsl}
              playOverlay
              onPlay={() => trackEventOnce(EVENTS.vslPlay, { page_id: 'training', video: 'main_vsl' })}
              onHalf={() => trackEventOnce(EVENTS.vsl50, { page_id: 'training', video: 'main_vsl' })}
              onComplete={() => trackEventOnce(EVENTS.vslComplete, { page_id: 'training', video: 'main_vsl' })}
            />
            <p className="page-hero-subhead page-hero-video-subhead">{trainingCopy.subhead}</p>
          </div>
        </PageHero>
        <div className="container">
          <button
            type="button"
            className="funnel-apply-above-video-btn"
            onClick={() => document.getElementById(APPLY_TARGET)?.scrollIntoView({ behavior: 'smooth' })}
          >
            Book a call
          </button>
          <TypeformApplication />
        </div>
        <TransformationsSection copy={transformationsCopy} men={menTestimonials} women={womenTestimonials}>
          <ClientStories stories={clientStories} />
        </TransformationsSection>
        <ExclusiveProgram targetId={APPLY_TARGET} ctaLabel="Start Your Transformation" />
        <FounderManifesto targetId={APPLY_TARGET} ctaLabel="Start Your Transformation" />
        <div className="container">
          <FinalCta targetId={APPLY_TARGET} ctaLabel="Start Your Transformation" />
        </div>
        <StickyCtaBar targetId={APPLY_TARGET} label="Book a call" />
      </main>
    </FunnelLayout>
  );
}
