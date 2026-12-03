import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  brand,
  branding,
  exclusiveProgramCopy,
  finalCtaCopy,
  founderManifestoLines,
  heroBackgroundPhotos,
  proofCopy,
  proofFaces,
} from './content';
import WistiaPlayer from '../components/WistiaPlayer.jsx';

/* ---------------------------------- Shell --------------------------------- */

export function FunnelLayout({ children }) {
  return (
    <div className="funnel">
      <header className="layout-header">
        <Link to="/" className="funnel-logo" aria-label="4EVERFIT home">
          <span className="funnel-logo-ever">4EVER</span>
          <span className="funnel-logo-fit">FIT</span>
        </Link>
        <p className="layout-slots">
          <span className="layout-slots-dot" aria-hidden="true" />
          Limited slots available
        </p>
      </header>
      {children}
      <footer className="site-footer">
        <div className="site-footer-inner container">
          <nav className="site-footer-social" aria-label="Social media">
            <a href={brand.instagramUrl} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          </nav>
          <p className="site-footer-legal">
            Results vary. Testimonials are not a guarantee of individual outcome. This site is not affiliated with
            Meta or Instagram.
          </p>
          <p className="site-footer-copy">
            © {new Date().getFullYear()} {brand.legalName}
          </p>
        </div>
      </footer>
    </div>
  );
}

/* ---------------------------------- Hero ---------------------------------- */

function useDesktopHeroGrid() {
  const [show, setShow] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches
  );

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const onChange = () => setShow(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return show;
}

function toList(value) {
  return (Array.isArray(value) ? value : value ? [value] : []).filter(Boolean);
}

function findRanges(line, phrases) {
  const ranges = [];
  for (const phrase of phrases) {
    let from = 0;
    while (from < line.length) {
      const index = line.indexOf(phrase, from);
      if (index === -1) break;
      ranges.push({ start: index, end: index + phrase.length });
      from = index + phrase.length;
    }
  }
  return ranges;
}

function renderMarkedLine(line, highlights, underlines, lineKey) {
  const hi = findRanges(line, toList(highlights));
  const un = findRanges(line, toList(underlines));
  if (!hi.length && !un.length) return line;

  const bounds = new Set([0, line.length]);
  for (const r of [...hi, ...un]) {
    bounds.add(r.start);
    bounds.add(r.end);
  }
  const points = [...bounds].sort((a, b) => a - b);
  const covers = (ranges, s, e) => ranges.some((r) => s >= r.start && e <= r.end);

  return points.slice(0, -1).map((start, i) => {
    const end = points[i + 1];
    const text = line.slice(start, end);
    const isHi = covers(hi, start, end);
    const isUn = covers(un, start, end);
    if (!isHi && !isUn) return text;
    const className = [isHi ? 'page-hero-headline-emphasis' : '', isUn ? 'page-hero-headline-underline' : '']
      .filter(Boolean)
      .join(' ');
    return (
      <span key={`${lineKey}-${start}`} className={className}>
        {text}
      </span>
    );
  });
}

function renderHeadline(headline, highlights, underlines) {
  return headline.split('\n').flatMap((line, i) =>
    i === 0
      ? [renderMarkedLine(line, highlights, underlines, i)]
      : [<br key={`br-${i}`} />, renderMarkedLine(line, highlights, underlines, i)]
  );
}

export function PageHero({ headline, headlineHighlight, headlineUnderline, subhead, mobilePhoto, children }) {
  const showGrid = useDesktopHeroGrid();
  const gridPhotos = Array.from({ length: 24 }, (_, i) => heroBackgroundPhotos[i % heroBackgroundPhotos.length]);

  return (
    <header
      className={`page-hero${mobilePhoto ? ' page-hero--has-mobile-photo' : ''}${children ? ' page-hero--with-lead' : ''}`}
    >
      {showGrid && (
        <div className="page-hero-bg" aria-hidden="true">
          <div className="page-hero-photo-grid">
            {gridPhotos.map((src, i) => (
              <img key={`${src}-${i}`} src={encodeURI(src)} alt="" loading="lazy" decoding="async" />
            ))}
          </div>
          <div className="page-hero-overlay" />
        </div>
      )}

      {children}

      {(headline || subhead) && (
        <div className="page-hero-inner">
          <div className="page-hero-copy">
            {headline ? (
              <h1 className="page-hero-headline">{renderHeadline(headline, headlineHighlight, headlineUnderline)}</h1>
            ) : null}
            {subhead ? <p className="page-hero-subhead">{subhead}</p> : null}
          </div>
        </div>
      )}

      {mobilePhoto && (
        <div className="page-hero-mobile">
          <img
            className="page-hero-mobile-photo"
            src={mobilePhoto}
            alt=""
            width={514}
            height={700}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <div className="page-hero-mobile-photo-tint" aria-hidden="true" />
          <div className="page-hero-mobile-photo-fade" aria-hidden="true" />
          <h1 className="page-hero-mobile-headline">
            {renderHeadline(headline, headlineHighlight, headlineUnderline)}
          </h1>
          <p className="page-hero-mobile-subhead">{subhead}</p>
        </div>
      )}
    </header>
  );
}

