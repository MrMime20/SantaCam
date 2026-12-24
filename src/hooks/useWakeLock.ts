import { useCallback, useEffect, useRef, useState } from 'react';

export interface WakeLockState {
  isSupported: boolean;
  isActive: boolean;
  needsGesture: boolean;
}

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
  removeEventListener: (type: 'release', listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

export function useWakeLock(enabled: boolean): WakeLockState {
  const isSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator && !!navigator.wakeLock;

  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const enabledRef = useRef(enabled);
  const [isActive, setIsActive] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const release = useCallback(async () => {
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors when document is already hidden/unloading
      }
    }
    setIsActive(false);
  }, []);

  const request = useCallback(async () => {
    if (!isSupported || !enabledRef.current || document.visibilityState !== 'visible') {
      return;
    }

    if (sentinelRef.current && !sentinelRef.current.released) {
      setIsActive(true);
      setNeedsGesture(false);
      return;
    }

    try {
      const nav = navigator as NavigatorWithWakeLock;
      const sentinel = await nav.wakeLock!.request('screen');

      const handleRelease = () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
          setIsActive(false);
        }
      };

      sentinel.addEventListener('release', handleRelease);
      sentinelRef.current = sentinel;
      setIsActive(true);
      setNeedsGesture(false);
    } catch {
      setIsActive(false);
      setNeedsGesture(true);
    }
  }, [isSupported]);

  useEffect(() => {
    if (!isSupported) return;

    if (!enabled) {
      void release();
      setNeedsGesture(false);
      return;
    }

    void request();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabledRef.current) {
        void request();
      }
    };

    const handleUserGesture = () => {
      if (enabledRef.current && (!sentinelRef.current || sentinelRef.current.released)) {
        void request();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });

    // Periodic safety check in case a platform drops the lock silently
    const retryInterval = window.setInterval(() => {
      if (
        enabledRef.current &&
        document.visibilityState === 'visible' &&
        (!sentinelRef.current || sentinelRef.current.released)
      ) {
        void request();
      }
    }, 30000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      window.clearInterval(retryInterval);
      void release();
    };
  }, [enabled, isSupported, release, request]);

  return { isSupported, isActive, needsGesture };
}
