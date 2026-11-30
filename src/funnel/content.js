/**
 * Copy and assets for the 2-stage VSL funnel.
 * Stage 1 (/): short pre-VSL + opt-in (name, email, phone).
 * Stage 2 (/training): full VSL + application → /booking.
 */

const CLIENTS = '/transformations/clients';
const TESTIMONIALS = '/transformations/Testimonials';

export const brand = {
  name: '4EVERFIT',
  coach: 'Andrew Aguilar',
  legalName: '4EverFitness',
  instagramUrl: 'https://www.instagram.com/andrewaguilarjr/',
};

export const branding = {
  heroMobile: '/branding/andrew-hero-mobile.webp',
  programPhoto: '/branding/andrew-beach.webp',
  founderPhoto: '/branding/andrew-before-after.webp',
};

/** Shared hero headline — kept from the live 4EverFitness page. */
const heroHeadline = {
  headline: 'Lose 20+ lbs in 12 weeks\nwithout giving up\nyour cultural foods\nor living in the gym.',
  headlineHighlight: ['20+ lbs in 12 weeks'],
  headlineUnderline: ['your cultural foods'],
};

export const optInCopy = {
  ...heroHeadline,
  subhead:
    'Built for Hispanics working 40+ hour weeks. Watch this short video, then unlock the free training↓',
  videoLabel: null,
  formTitleEmphasis: 'Unlock',
  formTitle: 'The Free Training Now',
  formSubtitle: 'The Tortilla Method · Free training · Instant access',
  submitLabel: 'Watch The Free Training',
  privacyNote: 'We respect your privacy. Your info is never shared or sold.',
};

export const trainingCopy = {
  kicker: 'Your free training is unlocked',
  headline: 'Watch the full training\nbefore your strategy call',
  headlineHighlight: ['full training'],
  headlineUnderline: [],
  subhead:
    'How busy Hispanic professionals lose the weight while still eating arroz, frijoles, and carne asada. Watch it all the way through, then apply below↓',
  eligibilityTitle: 'Check Eligibility In 60 Seconds',
};

export const proofFaces = [
  { src: '/branding/proof-jose.webp', name: 'Jose' },
  { src: '/branding/proof-matt.webp', name: 'Matt' },
  { src: '/branding/proof-armando.webp', name: 'Armando' },
];

export const proofCopy = 'Real results from busy professionals';

export const transformationsCopy = {
  eyebrow: 'Real Transformations',
  headline: 'Clients Who Transformed Their Lives',
  headlineHighlight: 'Transformed Their Lives',
  subhead: 'Real people with full-time jobs and families who kept their culture on the plate.',
};

/** Banner cards. Stats only where the existing site already states them. */
export const menTestimonials = [
  { src: `${CLIENTS}/armando.webp`, name: 'Armando', stat: 'Before & after' },
  { src: `${CLIENTS}/jose.webp`, name: 'Jose', stat: 'Before & after' },
  { src: `${CLIENTS}/matt.webp`, name: 'Matt', stat: 'Before & after' },
  { src: `${CLIENTS}/steve.webp`, name: 'Steve', stat: 'Before & after' },
];

export const womenTestimonials = [
  { src: '/transformations/Ili.jpg', name: 'Ili', stat: 'Lost 30 lbs in 12 weeks' },
  { src: '/transformations/Wendy.jpg', name: 'Wendy (My Mom)', stat: 'Lost 40+ lbs in 24 weeks' },
  { src: `${TESTIMONIALS}/t-img-3479.webp`, name: 'Carolina', stat: 'Lost 10+ lbs in 4 weeks' },
  { src: `${TESTIMONIALS}/t-dbe6.webp`, name: 'Adriana', stat: 'Lost 20 lbs in 12 weeks' },
  {
    src: `${TESTIMONIALS}/Grey Minimalist Before After Beauty Instagram Post.jpeg`,
    name: 'Ashley',
    stat: 'Lost 20 lbs in 12 weeks',
  },
  {
    src: `${TESTIMONIALS}/8758D3B6-D79D-4AA6-9AF4-4C7DC66B62CF.JPG`,
    name: 'Maria',
    stat: 'Lost 10 lbs in her first month',
  },
];

export const heroBackgroundPhotos = [...menTestimonials, ...womenTestimonials].map((t) => t.src);

/** Client video stories already hosted on Wistia (used on the post-booking page). */
export const clientStories = [
  { mediaId: 'wt50jhe7m0', name: 'Jose' },
  { mediaId: 'ognd5z9jdn', name: 'Armando' },
  { mediaId: 'nj4ab0me7f', name: 'Matthew' },
  { mediaId: 'ps2vsxfiqz', name: 'Rafa' },
  { mediaId: 'tll6v2b9vr', name: 'Julian' },
  { mediaId: 'njeeh82o3b', name: 'Carlos' },
];

export const exclusiveProgramCopy = {
  brand: 'The Tortilla Method',
  audience: 'busy Hispanic professionals ready to lose the weight without losing their culture',
};

export const founderManifestoLines = [
  { text: 'You do not need another diet that bans tortillas.', emphasis: false },
  { text: 'I built this system around the food and family I grew up with.', emphasis: true },
  { text: 'You already have the effort. You are missing the structure.', emphasis: false },
  { text: 'It is time to build a body that lasts 4ever.', emphasis: true },
];

export const finalCtaCopy = {
  headline: 'Ready to stop restarting?',
  subhead:
    'If you are tired of the same restart cycle and ready to see whether a plan built around your real week is the right fit, apply for a strategy call.',
};
