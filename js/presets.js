// One-click Layout Presets + validated BT1:... share codes (export/import any setup).
export const PRESETS = [
  {
    id: 'calm',
    name: 'Calm',
    emoji: '🌿',
    description: 'Soft mist, editorial serif clock, gentle fade, fireflies & breathing room.',
    wallpaper: 'mist',
    settings: {
      accent: 'aqua',
      clockFont: 'serif',
      clockScale: 96,
      clockWeight: 400,
      clockFade: 38,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 0,
      wallDim: 6,
      ambientMode: 'fireflies',
      ambientSound: 'wind',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'default',
    },
    widgets: [
      { type: 'focus', size: '4x2' },
      { type: 'breathe', size: '2x2' },
      { type: 'spark', size: '4x2' },
      { type: 'habits', size: '2x2' },
    ],
  },
  {
    id: 'student',
    name: 'Student',
    emoji: '🎓',
    description: 'Mission Control, Flashcards (Python/AI/ML), Pomodoro, Goals & Countdown.',
    wallpaper: 'glen',
    settings: {
      accent: 'violet',
      clockFont: 'inter',
      clockScale: 90,
      clockWeight: 500,
      clockFade: 30,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 2,
      wallDim: 16,
      ambientMode: 'auto',
      ambientSound: 'rain',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'glass',
    },
    widgets: [
      { type: 'mission', size: '4x2' },
      { type: 'flashcards', size: '4x2' },
      { type: 'pomodoro', size: '2x2' },
      { type: 'goals', size: '2x2' },
      { type: 'countdown', size: '2x2' },
    ],
  },
  {
    id: 'deep',
    name: 'Deep Work',
    emoji: '⚡',
    description: 'Dark focus desk, mono clock, Pomodoro + Brown noise + To-do + Scratchpad.',
    wallpaper: 'dusk',
    settings: {
      accent: 'amber',
      clockFont: 'mono',
      clockScale: 84,
      clockWeight: 400,
      clockFade: 42,
      clockLiquid: false,
      clockSeconds: false,
      night: true,
      wallBlur: 6,
      wallDim: 28,
      ambientMode: 'stars',
      ambientSound: 'brown',
      parallax: false,
      animMode: 'spring',
      iconStyle: 'mono',
    },
    widgets: [
      { type: 'pomodoro', size: '2x2' },
      { type: 'todo', size: '2x4' },
      { type: 'focus', size: '4x2' },
      { type: 'sounds', size: '2x2' },
      { type: 'scratchpad', size: '4x2' },
    ],
  },
  {
    id: 'creator',
    name: 'Creator Desk',
    emoji: '🎬',
    description: 'Vibrant creator command hub: Mission Control, Goals, Tech Feed & Tab Workspaces.',
    wallpaper: 'builtin',
    settings: {
      accent: 'rose',
      clockFont: 'oswald',
      clockScale: 102,
      clockWeight: 500,
      clockFade: 32,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 1,
      wallDim: 12,
      ambientMode: 'aurora',
      ambientSound: 'drone',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'tinted',
    },
    widgets: [
      { type: 'mission', size: '4x2' },
      { type: 'goals', size: '4x2' },
      { type: 'tabstash', size: '2x2' },
      { type: 'feed', size: '4x2' },
      { type: 'quicktools', size: '2x2' },
    ],
  },
  {
    id: 'minimal',
    name: 'Minimal',
    emoji: '◯',
    description: 'Pure iOS lock screen. Large faded glass clock, crisp horizon, zero clutter.',
    wallpaper: 'mist',
    settings: {
      accent: 'sky',
      clockFont: 'inter',
      clockScale: 112,
      clockWeight: 300,
      clockFade: 40,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 0,
      wallDim: 0,
      ambientMode: 'dust',
      ambientSound: 'off',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'glass',
      widgetsShown: false,
    },
    widgets: [],
  },
  {
    id: 'midnight',
    name: 'Midnight Glass',
    emoji: '🌌',
    description: 'Deep dusk, Display Liquid Glass clock, shooting stars, warm drone & clear icons.',
    wallpaper: 'dusk',
    settings: {
      accent: 'sky',
      clockFont: 'display',
      clockScale: 100,
      clockWeight: 500,
      clockFade: 38,
      clockLiquid: true,
      clockSeconds: false,
      night: true,
      wallBlur: 1,
      wallDim: 18,
      ambientMode: 'stars',
      ambientSound: 'drone',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'glass',
      widgetsShown: true,
    },
    widgets: [
      { type: 'mission', size: '4x2' },
      { type: 'sounds', size: '2x2' },
      { type: 'focus', size: '4x2' },
    ],
  },
  {
    id: 'dev',
    name: 'Dev Terminal',
    emoji: '💻',
    description: 'Crisp mono typography, mint accent, brown noise, Scratchpad, Quick Tools & Tech Feed.',
    wallpaper: 'dusk',
    settings: {
      accent: 'mint',
      clockFont: 'mono',
      clockScale: 86,
      clockWeight: 500,
      clockFade: 34,
      clockLiquid: false,
      clockSeconds: true,
      night: true,
      wallBlur: 5,
      wallDim: 26,
      ambientMode: 'off',
      ambientSound: 'brown',
      parallax: false,
      animMode: 'spring',
      iconStyle: 'mono',
      widgetsShown: true,
    },
    widgets: [
      { type: 'feed', size: '4x2' },
      { type: 'scratchpad', size: '4x2' },
      { type: 'quicktools', size: '2x2' },
      { type: 'tabstash', size: '2x2' },
      { type: 'pomodoro', size: '2x2' },
    ],
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    emoji: '🌅',
    description: 'Warm editorial serif clock, amber glow, sunlit dust, gentle wind & daily habits.',
    wallpaper: 'builtin',
    settings: {
      accent: 'amber',
      clockFont: 'serif',
      clockScale: 98,
      clockWeight: 400,
      clockFade: 36,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 0,
      wallDim: 4,
      ambientMode: 'dust',
      ambientSound: 'wind',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'default',
      widgetsShown: true,
    },
    widgets: [
      { type: 'spark', size: '4x2' },
      { type: 'habits', size: '2x2' },
      { type: 'water', size: '2x2' },
      { type: 'focus', size: '4x2' },
    ],
  },
  {
    id: 'daylight',
    name: 'Daylight Clean',
    emoji: '☀️',
    description: 'Bright airy mist, sharp Inter clock, zero blur & clean Mission Control + To-do.',
    wallpaper: 'mist',
    settings: {
      accent: 'sky',
      clockFont: 'inter',
      clockScale: 94,
      clockWeight: 500,
      clockFade: 26,
      clockLiquid: true,
      clockSeconds: false,
      night: false,
      wallBlur: 0,
      wallDim: 0,
      ambientMode: 'off',
      ambientSound: 'off',
      parallax: true,
      animMode: 'genie',
      iconStyle: 'default',
      widgetsShown: true,
    },
    widgets: [
      { type: 'mission', size: '4x2' },
      { type: 'todo', size: '2x4' },
      { type: 'countdown', size: '2x2' },
    ],
  },
  {
    id: 'sprint',
    name: 'Focus Sprint',
    emoji: '🧠',
    description: 'Distraction-free sprint desk: bold Oswald clock, rose accent, rain & Pomodoro.',
    wallpaper: 'glen',
    settings: {
      accent: 'rose',
      clockFont: 'oswald',
      clockScale: 92,
      clockWeight: 500,
      clockFade: 40,
      clockLiquid: true,
      clockSeconds: false,
      night: true,
      wallBlur: 7,
      wallDim: 34,
      ambientMode: 'rain',
      ambientSound: 'rain',
      parallax: false,
      animMode: 'spring',
      iconStyle: 'tinted',
      hideLabels: true,
      widgetsShown: true,
    },
    widgets: [
      { type: 'pomodoro', size: '2x2' },
      { type: 'focus', size: '4x2' },
      { type: 'water', size: '2x2' },
      { type: 'sounds', size: '2x2' },
    ],
  },
];

