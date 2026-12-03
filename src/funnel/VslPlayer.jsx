import { useEffect, useRef, useState } from 'react';

const PLAYER_SRC = 'https://fast.wistia.com/player.js';

function ensureScript(src, { module = false } = {}) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  if (module) script.type = 'module';
  document.head.appendChild(script);
}

/**
 * VSL player. The training video starts muted behind a "Click to unmute" card.
 * The opt-in video (`startWithSound`) starts the embed with sound. If the browser
 * blocks that, the card comes back so a click can start it with sound from 0:00.
 *
 * Callbacks: onPlay (sound starts), onHalf (50% watched), onComplete (end).
 */
export default function VslPlayer({
  mediaId,
  aspect = 16 / 9,
  title,
  startWithSound = false,
  playOverlay = false,
  onPlay,
  onHalf,
  onComplete,
}) {
  const videoRef = useRef(null);
  const firedRef = useRef({ play: false, half: false, end: false });
  const callbacks = useRef({ onPlay, onHalf, onComplete });
  callbacks.current = { onPlay, onHalf, onComplete };
  const [needsUnmute, setNeedsUnmute] = useState(!startWithSound);

  useEffect(() => {
    if (!mediaId) return undefined;
    ensureScript(PLAYER_SRC);
    ensureScript(`https://fast.wistia.com/embed/${mediaId}.js`, { module: true });

    let cancelled = false;
    window._wq = window._wq || [];
    const entry = {
      id: mediaId,
      options: {
        autoPlay: true,
        muted: !startWithSound,
        silentAutoPlay: startWithSound ? false : 'allow',
        volume: 1,
        playsinline: true,
        endVideoBehavior: 'default',
      },
      onReady(video) {
        if (cancelled) return;
        videoRef.current = video;

        const playAudible = () => {
          video.time(0);
          video.unmute();
          if (typeof video.volume === 'function') video.volume(1);
          return video.play();
        };

        const markPlaying = () => {
          const stillMuted = typeof video.isMuted === 'function' && video.isMuted();
          if (stillMuted) return false;
          setNeedsUnmute(false);
          if (!firedRef.current.play) {
            firedRef.current.play = true;
            callbacks.current.onPlay?.();
          }
          return true;
        };

        const playMuted = () => {
          setNeedsUnmute(true);
          video.mute();
          const result = video.play();
          if (result && typeof result.catch === 'function') result.catch(() => {});
        };

        if (startWithSound) {
          const result = playAudible();
          if (result && typeof result.then === 'function') {
            result
              .then(() => {
                if (!markPlaying()) playMuted();
              })
              .catch(() => playMuted());
          } else if (!markPlaying()) {
            playMuted();
          }
        } else {
          video.mute();
          const result = video.play();
          if (result && typeof result.catch === 'function') result.catch(() => {});
        }

        video.bind('percentwatchedchanged', (percent) => {
          if (!firedRef.current.half && percent >= 0.5) {
            firedRef.current.half = true;
            callbacks.current.onHalf?.();
          }
        });
        video.bind('end', () => {
          if (firedRef.current.end) return;
          firedRef.current.end = true;
          callbacks.current.onComplete?.();
        });
        video.bind('unmute', () => setNeedsUnmute(false));
      },
    };
    window._wq.push(entry);

    return () => {
      cancelled = true;
      window._wq.push({ revoke: entry });
    };
  }, [mediaId, startWithSound]);

  function handleUnmute() {
    const video = videoRef.current;
    setNeedsUnmute(false);
    if (!firedRef.current.play) {
      firedRef.current.play = true;
      callbacks.current.onPlay?.();
    }
    const el = document.querySelector(`wistia-player[media-id="${mediaId}"]`);
    if (el) {
      el.muted = false;
      el.removeAttribute('muted');
      try {
        el.currentTime = 0;
      } catch {
        /* seek can throw before the media is ready */
      }
      const played = el.play?.();
      if (played && typeof played.catch === 'function') played.catch(() => {});
    }
    if (!video) return;
    video.time(0);
    video.unmute();
    if (typeof video.volume === 'function') video.volume(1);
    const result = video.play();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  }

  const paddingTop = `${((1 / aspect) * 100).toFixed(4)}%`;

  if (!mediaId) {
    return (
      <div className="vsl-section">
        <div className="vsl-player vsl-player--pending" style={{ aspectRatio: String(aspect) }}>
          <div className="vsl-player-pending">
            <span className="vsl-player-pending-title">{title}</span>
            <span className="vsl-player-pending-note">Video uploading. Add the Wistia ID to go live.</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vsl-section">
      <div className="vsl-player vsl-player--wistia" style={{ aspectRatio: String(aspect) }}>
        <style>
          {`wistia-player[media-id='${mediaId}']:not(:defined){background:center/contain no-repeat url('https://fast.wistia.com/embed/medias/${mediaId}/swatch');display:block;filter:blur(5px);padding-top:${paddingTop};}`}
        </style>
        <wistia-player
          media-id={mediaId}
          aspect={String(aspect)}
          autoplay=""
          playsinline=""
          {...(startWithSound ? {} : { muted: '' })}
        />
        {needsUnmute && (
          <button
            type="button"
            className={`vsl-player-unmute${playOverlay ? ' vsl-player-unmute--solid' : ''}`}
            onClick={handleUnmute}
            aria-label={playOverlay ? 'Play video' : 'Unmute video'}
          >
            <span className="vsl-player-unmute-card">
              <svg className="vsl-player-unmute-icon" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M8 24v16h10l14 12V12L18 24H8zm36.4 4.6a8 8 0 0 1 0 6.8l-3.5-2a4 4 0 0 0 0-2.8l3.5-2zm6.3-8.3a20 20 0 0 1 0 23.4l-3.6-2.1a16 16 0 0 0 0-19.2l3.6-2.1z"
                />
              </svg>
              <span className="vsl-player-unmute-copy">
                {playOverlay ? (
                  <span>Click to play video</span>
                ) : (
                  <>
                    <span>Your Video Is Playing</span>
                    <span>Click To Unmute</span>
                  </>
                )}
              </span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
