import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaptureMode, MotionZone } from '../types';
import { getMotionThresholdPct } from '../utils/format';

interface UseWebcamMotionOptions {
  sensitivity: number;
  cooldownSeconds: number;
  mode: CaptureMode;
  motionZone: MotionZone | null;
  pauseAutoCapture?: boolean;
  onMotionCapture: (dataUrl: string, sourceLabel: string) => void;
}

const MOTION_W = 160;
const MOTION_H = 90;

/**
 * Draws the current video frame onto a 16:9 canvas with object-cover cropping
 * and horizontal mirroring so coordinates match the visible WebcamPreview 1:1.
 */
function drawMirroredCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  targetW: number,
  targetH: number
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;

  const videoAspect = vw / vh;
  const targetAspect = targetW / targetH;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (videoAspect > targetAspect) {
    // Video is wider than 16:9 — crop left/right
    sw = vh * targetAspect;
    sx = (vw - sw) / 2;
  } else if (videoAspect < targetAspect) {
    // Video is taller than 16:9 (e.g. 4:3) — crop top/bottom
    sh = vw / targetAspect;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  ctx.translate(targetW, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
  ctx.restore();
}

export function useWebcamMotion({
  sensitivity,
  cooldownSeconds,
  mode,
  motionZone,
  pauseAutoCapture = false,
  onMotionCapture,
}: UseWebcamMotionOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const motionIntervalRef = useRef<number | null>(null);
  const cooldownIntervalRef = useRef<number | null>(null);
  const isInCooldownRef = useRef(false);

  const sensitivityRef = useRef(sensitivity);
  const cooldownSecondsRef = useRef(cooldownSeconds);
  const modeRef = useRef(mode);
  const motionZoneRef = useRef(motionZone);
  const pauseAutoCaptureRef = useRef(pauseAutoCapture);
  const onMotionCaptureRef = useRef(onMotionCapture);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    cooldownSecondsRef.current = cooldownSeconds;
  }, [cooldownSeconds]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    motionZoneRef.current = motionZone;
  }, [motionZone]);

  useEffect(() => {
    pauseAutoCaptureRef.current = pauseAutoCapture;
  }, [pauseAutoCapture]);

  useEffect(() => {
    onMotionCaptureRef.current = onMotionCapture;
  }, [onMotionCapture]);

  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [showPreviewWrap, setShowPreviewWrap] = useState(false);
  const [motionPct, setMotionPct] = useState(0);
  const [isMotionTriggered, setIsMotionTriggered] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  const captureFrameDataUrl = useCallback((): string | null => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!stream || !video || video.readyState < 2 || video.videoWidth === 0) return null;

    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = video.videoWidth || 640;
    snapCanvas.height = video.videoHeight || 480;
    const ctx = snapCanvas.getContext('2d');
    if (!ctx) return null;

    // Mirror horizontally to match the live preview
    ctx.translate(snapCanvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, snapCanvas.width, snapCanvas.height);

    return snapCanvas.toDataURL('image/jpeg', 0.88);
  }, []);

  const startCooldown = useCallback(() => {
    isInCooldownRef.current = true;
    let remaining = Math.max(1, Math.round(cooldownSecondsRef.current));
    setCooldownRemaining(remaining);

    if (cooldownIntervalRef.current) {
      window.clearInterval(cooldownIntervalRef.current);
    }

    cooldownIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (cooldownIntervalRef.current) {
          window.clearInterval(cooldownIntervalRef.current);
          cooldownIntervalRef.current = null;
        }
        isInCooldownRef.current = false;
        setCooldownRemaining(0);
      } else {
        setCooldownRemaining(remaining);
      }
    }, 1000);
  }, []);

  const stopWebcam = useCallback(() => {
    if (motionIntervalRef.current) {
      window.clearInterval(motionIntervalRef.current);
      motionIntervalRef.current = null;
    }
    if (cooldownIntervalRef.current) {
      window.clearInterval(cooldownIntervalRef.current);
      cooldownIntervalRef.current = null;
    }
    isInCooldownRef.current = false;
    setCooldownRemaining(0);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    prevFrameRef.current = null;
    setLiveStream(null);
    setIsWebcamActive(false);
    setShowPreviewWrap(false);
    setMotionPct(0);
    setIsMotionTriggered(false);
    setStatusMessage('');
  }, []);

  const startWebcam = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatusMessage("Looks like your browser can't access the camera here.");
      setShowPreviewWrap(true);
      setIsWebcamActive(false);
      return false;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      stream.getVideoTracks().forEach((track) => {
        track.enabled = true;
      });

      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        video.srcObject = stream;
        await video.play().catch(() => {});
      }

      setLiveStream(stream);
      setIsWebcamActive(true);
      setShowPreviewWrap(true);
      setStatusMessage(
        'Drag a box around the cookies & milk, or open Full View to line up the shot.'
      );
      prevFrameRef.current = null;

      if (motionIntervalRef.current) {
        window.clearInterval(motionIntervalRef.current);
      }

      motionIntervalRef.current = window.setInterval(() => {
        const currentVideo = videoRef.current;
        const canvas = motionCanvasRef.current;
        if (
          !currentVideo ||
          !canvas ||
          currentVideo.readyState < 2 ||
          currentVideo.videoWidth === 0
        ) {
          return;
        }

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // Draw mirrored 16:9 cover crop so motionZone coordinates match WebcamPreview 1:1
        drawMirroredCover(ctx, currentVideo, MOTION_W, MOTION_H);
        const frame = ctx.getImageData(0, 0, MOTION_W, MOTION_H).data;

        const prev = prevFrameRef.current;
        if (prev) {
          const zone = motionZoneRef.current;
          const x0 = zone ? Math.max(0, Math.floor(zone.x * MOTION_W)) : 0;
          const y0 = zone ? Math.max(0, Math.floor(zone.y * MOTION_H)) : 0;
          const x1 = zone
            ? Math.min(MOTION_W, Math.ceil((zone.x + zone.w) * MOTION_W))
            : MOTION_W;
          const y1 = zone
            ? Math.min(MOTION_H, Math.ceil((zone.y + zone.h) * MOTION_H))
            : MOTION_H;

          let diffPixels = 0;
          let sampledPixels = 0;
          const pixelLumThreshold = 26;

          for (let y = y0; y < y1; y++) {
            const rowOffset = y * MOTION_W;
            for (let x = x0; x < x1; x++) {
              const i = (rowOffset + x) * 4;
              const lumNow = frame[i] * 0.299 + frame[i + 1] * 0.587 + frame[i + 2] * 0.114;
              const lumPrev = prev[i] * 0.299 + prev[i + 1] * 0.587 + prev[i + 2] * 0.114;
              if (Math.abs(lumNow - lumPrev) > pixelLumThreshold) diffPixels++;
              sampledPixels++;
            }
          }

          const pct =
            sampledPixels > 0
              ? Math.min(100, Math.round((diffPixels / sampledPixels) * 260))
              : 0;
          const triggerPct = getMotionThresholdPct(sensitivityRef.current);

          setMotionPct(pct);
          const triggered = pct >= triggerPct;
          setIsMotionTriggered(triggered);

          if (
            triggered &&
            modeRef.current === 'live' &&
            !pauseAutoCaptureRef.current &&
            !isInCooldownRef.current
          ) {
            const dataUrl = captureFrameDataUrl();
            if (dataUrl) {
              startCooldown();
              const label = zone ? 'Watch Box Motion' : 'Motion Camera';
              onMotionCaptureRef.current(dataUrl, label);
            }
          }
        }

        prevFrameRef.current = new Uint8ClampedArray(frame);
      }, 180);

      return true;
    } catch {
      setStatusMessage(
        'Camera permission got blocked — allow it in your browser and try again.'
      );
      setShowPreviewWrap(true);
      setIsWebcamActive(false);
      return false;
    }
  }, [captureFrameDataUrl, startCooldown]);

  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, [stopWebcam]);

  return {
    videoRef,
    motionCanvasRef,
    liveStream,
    isWebcamActive,
    statusMessage,
    showPreviewWrap,
    motionPct,
    isMotionTriggered,
    cooldownRemaining,
    startWebcam,
    stopWebcam,
    captureFrameDataUrl,
  };
}
