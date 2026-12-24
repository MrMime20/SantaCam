export type CaptureMode = 'live' | 'trap';

export interface MotionZone {
  /** Normalized 0..1 coordinates on the mirrored 16:9 preview */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SantaFrame {
  id: string;
  image: string;
  /** Exact wall-clock timestamp with seconds, e.g. "01:39:02" */
  timestamp: string;
  /** Short human note shown in the capture replay */
  label: string;
}

export interface SantaSettings {
  mode: CaptureMode;
  /** Trigger HH:MM (24-hour) */
  triggerTime: string;
  armed: boolean;
  sensitivity: number;
  cooldownSeconds: number;
  brotherEmail: string;
  autoSend: boolean;
  /** Multi-photo burst sequence for the morning-after reveal */
  santaFrames: SantaFrame[];
  motionZone: MotionZone | null;
  soundEnabled: boolean;
  flashEnabled: boolean;
  dimNightMode: boolean;
  /** Automatically switch back to Live Camera after the scheduled trap burst triggers */
  autoReturnToLive: boolean;
  /** Request Screen Wake Lock so the computer stays awake and unlocked overnight */
  keepScreenAwake: boolean;
}

export interface SightingFrameSnapshot {
  id: string;
  image: string;
  timestamp: string;
  label: string;
}

export interface SightingRecord {
  id: number;
  /** Wall-clock epoch milliseconds when this record was created (falls back to id for legacy entries) */
  createdAt?: number;
  time: string;
  confidence: string;
  source: string;
  image: string;
  /** Multi-frame sequence if captured from Tonight's Trap */
  frames?: SightingFrameSnapshot[];
  /** Snapshot of the watch box active when this event happened */
  watchZone?: MotionZone | null;
  /** True for Santa trap reveals, false for live test shots */
  isTrapEvent?: boolean;
}

export interface LiveCaptureRecord {
  id: number;
  image: string;
  time: string;
  source: string;
}

export const STORAGE_KEY = 'santaCamSettings_v2';
export const LEGACY_STORAGE_KEY = 'santaCamSettings_v1';
export const SIGHTINGS_KEY = 'santaCamSightings_v2';

function makeDefaultSantaSvg(pose: 'enter' | 'cookies' | 'exit', stamp: string): string {
  const santaX = pose === 'enter' ? 255 : pose === 'cookies' ? 405 : 535;
  const santaY = pose === 'cookies' ? 195 : 178;
  const armPath =
    pose === 'cookies'
      ? `M ${santaX + 28} ${santaY + 55} Q ${santaX + 68} ${santaY + 72} ${santaX + 96} ${santaY + 95}`
      : pose === 'enter'
        ? `M ${santaX + 22} ${santaY + 60} L ${santaX + 62} ${santaY + 86}`
        : `M ${santaX - 18} ${santaY + 58} L ${santaX - 60} ${santaY + 28}`;
  const cookiesGone = pose === 'exit';

  return (
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <defs>
          <radialGradient id="hearth" cx="52%" cy="85%" r="55%">
            <stop offset="0%" stop-color="#c85f2c" stop-opacity="0.45"/>
            <stop offset="55%" stop-color="#5c2814" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#0b0f0d" stop-opacity="1"/>
          </radialGradient>
        </defs>
        <rect width="800" height="450" fill="#0b0f0d"/>
        <rect width="800" height="450" fill="url(#hearth)"/>
        <!-- Window -->
        <rect x="52" y="54" width="150" height="190" rx="6" fill="#131c1a" stroke="#26312d" stroke-width="5"/>
        <line x1="127" y1="54" x2="127" y2="244" stroke="#26312d" stroke-width="4"/>
        <line x1="52" y1="149" x2="202" y2="149" stroke="#26312d" stroke-width="4"/>
        <circle cx="96" cy="96" r="18" fill="#f2e6c9" opacity="0.72"/>
        <!-- Table with cookies & milk -->
        <rect x="468" y="318" width="142" height="14" rx="3" fill="#2c211a"/>
        <rect x="484" y="332" width="10" height="82" fill="#221914"/>
        <rect x="586" y="332" width="10" height="82" fill="#221914"/>
        <!-- Milk glass -->
        <rect x="504" y="280" width="22" height="38" rx="3" fill="#d9e2df" opacity="0.35" stroke="#eef2f0" stroke-opacity="0.4"/>
        <rect x="506" y="${cookiesGone ? '309' : '289'}" width="18" height="${cookiesGone ? '7' : '27'}" rx="2" fill="#f2eee6" opacity="0.88"/>
        <!-- Cookie plate -->
        <ellipse cx="564" cy="316" rx="28" ry="6" fill="#d9d2c5" opacity="0.85"/>
        ${
          cookiesGone
            ? `<circle cx="556" cy="314" r="2" fill="#a8703b"/><circle cx="570" cy="315" r="1.8" fill="#a8703b"/>`
            : `<ellipse cx="554" cy="311" rx="9" ry="5" fill="#b47b43"/><ellipse cx="570" cy="310" rx="9" ry="5" fill="#9f6834"/><ellipse cx="562" cy="306" rx="8" ry="4.5" fill="#c28a51"/>`
        }
        <!-- Pine tree -->
        <polygon points="688,108 616,304 760,304" fill="#173827"/>
        <polygon points="688,172 602,358 774,358" fill="#1d4430"/>
        <circle cx="688" cy="106" r="8" fill="#e9a84c"/>
        <circle cx="662" cy="240" r="3.5" fill="#e9a84c" opacity="0.8"/>
        <circle cx="712" cy="268" r="3.5" fill="#d6453a" opacity="0.8"/>
        <circle cx="680" cy="304" r="3.5" fill="#f2eee6" opacity="0.75"/>
        <!-- Santa figure -->
        <g>
          <!-- Sack -->
          <ellipse cx="${santaX - 36}" cy="${santaY + 92}" rx="34" ry="46" transform="rotate(-14 ${santaX - 36} ${santaY + 92})" fill="#2a211b"/>
          <!-- Coat body (red channel dominant so Red Mask detects it!) -->
          <path d="M ${santaX - 46} ${santaY + 195} Q ${santaX - 42} ${santaY + 42} ${santaX} ${santaY + 42} Q ${santaX + 42} ${santaY + 42} ${santaX + 48} ${santaY + 195} Z" fill="#9d221c"/>
          <!-- Belt -->
          <rect x="${santaX - 40}" y="${santaY + 114}" width="80" height="14" rx="2" fill="#171412"/>
          <rect x="${santaX - 9}" y="${santaY + 112}" width="18" height="18" rx="2" fill="none" stroke="#e9a84c" stroke-width="3"/>
          <!-- Trim -->
          <rect x="${santaX - 6}" y="${santaY + 46}" width="12" height="148" fill="#e9e3d8" opacity="0.85"/>
          <!-- Arm -->
          <path d="${armPath}" stroke="#a62620" stroke-width="18" stroke-linecap="round" fill="none"/>
          <!-- Head + beard -->
          <circle cx="${santaX}" cy="${santaY}" r="26" fill="#231c18"/>
          <path d="M ${santaX - 22} ${santaY + 10} Q ${santaX} ${santaY + 52} ${santaX + 22} ${santaY + 10} Z" fill="#e9e3d8"/>
          <!-- Hat -->
          <path d="M ${santaX - 28} ${santaY - 12} Q ${santaX} ${santaY - 56} ${santaX + 38} ${santaY - 18} L ${santaX + 26} ${santaY - 6} Q ${santaX} ${santaY - 22} ${santaX - 26} ${santaY - 6} Z" fill="#b82921"/>
          <rect x="${santaX - 28}" y="${santaY - 14}" width="56" height="9" rx="4" fill="#f2eee6"/>
          <circle cx="${santaX + 38}" cy="${santaY - 16}" r="7" fill="#f2eee6"/>
        </g>
        <!-- Subtle cam burn-in placeholder -->
        <text x="26" y="424" fill="#f2eee6" fill-opacity="0.4" font-family="monospace" font-size="13">SAMPLE FRAME · ${stamp}</text>
      </svg>
    `)
  );
}

export const DEFAULT_SANTA_FRAMES: SantaFrame[] = [
  {
    id: 'default-1',
    image: makeDefaultSantaSvg('enter', '01:39:02'),
    timestamp: '01:39:02',
    label: 'Walked in past the window',
  },
  {
    id: 'default-2',
    image: makeDefaultSantaSvg('cookies', '01:39:07'),
    timestamp: '01:39:07',
    label: 'Reached right for the cookies',
  },
  {
    id: 'default-3',
    image: makeDefaultSantaSvg('exit', '01:39:14'),
    timestamp: '01:39:14',
    label: 'Milk mostly gone, heading back out',
  },
];

export const DEFAULT_SANTA_IMAGE = DEFAULT_SANTA_FRAMES[1].image;

export const DEFAULT_SETTINGS: SantaSettings = {
  mode: 'live',
  triggerTime: '01:39',
  armed: true,
  sensitivity: 65,
  cooldownSeconds: 5,
  brotherEmail: '',
  autoSend: true,
  santaFrames: DEFAULT_SANTA_FRAMES,
  motionZone: null,
  soundEnabled: true,
  flashEnabled: true,
  dimNightMode: false,
  autoReturnToLive: true,
  keepScreenAwake: true,
};
