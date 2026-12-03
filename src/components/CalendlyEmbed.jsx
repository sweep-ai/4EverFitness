import { useEffect, useRef } from 'react';
import { getApplicant } from '../lib/applicant';

const CALENDLY_URL =
  import.meta.env.VITE_CALENDLY_URL || 'https://calendly.com/andrewaguilar-agiluna/1-1-strategy-call';
// Calendly custom-question slot that holds the phone number (a1, a2, ...), if the
// event type asks for one. Leave unset to skip phone prefill.
const PHONE_ANSWER = import.meta.env.VITE_CALENDLY_PHONE_ANSWER || '';
const WIDGET_SRC = 'https://assets.calendly.com/assets/external/widget.js';

let scriptPromise;

/** Load Calendly's widget script once. Safe to call early to warm it up. */
export function loadCalendlyScript() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Calendly) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${WIDGET_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = WIDGET_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = reject;
    document.body.appendChild(script);
  }).catch((err) => {
    scriptPromise = undefined;
    throw err;
  });

  return scriptPromise;
}

function buildUrl(prefill, compact) {
  const url = new URL(CALENDLY_URL);
  url.searchParams.set('hide_gdpr_banner', '1');
  url.searchParams.set('background_color', '0d0d0d');
  url.searchParams.set('text_color', 'ffffff');
  url.searchParams.set('primary_color', 'b91c1c');
  if (compact) url.searchParams.set('hide_event_type_details', '1');
  if (prefill?.name) url.searchParams.set('name', prefill.name);
  if (prefill?.email) url.searchParams.set('email', prefill.email);
  if (PHONE_ANSWER && prefill?.phone) url.searchParams.set(PHONE_ANSWER, prefill.phone);
  // URLSearchParams writes spaces as '+', which Calendly re-encodes literally ("Jane+Doe").
  return url.toString().replace(/\+/g, '%20');
}

/**
 * Inline Calendly widget. The iframe loads as soon as this mounts, so render it
 * (hidden) ahead of time to have the calendar ready when it is revealed.
 */
export default function CalendlyEmbed({ onScheduled, prefill, compact = false, className = '' }) {
  const containerRef = useRef(null);
  const onScheduledRef = useRef(onScheduled);
  onScheduledRef.current = onScheduled;
  const prefillRef = useRef(prefill);
  prefillRef.current = prefill;

  useEffect(() => {
    let cancelled = false;

    loadCalendlyScript()
      .then(() => {
        const node = containerRef.current;
        if (cancelled || !node || !window.Calendly) return;
        node.innerHTML = '';
        window.Calendly.initInlineWidget({
          url: buildUrl(prefillRef.current ?? getApplicant(), compact),
          parentElement: node,
        });
      })
      .catch((err) => console.error('[calendly] widget failed to load', err));

    function handleMessage(event) {
      if (!/^https:\/\/([a-z0-9-]+\.)*calendly\.com$/.test(event.origin)) return;
      const data = event.data;
      if (!data || data.event !== 'calendly.event_scheduled') return;
      onScheduledRef.current?.(data);
    }

    window.addEventListener('message', handleMessage);
    return () => {
      cancelled = true;
      window.removeEventListener('message', handleMessage);
    };
  }, [compact]);

  return <div ref={containerRef} className={`calendly-embed ${className}`.trim()} />;
}
