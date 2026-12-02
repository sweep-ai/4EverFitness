/**
 * Funnel wiring: videos, Sweep event names, and application questions.
 * Every value can be overridden per environment in Vercel.
 */

function aspectFromEnv(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Wistia media IDs. Upload Andrew's Drive files to Wistia and paste the IDs here
 * (or set the env vars). Until then the player shows a placeholder.
 *  - Pre-VSL  → "opt in vsl updated.mp4"
 *  - Main VSL → "Andrew's VSL.mp4"
 */
export const videos = {
  preVsl: {
    mediaId: import.meta.env.VITE_WISTIA_PRE_VSL_ID || '',
    aspect: aspectFromEnv(import.meta.env.VITE_WISTIA_PRE_VSL_ASPECT, 16 / 9),
    title: '4EVERFIT intro video',
  },
  mainVsl: {
    mediaId: import.meta.env.VITE_WISTIA_MAIN_VSL_ID || '',
    aspect: aspectFromEnv(import.meta.env.VITE_WISTIA_MAIN_VSL_ASPECT, 16 / 9),
    title: 'The Tortilla Method free training',
  },
};

const env = import.meta.env;

/** Sweep funnel events, in funnel order. */
export const EVENTS = {
  optInView: env.VITE_EVT_OPTIN_VIEW || 'optin_page_view',
  preVslPlay: env.VITE_EVT_PRE_VSL_PLAY || 'pre_vsl_play',
  optInPartial: env.VITE_EVT_OPTIN_PARTIAL || 'optin_partial',
  optInSubmit: env.VITE_EVT_OPTIN_SUBMIT || 'optin_submit',
  vslView: env.VITE_EVT_VSL_VIEW || 'vsl_page_view',
  vslPlay: env.VITE_EVT_VSL_PLAY || 'vsl_play',
  vsl50: env.VITE_EVT_VSL_50 || 'vsl_50_percent',
  vslComplete: env.VITE_EVT_VSL_COMPLETE || 'vsl_complete',
  applyStart: env.VITE_EVT_QUIZ_START || 'quiz_start',
  step2: env.VITE_EVT_STEP_2 || 'quiz_step_2',
  step3: env.VITE_EVT_STEP_3 || 'quiz_step_3',
  step4: env.VITE_EVT_STEP_4 || 'quiz_step_4',
  step5: env.VITE_EVT_STEP_5 || 'quiz_step_5',
  disqualified: env.VITE_EVT_DQ || 'quiz_disqualified',
  applicationSubmit: env.VITE_EVT_FORM_SUBMIT || 'form_submit',
};

export const STEP_EVENTS = [
  EVENTS.applyStart,
  EVENTS.step2,
  EVENTS.step3,
  EVENTS.step4,
  EVENTS.step5,
];

export const FORM_IDS = {
  optIn: 'vsl-optin',
  application: 'vsl-application',
};

/** Application questions and disqualifiers carried over from the live quiz. */
export const QUESTIONS = [
  {
    id: 'q1_hispanic',
    prompt: 'Are you Hispanic/Latino?',
    layout: 'yesno',
    options: [
      { key: 'yes', label: 'Yes' },
      { key: 'no', label: 'No' },
    ],
    disqualify: ['no'],
  },
  {
    id: 'q2_work_schedule',
    prompt: 'Which best describes your work schedule?',
    options: [
      { key: 'A', label: 'Hybrid/work from home, 40 hours a week, set schedule' },
      { key: 'B', label: 'Sedentary job, sit at a desk majority of the day' },
      { key: 'C', label: 'Schedule changes day to day/frequent traveling' },
      { key: 'D', label: 'None of the above' },
    ],
  },
  {
    id: 'q3_situation',
    prompt: 'Which best describes your current situation right now?',
    options: [
      { key: 'A', label: "I've gained 30-50 lbs over the past few years and I'm concerned about my health" },
      { key: 'B', label: 'I eat "healthy" and try to work out, but my body isn\'t really changing' },
      { key: 'C', label: "I start strong, but can't stay consistent with diet and training" },
      { key: 'D', label: "I get busy with work/life and can't find a realistic plan that fits my schedule" },
      { key: 'E', label: "I'm just browsing/not serious about making a change right now" },
    ],
    disqualify: ['E'],
  },
  {
    id: 'q4_goal',
    prompt: 'What is your primary goal over the next 90 days?',
    options: [
      { key: 'A', label: 'Lose 30-50 lbs of belly fat, get more toned, and become the healthy confident version of myself' },
      { key: 'B', label: 'Rebuild my discipline, structure, and consistency' },
      { key: 'C', label: 'Increase energy, focus, and performance at work' },
      { key: 'D', label: 'Regain my health and add years back on to my life' },
    ],
  },
  {
    id: 'q5_commitment',
    prompt: 'How serious are you about changing your life in the next 90 days?',
    options: [
      { key: 'A', label: "I'm all in. Willing to do whatever it takes and ready to execute." },
      { key: 'B', label: "I'm serious but need structure and accountability." },
      { key: 'C', label: "I want change but I'm not sure I'm ready." },
      { key: 'D', label: 'Just exploring options and here to waste time' },
    ],
    disqualify: ['D'],
  },
];