const VALID_WALLS = ['dusk', 'glen', 'mist', 'builtin', 'dolomites', 'highlands', 'pass', 'canyon', 'lagoon', 'summit', 'dunes', 'forest', 'viaduct'];
const SHARE_KEYS = [
  'accent', 'clockFont', 'clockScale', 'clockWeight', 'clockFade', 'clockLiquid', 'clockSeconds',
  'clock24', 'clockMini', 'night', 'wallBlur', 'wallDim', 'ambientMode', 'ambientSound', 'ambientVol',
  'parallax', 'animMode', 'iconStyle', 'hideLabels', 'solidGlass', 'barStyle', 'barScale', 'barCount',
  'widgetsShown', 'widgetsFree', 'clockShadow', 'clockSpacing',
];

function b64Encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64Decode(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Export current visual layout + widget list (no private URLs/tokens/notes) as a shareable PT1: code. */
export function encodeShareCode(profile, settings) {
  const safeSettings = {};
  for (const k of SHARE_KEYS) if (k in settings) safeSettings[k] = settings[k];
  const wall = VALID_WALLS.includes(profile?.wallpaper) ? profile.wallpaper : 'dusk';
  const payload = {
    v: 1,
    wallpaper: wall,
    settings: safeSettings,
    widgets: (profile?.widgets || []).map((w) => ({ type: w.type, size: w.size, bg: w.bg })),
  };
  return 'PT1:' + b64Encode(JSON.stringify(payload));
}

const VALID_ACCENTS = new Set(['auto', 'aqua', 'violet', 'amber', 'rose', 'mint', 'sky']);
const VALID_FONTS = new Set(['oswald', 'inter', 'serif', 'mono', 'display']);
const VALID_AMBIENT = new Set(['off', 'auto', 'stars', 'rain', 'snow', 'bubbles', 'fireflies', 'aurora', 'dust']);
const VALID_SOUNDS = new Set(['off', 'rain', 'brown', 'wind', 'drone']);
const VALID_ANIMS = new Set(['genie', 'spring', 'minimal']);
const VALID_ICONS = new Set(['default', 'glass', 'tinted', 'mono']);
const clamp = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

function sanitizeSettings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const pickEnum = (k, set) => { if (typeof raw[k] === 'string' && set.has(raw[k])) out[k] = raw[k]; };
  const pickBool = (k) => { if (typeof raw[k] === 'boolean') out[k] = raw[k]; };
  const pickNum = (k, lo, hi) => { if (k in raw && Number.isFinite(Number(raw[k]))) out[k] = clamp(raw[k], lo, hi, lo); };
  pickEnum('accent', VALID_ACCENTS);
  pickEnum('clockFont', VALID_FONTS);
  pickEnum('ambientMode', VALID_AMBIENT);
  pickEnum('ambientSound', VALID_SOUNDS);
  pickEnum('animMode', VALID_ANIMS);
  pickEnum('iconStyle', VALID_ICONS);
  if (raw.barStyle === 'bar' || raw.barStyle === 'drawer') out.barStyle = raw.barStyle;
  pickBool('clockLiquid'); pickBool('clockSeconds'); pickBool('clock24'); pickBool('clockMini');
  pickBool('night'); pickBool('parallax'); pickBool('hideLabels'); pickBool('solidGlass');
  pickBool('widgetsShown'); pickBool('widgetsFree');
  pickNum('clockScale', 50, 150);
  pickNum('clockWeight', 200, 700);
  pickNum('clockFade', 0, 100);
  pickNum('clockSpacing', -4, 10);
  pickNum('clockShadow', 0, 60);
  pickNum('wallBlur', 0, 20);
  pickNum('wallDim', 0, 80);
  pickNum('ambientVol', 0, 1);
  pickNum('barScale', 70, 150);
  pickNum('barCount', 3, 16);
  return out;
}