export function ProofStrip() {
  return (
    <div className="funnel-proof">
      <div className="funnel-proof-faces">
        {proofFaces.map((face, i) => (
          <img
            key={face.name}
            className={`funnel-proof-face${i === proofFaces.length - 1 ? ' funnel-proof-face--ring' : ''}`}
            src={face.src}
            alt=""
            width={64}
            height={64}
            decoding="async"
          />
        ))}
      </div>
      <div className="funnel-proof-meta">
        <div className="funnel-proof-stars" aria-label="5 stars">
          {Array.from({ length: 5 }, (_, i) => (
            <svg key={i} className="funnel-proof-star" viewBox="0 0 20 20" aria-hidden="true">
              <path
                fill="currentColor"
                d="M10 1.4l2.2 4.7 5.2.7-3.8 3.6.9 5.2L10 13.2 5.5 15.6l.9-5.2L2.6 6.8l5.2-.7L10 1.4z"
              />
            </svg>
          ))}
        </div>
        <p className="funnel-proof-copy">{proofCopy}</p>
      </div>
    </div>
  );
}

/* ------------------------------- CTA buttons ------------------------------ */

export function scrollToTarget(targetId) {
  const el = document.getElementById(targetId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function CtaButton({ targetId, label, variant = 'primary' }) {
  return (
    <button
      type="button"
      className={`apply-btn${variant === 'inverse' ? ' apply-btn--inverse' : ''}`}
      onClick={() => scrollToTarget(targetId)}
    >
      {label}
    </button>
  );
}

export function StickyCtaBar({ targetId, label }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const target = document.getElementById(targetId);
      setVisible(target ? target.getBoundingClientRect().bottom < 0 : false);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, [targetId]);

  return (
    <div className={`sticky-apply-bar${visible ? ' sticky-apply-bar--visible' : ''}`} aria-hidden={!visible}>
      <button
        type="button"
        className="sticky-apply-bar-btn"
        onClick={() => scrollToTarget(targetId)}
        tabIndex={visible ? 0 : -1}
      >
        {label}
      </button>
    </div>
  );
}

/* ------------------------------ Social proof ------------------------------ */

export function ScrollingBanner({ testimonials, direction = 'left' }) {
  const track = [...testimonials, ...testimonials, ...testimonials];
  return (
    <div className="scrolling-banner" data-direction={direction}>
      <div className="scrolling-banner-track">
        {track.map((item, i) => (
          <article key={`${item.name}-${i}`} className="scrolling-banner-card">
            <div className="scrolling-banner-image">
              <img
                src={encodeURI(item.src)}
                alt={`${item.name} transformation`}
                loading="lazy"
                decoding="async"
                width={204}
                height={240}
              />
            </div>
            <div className="scrolling-banner-caption">
              <p className="scrolling-banner-name">{item.name}</p>
              <p className="scrolling-banner-stat">{item.stat}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function TransformationsSection({ copy, men, women, children }) {
  const parts = copy.headline.split(copy.headlineHighlight);
  return (
    <section className="funnel-transformations" aria-labelledby="funnel-transformations-heading">
      <p className="funnel-transformations-eyebrow">{copy.eyebrow}</p>
      <h2 id="funnel-transformations-heading" className="funnel-transformations-headline">
        {parts[0]}
        <span className="funnel-transformations-highlight">{copy.headlineHighlight}</span>
        {parts[1]}
      </h2>
      <p className="funnel-transformations-subhead">{copy.subhead}</p>
      <div className="testimonial-banners">
        {men?.length ? <ScrollingBanner testimonials={men} direction="left" /> : null}
        {women?.length ? <ScrollingBanner testimonials={women} direction="right" /> : null}
      </div>
      {children ? <div className="container">{children}</div> : null}
    </section>
  );
}

function LazyWistia({ mediaId }) {
  const [ref, setRef] = useState(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    if (!ref) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(ref);
    return () => observer.disconnect();
  }, [ref]);

  return (
    <div ref={setRef} className="client-story-video">
      {load ? <WistiaPlayer mediaId={mediaId} aspect={0.5625} /> : null}
    </div>
  );
}

export function ClientStories({ stories }) {
  return (
    <section className="client-stories-section section" aria-label="Real client stories">
      <div className="client-stories-list">
        {stories.map((story) => (
          <article key={story.mediaId} className="client-story-card">
            <LazyWistia mediaId={story.mediaId} />
            <div className="client-story-caption">
              <p className="client-story-name">{story.name}</p>
              <p className="client-story-stat">4EVERFIT client</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ Brand sections ---------------------------- */

export function ExclusiveProgram({ targetId, ctaLabel }) {
  const gridPhotos = Array.from({ length: 40 }, (_, i) => heroBackgroundPhotos[i % heroBackgroundPhotos.length]);

  return (
    <section className="exclusive-program" aria-labelledby="exclusive-program-heading">
      <div className="exclusive-program-bg" aria-hidden="true">
        <div className="exclusive-program-photo-grid">
          {gridPhotos.map((src, i) => (
            <img key={`${src}-${i}`} src={encodeURI(src)} alt="" loading="lazy" decoding="async" />
          ))}
        </div>
        <div className="exclusive-program-overlay" />
      </div>

      <div className="exclusive-program-inner">
        <img
          src={branding.programPhoto}
          alt={`${brand.coach} in Rio de Janeiro`}
          className="exclusive-program-photo"
          width={900}
          height={800}
          loading="lazy"
        />

        <h2 id="exclusive-program-heading" className="exclusive-program-headline">
          <span>Not For Everyone</span>
          <span>By Design</span>
        </h2>

        <p className="exclusive-program-body">
          <span className="exclusive-program-brand">{exclusiveProgramCopy.brand}</span> is an{' '}
          <span className="exclusive-program-exclusive">exclusive</span> program for{' '}
          <strong>{exclusiveProgramCopy.audience}.</strong>
        </p>

        <CtaButton targetId={targetId} label={ctaLabel} variant="inverse" />

        <p className="exclusive-program-footer">
          <strong>Spots are limited</strong> - entry is by application only
        </p>
      </div>
    </section>
  );
}

export function FounderManifesto({ targetId, ctaLabel }) {
  return (
    <section className="founder-manifesto" aria-labelledby="founder-manifesto-heading">
      <div className="founder-manifesto-inner">
        <div className="founder-manifesto-copy" id="founder-manifesto-heading">
          {founderManifestoLines.map((line) => (
            <p
              key={line.text}
              className={`founder-manifesto-line${line.emphasis ? ' founder-manifesto-line--emphasis' : ''}`}
            >
              {line.text}
            </p>
          ))}
        </div>

        <p className="founder-manifesto-tagline">
          A <span className="founder-manifesto-brand">4EVERFIT</span> System{' '}
          <span className="founder-manifesto-tagline-strong">Built For Your Real Life</span>
        </p>

        <p className="founder-manifesto-signature">{brand.coach}</p>
        <p className="founder-manifesto-title">Founder &amp; Coach</p>

        <img
          src={branding.founderPhoto}
          alt={`${brand.coach} before and after his own transformation`}
          className="founder-manifesto-photo founder-manifesto-photo--wide"
          width={1000}
          height={666}
          loading="lazy"
        />

        <CtaButton targetId={targetId} label={ctaLabel} />
      </div>
    </section>
  );
}

export function FinalCta({ targetId, ctaLabel }) {
  return (
    <section className="final-cta section" aria-labelledby="final-cta-heading">
      <h2 id="final-cta-heading" className="final-cta-headline">
        {finalCtaCopy.headline}
      </h2>
      <p className="final-cta-subhead">{finalCtaCopy.subhead}</p>
      <CtaButton targetId={targetId} label={ctaLabel} />
    </section>
  );
}
