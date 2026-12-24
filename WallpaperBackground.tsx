import { useCallback, useEffect, useRef } from 'react';

interface WallpaperBackgroundProps {
  dimmed?: boolean;
}

const WALLPAPER_VIDEO_OPTIMIZED = '/assets/aistudio/wallpaper-1080p.mp4';
const WALLPAPER_VIDEO_ORIGINAL = '/assets/aistudio/10760606-uhd_3840_2160_25fps_b1d4f265.mp4';
const WALLPAPER_POSTER = '/assets/aistudio/wallpaper-poster.jpg';
const WALLPAPER_PLAYBACK_RATE = 0.5;

export function WallpaperBackground({ dimmed = false }: WallpaperBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const ensurePlaying = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    // Set DOM properties and attributes explicitly so muted autoplay works in all browsers/iframes
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('autoplay', '');

    video.defaultPlaybackRate = WALLPAPER_PLAYBACK_RATE;
    video.playbackRate = WALLPAPER_PLAYBACK_RATE;

    if (video.paused) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Retry on first user gesture if autoplay was blocked
        });
      }
    }
  }, []);

  useEffect(() => {
    ensurePlaying();

    // Fallback: if an embedded browser blocks initial autoplay, start on the first interaction
    const handleFirstInteraction = () => {
      ensurePlaying();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true, passive: true });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        ensurePlaying();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [ensurePlaying]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-[#0d0806]">
      <video
        ref={videoRef}
        poster={WALLPAPER_POSTER}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={ensurePlaying}
        onLoadedData={ensurePlaying}
        onCanPlay={ensurePlaying}
        onPlay={ensurePlaying}
        className="w-full h-full object-cover"
        aria-hidden="true"
      >
        <source src={WALLPAPER_VIDEO_OPTIMIZED} type="video/mp4" />
        <source src={WALLPAPER_VIDEO_ORIGINAL} type="video/mp4" />
      </video>

      {/* Subtle warm vignette to keep the clock and corner text easy to read */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 88% 82% at 54% 48%, rgba(13, 8, 6, 0.14) 0%, rgba(10, 6, 5, 0.42) 100%)',
        }}
      />

      {/* Gentle edge grain */}
      <div className="film-grain absolute inset-0 opacity-60" />

      {/* Optional extra bedtime screen dimming */}
      {dimmed && (
        <div className="absolute inset-0 bg-[#050404]/62 transition-opacity duration-500" />
      )}
    </div>
  );
}