/** Decode & strictly validate a PT1:... (or legacy BT1:...) share code. Throws with a plain message if invalid. */
export function decodeShareCode(code, isKnownWidget) {
  const raw = String(code || '').trim();
  if (!raw.startsWith('PT1:') && !raw.startsWith('BT1:')) throw new Error('Share codes start with PT1: (or BT1:)');
  if (raw.length > 20000) throw new Error('Share code is too large.');
  let parsed;
  try { parsed = JSON.parse(b64Decode(raw.slice(4))); } catch { throw new Error('That share code looks corrupted.'); }
  if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) throw new Error('Unsupported share code version.');
  const safeSettings = sanitizeSettings(parsed.settings);
  const wallpaper = VALID_WALLS.includes(parsed.wallpaper) ? parsed.wallpaper : 'dusk';
  const validBg = new Set(['own', 'glass', 'dark', 'clear']);
  const widgets = Array.isArray(parsed.widgets)
    ? parsed.widgets
      .filter((w) => w && typeof w.type === 'string' && (!isKnownWidget || isKnownWidget(w.type)))
      .slice(0, 14)
      .map((w) => ({
        type: w.type,
        size: ['2x2', '2x4', '4x2', '4x4'].includes(w.size) ? w.size : '2x2',
        ...(typeof w.bg === 'string' && validBg.has(w.bg) ? { bg: w.bg } : {}),
      }))
    : [];
  return { wallpaper, settings: safeSettings, widgets };
}

/** Check if a preset closely matches the current wallpaper & style settings. */
export function presetMatches(preset, profile, settings) {
  if (!preset || !profile || !settings) return false;
  if (preset.wallpaper !== profile.wallpaper) return false;
  const s = preset.settings || {};
  return (s.accent ? s.accent === settings.accent : true)
    && (s.clockFont ? s.clockFont === settings.clockFont : true)
    && (s.ambientMode ? s.ambientMode === settings.ambientMode : true)
    && (s.iconStyle ? s.iconStyle === settings.iconStyle : true);
}

/** Clean default Plus Tab style used by the one-click Reset to Default Style button. */
export const DEFAULT_STYLE_RESET = {
  accent: 'aqua',
  clockFont: 'oswald',
  clockScale: 100,
  clockWeight: 400,
  clockFade: 32,
  clockLiquid: true,
  clockSpacing: 0,
  clockShadow: 25,
  clockSeconds: false,
  clockMini: false,
  wallBlur: 0,
  wallDim: 0,
  night: false,
  ambientMode: 'auto',
  ambientSound: 'off',
  ambientVol: 0.35,
  pomoSoundSync: true,
  parallax: true,
  animMode: 'genie',
  iconStyle: 'default',
  hideLabels: false,
  solidGlass: false,
  barStyle: 'bar',
  barScale: 100,
  barCount: 8,
  widgetsShown: true,
  customCss: '',
};
