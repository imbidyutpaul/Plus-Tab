import { note } from './quiet-errors.js'; // first: keeps handled failures off chrome://extensions
import * as store from './store.js';
import {
  normalizeUrl, prettyName, scanPage, resolveIcon, resolveLocalIcon,
  iconFromImageUrl, iconFromFile, letterTile, SOURCE_LABEL, ICON_PIPELINE,
} from './icons.js';
import { fetchCurrent, searchCities, currentPosition, iconSvg, describe } from './weather.js';
import { buildSettings } from './settings-ui.js';
import { uiConfirm, uiAlert } from './ui-dialog.js';
import { createWidgetLayer, WIDGET_TYPES, isKnownWidget } from './widgets.js';
import { createSearch, customEngineOf, enginesFor } from './search.js';
import { isNightBetween, parseHM, dayKeyOf, parseQuickCapture } from './logic.js';
import { createCommandPalette } from './command-palette.js';
import { flip, exit, measure, play, reducedMotion, setAnimMode, genieIn, initGenieHover } from './motion.js';
import { createAmbient } from './ambient.js';
import { PRESETS, encodeShareCode, decodeShareCode, presetMatches, DEFAULT_STYLE_RESET } from './presets.js';
import { STARTER_SNIPPETS } from './personal-widgets.js';
import { openNotes, NOTES_ICON } from './notes.js';
import { setClock24 } from './timefmt.js';
import { loadGoogleAccounts } from './google-widget.js';
import { checkForUpdate, dismissUpdate, currentVersion, REPO } from './updates.js';
import { canUpdateInPlace, installUpdate, forgetFolder, folderName, JUST_UPDATED } from './updater.js';
import { pictureColors, clockFillFor, swatchBg, BASE_SWATCHES } from './palette.js';

// Built-in Notes app: a tile like any other, opening the notes overlay (newtab.html#notes).
const NOTES_URL = new URL('newtab.html#notes', location.href).href;
const notesApp = () => ({ id: 'notes_' + Math.random().toString(36).slice(2, 8), name: 'Notes', url: NOTES_URL, builtin: 'notes', icon: { kind: 'builtin', source: 'custom' } });
import {
  listWallpapers, getWallpaper, putWallpaper, deleteWallpaper, clearWallpapers, engineInstalled, downloadEngine, removeEngine, MODEL_SIZE_MB,
} from './wallstore.js';

const $ = (s, el = document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const ambientUI = createAmbient($('#ambientCanvas'));
let customStyleEl = null;
function applyCustomCss(css) {
  if (!customStyleEl) {
    customStyleEl = document.createElement('style');
    customStyleEl.id = 'btCustomCss';
    document.head.append(customStyleEl);
  }
  const safe = String(css || '')
    .slice(0, 12000)
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '');
  customStyleEl.textContent = safe;
}
function syncSoundBtn() {
  const btn = $('#soundBtn');
  if (!btn) return;
  const on = ambientUI.sound !== 'off';
  btn.setAttribute('aria-pressed', String(on));
  btn.title = on ? `Ambient sound: ${ambientUI.sound} (click to mute)` : 'Ambient sound (click to play rain)';
}
$('#soundBtn')?.addEventListener('click', () => {
  if (ambientUI.sound !== 'off') {
    ambientUI.setSound('off');
    state.settings.ambientSound = 'off';
  } else {
    const next = state.settings.ambientSound && state.settings.ambientSound !== 'off' ? state.settings.ambientSound : 'rain';
    ambientUI.setSound(next);
    state.settings.ambientSound = next;
  }
  save(); syncSoundBtn();
});
addEventListener('bettertab:sound', () => {
  if (typeof state !== 'undefined' && state?.settings) {
    state.settings.ambientSound = ambientUI.sound;
    state.settings.ambientVol = ambientUI.volume;
    save();
  }
  syncSoundBtn();
});
const ICON_TTL = 1000 * 60 * 60 * 24 * 30; // re-check cached icons monthly

const DEFAULT_SETTINGS = {
  brandfetchId: '',
  clock24: false,
  clockMini: false,    // small clock in the top bar instead of the big one
  night: false,
  barStyle: 'bar',     // 'bar' | 'drawer'
  barCount: 8,         // icons visible in the app bar
  barScale: 100,       // % size of the app bar and its icons
  showAdvanced: false,
  widgetsShown: true,      // top-right button shows / hides widgets
  searchOn: true,          // search bar above the bar / Keep watching
  searchEngine: 'google',  // last service used in the search bar
  watchOn: true,           // Keep watching row; off gives widgets more room
  watchInWork: false,      // Keep watching also in Work mode
  continueWatching: true, // Keep watching: Prime Video
  watchNetflix: true,      // Keep watching: Netflix
  watchHotstar: true,      // Keep watching: JioHotstar
  modesOn: true,           // false = one mode: no Chill/Work switcher
  splitModes: true,        // "Separate setups": each mode (Chill, Work, etc.) keeps its own preset & look
  updateCheck: true,       // once a day, ask GitHub whether a newer BetterTab is out
  weatherOn: false,        // off until you turn it on (it needs a location)
  weatherUnit: 'celsius',  // 'celsius' | 'fahrenheit'
  weatherLoc: null,        // null = not set yet, { auto: true } = my location, else a city { name, lat, lon }
  clockScale: 100,     // % of the default clock size
  clockWeight: 400,    // 200–700 (variable font)
  clockColor: 'default', // 'default' (white, or dark on a light wallpaper) | 'white' | 'dark' | 'w0'–'w4' | 'custom'
  clockCustom: '#ffb36b',  // the colour picker's choice
  wallBlur: 0,             // 0–20: how much the wallpaper is blurred
  wallDim: 0,              // 0–80: darkens the wallpaper
  clockFade: 32,           // 0–100: subtle iOS-style bottom fade out of the box
  clockLiquid: true,       // iOS 26 Liquid Glass translucent clock look
  clockSpacing: 0,         // -4 to 10 (letter-spacing tweaks)
  clockShadow: 25,         // 0–60 (drop shadow opacity %)
  clockFont: 'oswald',     // 'oswald' | 'inter' | 'serif' | 'mono' | 'display'
  clockSeconds: false,     // second hand on the big clock
  userName: '',            // "Good morning, Name" above the date
  accent: 'aqua',          // ACCENTS preset or 'custom'
  accentCustom: '#9313d8', // signature hex accent color
  customGreet: '',         // per-mode custom greeting line above date
  wallMoodAuto: false,     // auto-swap built-in wallpaper by time of day & weather
  modeSchedOn: false,      // auto-switch Work / Chill on a schedule
  workStart: '09:00',
  workEnd: '18:00',
  focusShieldOn: true,     // show Focus Shield overlay during active Pomodoro sessions
  focusSites: 'instagram.com, youtube.com/shorts, x.com, reddit.com, facebook.com',
  dailyReviewOn: false,    // opt-in gentle nightly review card (Alt+R or Ctrl+K anytime)
  dailyReviewTime: '22:30',
  solidGlass: false,       // turns off glass blur behind floating panels
  autoNight: false,        // night mode on a schedule
  nightStart: '21:00',
  nightEnd: '06:00',
  ambientMode: 'auto',     // 'off'|'auto'|'stars'|'rain'|'snow'|'bubbles'|'fireflies'|'aurora'|'dust'
  ambientSound: 'off',     // 'off'|'rain'|'brown'|'wind'|'drone'
  ambientVol: 0.35,        // 0..1
  pomoSoundSync: true,     // sync ambient audio softly to Pomodoro focus state
  parallax: true,          // subtle 3D depth parallax on wallpaper/clock/particles
  animMode: 'genie',       // 'genie'|'spring'|'minimal'
  iconStyle: 'default',    // 'default'|'glass'|'tinted'|'mono'
  hideLabels: false,       // hide app names on dock
  customCss: '',           // Tabliss-style live custom CSS
  customEngine: { name: '', url: '' }, // your own search engine, %s = words
};

const ACCENTS = [
  { id: 'aqua', name: 'Aqua', rgb: '159, 227, 232' },
  { id: 'violet', name: 'Violet', rgb: '183, 156, 255' },
  { id: 'amber', name: 'Amber', rgb: '255, 196, 107' },
  { id: 'rose', name: 'Rose', rgb: '255, 157, 181' },
  { id: 'mint', name: 'Mint', rgb: '143, 227, 176' },
  { id: 'sky', name: 'Sky', rgb: '140, 200, 255' },
];
const CLOCK_FONTS = {
  oswald: 'Oswald, "Bebas Neue", Impact, sans-serif',
  inter: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Code", "Cascadia Mono", Consolas, "Liberation Mono", monospace',
  display: '"SF Pro Display", "Segoe UI Variable Display", Inter, system-ui, sans-serif',
};
const BUILTIN_WALLS = ['dusk', 'glen', 'mist', 'builtin', 'dolomites', 'highlands', 'pass', 'canyon', 'lagoon', 'summit', 'dunes', 'forest', 'viaduct'];

// Services that can show a "Keep watching" card. To add one: a content-script
// adapter (js/watch-<id>.js) plus an entry here.
const WATCH_SERVICES = [
  { id: 'prime', name: 'Prime Video', setting: 'continueWatching', color: '#1399ff', match: /primevideo\.com|amazon\.[a-z.]+\/(gp\/video|prime)/i },
  { id: 'netflix', name: 'Netflix', setting: 'watchNetflix', color: '#e50914', match: /netflix\.com/i },
  { id: 'hotstar', name: 'JioHotstar', setting: 'watchHotstar', color: '#1f6fe5', match: /hotstar\.com/i },
];
const watchKey = (id) => 'watch:' + id;


// The clock belongs to the wallpaper on each mode. profile.wallClocks[wallpaperId] keeps
// position (`top`), the CLOCK_KEYS, and whether the date shows. Switching pictures
// restores that picture's clock instead of carrying the last one over.
const CLOCK_KEYS = ['clock24', 'clockMini', 'clockScale', 'clockWeight', 'clockColor', 'clockCustom', 'clockFade', 'clockLiquid', 'clockSpacing', 'clockShadow', 'clockFont', 'clockSeconds'];
const activeOf = (st) => st.profiles.find((p) => p.id === st.activeProfile);
const wallKey = (p) => p?.wallpaper || 'builtin';
function clockDefaults(id) {
  const b = BUILTINS[id];
  const d = {};
  for (const k of CLOCK_KEYS) d[k] = DEFAULT_SETTINGS[k];
  if (b?.clockFade != null) d.clockFade = b.clockFade;
  return d;
}
function stashClock(st = state) {
  const p = st?.profiles && activeOf(st);
  if (!p) return;
  const id = wallKey(p);
  const prev = p.wallClocks?.[id] || {};
  const next = { ...prev };
  for (const k of CLOCK_KEYS) next[k] = st.settings[k];
  if ('showDate' in st.settings) next.showDate = st.settings.showDate;
  else delete next.showDate;
  p.wallClocks = { ...p.wallClocks, [id]: next };
}
function loadClock(st = state) {
  const p = activeOf(st);
  if (!p) return;
  const id = wallKey(p);
  const saved = p.wallClocks?.[id];
  const d = clockDefaults(id);
  for (const k of CLOCK_KEYS) st.settings[k] = saved && k in saved ? saved[k] : d[k];
  if (saved && 'showDate' in saved) st.settings.showDate = saved.showDate;
  else delete st.settings.showDate;
}

// Settings that always stay the same in both modes, even with separate setups.
// Visual keys (accent, wallpaper, clock, ambient, iconStyle, night, blur, dim, customCss) stay PER MODE.
const SHARED_KEYS = ['searchEngine', 'searchApps', 'searchNewTab', 'searchRemember', 'searchAnywhere', 'searchHints', 'customEngine', 'modesOn', 'splitModes', 'showAdvanced', 'brandfetchId', 'weatherLoc', 'builtinClockTop', 'updateCheck', 'userName', 'solidGlass'];

/** A built-in wallpaper for `p` on `day`, never the one it already has. */
function shuffledBuiltin(p, day = dayKeyOf(new Date())) {
  const key = day + ':' + p.id;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const pool = BUILTIN_WALLS.filter((id) => id !== p.wallpaper);
  return pool[(h >>> 0) % pool.length];
}

/**
 * Bring stored state up to date and line it up with the active mode:
 *  - wallpapers live on each mode (profile.wallpaper)
 *  - with separate setups, state.settings is the active mode's settings and
 *    the other mode's are kept in state.modeSettings.
 */
function normalize(st) {
  st = migrate(st);
  st.settings = { ...DEFAULT_SETTINGS, ...st.settings };
  // Keep newer settings valid when an old save or hand-edited backup brings odd values.
  if (!ACCENTS.some((a) => a.id === st.settings.accent) && st.settings.accent !== 'custom' && st.settings.accent !== 'auto') st.settings.accent = 'aqua';
  if (!/^#[0-9a-fA-F]{6}$/.test(String(st.settings.accentCustom || ''))) st.settings.accentCustom = '#9313d8';
  st.settings.dailyReviewOn = false;
  if (!CLOCK_FONTS[st.settings.clockFont]) st.settings.clockFont = 'oswald';
  st.settings.wallDim = Math.min(80, Math.max(0, Math.round(Number(st.settings.wallDim) || 0)));
  st.settings.wallBlur = Math.min(20, Math.max(0, Math.round(Number(st.settings.wallBlur) || 0)));
  st.settings.clockScale = Math.min(150, Math.max(50, Math.round(Number(st.settings.clockScale) || 100)));
  st.settings.clockWeight = Math.min(700, Math.max(200, Math.round(Number(st.settings.clockWeight) || 400)));
  st.settings.clockFade = Math.min(100, Math.max(0, Math.round(Number(st.settings.clockFade) || 0)));
  st.settings.clockSpacing = Math.min(10, Math.max(-4, Number(st.settings.clockSpacing) || 0));
  st.settings.clockShadow = Math.min(60, Math.max(0, Math.round(Number(st.settings.clockShadow) || 25)));
  st.settings.ambientVol = Math.min(1, Math.max(0, Number.isFinite(Number(st.settings.ambientVol)) ? Number(st.settings.ambientVol) : 0.35));
  st.settings.userName = String(st.settings.userName || '').trim().slice(0, 24);
  if (parseHM(st.settings.nightStart) == null) st.settings.nightStart = '21:00';
  if (parseHM(st.settings.nightEnd) == null) st.settings.nightEnd = '06:00';
  const ce = st.settings.customEngine;
  st.settings.customEngine = { name: String(ce?.name || '').trim().slice(0, 24), url: String(ce?.url || '').trim().slice(0, 300) };
  if (st.settings.searchEngine === 'custom' && !customEngineOf(st.settings.customEngine)) st.settings.searchEngine = 'google';
  // "No location" used to mean "my location": keep that for anyone who already had weather on.
  if (!st.wxLocSet) {
    if (st.settings.weatherOn && !st.settings.weatherLoc) st.settings.weatherLoc = { auto: true };
    st.wxLocSet = true;
  }
  // Notes sits in every mode once by default; after that, removing it is respected.
  for (const p of st.profiles) {
    p.apps = p.apps || [];
    // A widget type this build doesn't know (a newer backup, or a hand-edited one) is ignored.
    // Known widgets stay, and boot does not throw.
    if (Array.isArray(p.widgets)) p.widgets = p.widgets.filter((w) => w && isKnownWidget(w.type));
    if (!st.notesAdded && !p.apps.some((a) => a.builtin === 'notes')) p.apps.push(notesApp());
    for (const a of p.apps) if (a.builtin === 'notes') a.url = NOTES_URL; // the extension's address can change
  }
  st.notesAdded = true;
  // The search bar and Keep watching show or hide per mode (from the old shared switches).
  for (const p of st.profiles) {
    if (p.showSearch === undefined) p.showSearch = st.settings.searchOn !== false;
    if (p.showWatch === undefined) p.showWatch = st.settings.watchOn !== false && (p.id !== 'work' || !!st.settings.watchInWork);
  }
  // Older versions had one wallpaper for everything.
  const legacyWall = st.settings.wallpaper;
  for (const p of st.profiles) if (!p.wallpaper) p.wallpaper = legacyWall || 'builtin';
  delete st.settings.wallpaper;
  // Daily shuffle: a mode with it on gets a fresh built-in wallpaper once a day.
  for (const p of st.profiles) {
    if (!p.wallShuffle) continue;
    const today = dayKeyOf(new Date());
    if (p.wallDay !== today) { p.wallpaper = shuffledBuiltin(p, today); p.wallDay = today; }
  }
  // Prairie became Chill's wallpaper: switch Chill over once if it still had the old default.
  if (!st.prairieDefault) {
    const chill = st.profiles.find((p) => p.id === 'chill');
    if (chill?.wallpaper === 'builtin') { chill.wallpaper = 'dusk'; if (chill.clock) delete chill.clock.top; }
    st.prairieDefault = true;
  }
  // Dusk replaced Prairie as Chill's built-in wallpaper.
  for (const p of st.profiles) if (p.wallpaper === 'prairie') p.wallpaper = 'dusk';
  if (!st.duskDefault) {
    const chill = st.profiles.find((p) => p.id === 'chill');
    if (chill?.wallpaper === 'dusk' && chill.clock?.clockFade == null) chill.clock = { ...chill.clock, clockFade: 30 };
    st.duskDefault = true;
  }
  // Which settings sections are open stays in this tab. A new tab starts with them closed.
  delete st.settings.openSections;
  st.modeSettings = st.modeSettings || {};
  for (const ms of Object.values(st.modeSettings)) delete ms.openSections;
  // Older saves kept one clock per mode. That clock stays with the wallpaper it was set on.
  for (const p of st.profiles) {
    if (p.wallClocks) continue;
    const snap = { ...(p.clock || {}) };
    // Without separate setups the shared settings are the active mode's clock, so the other mode keeps its own.
    const src = st.settings.splitModes
      ? (p.id === st.activeProfile ? st.settings : st.modeSettings[p.id])
      : (p.id === st.activeProfile ? st.settings : null);
    if (src) for (const k of CLOCK_KEYS) if (k in src) snap[k] = src[k];
    if (src && 'showDate' in src) snap.showDate = src.showDate;
    else if (!st.settings.splitModes && 'showDate' in st.settings) snap.showDate = st.settings.showDate;
    p.wallClocks = Object.keys(snap).length ? { [p.wallpaper || 'builtin']: snap } : {};
  }
  if (st.settings.splitModes && st.settingsMode && st.settingsMode !== st.activeProfile) {
    swapSettings(st, st.settingsMode, st.activeProfile);
  }
  if (st.settings.splitModes) st.settingsMode = st.activeProfile;
  loadClock(st);
  return st;
}

/** Park the current mode's settings and load the next mode's (keeping shared ones). */
function swapSettings(st, from, to) {
  st.modeSettings[from] = { ...st.settings };
  const next = st.modeSettings[to] ? { ...DEFAULT_SETTINGS, ...st.modeSettings[to] } : { ...st.settings };
  for (const k of SHARED_KEYS) next[k] = st.settings[k];
  st.settings = next;
  st.settingsMode = to;
}

/** Turning "Separate setups" on gives both modes a copy of the current settings. */
function setSplitModes(on) {
  state.settings.splitModes = on;
  if (on) {
    for (const p of state.profiles) state.modeSettings[p.id] = { ...state.settings };
    state.settingsMode = state.activeProfile;
  }
  save();
}

/** Re-apply everything that depends on settings (after a mode swap or sync). */
function applyAllSettings() {
  lastMinute = '';
  applyWidgetsShown();
  applyTypeStyle();
  applyNight();
  refreshWeather();
  syncAdvanced();
}

function applyTypeStyle() {
  const st = state.settings, root = document.documentElement.style;
  document.body.classList.toggle('no-date', st.showDate === false);
  root.setProperty('--clock-scale', st.clockScale / 100);
  root.setProperty('--clock-weight', st.clockWeight);
  root.setProperty('--wall-blur', st.wallBlur || 0);
  setClock24(st.clock24); // widgets, weather and Notes follow the clock's 12/24-hour choice
  root.setProperty('--bar-scale', st.barScale / 100);
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
    return m ? `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}` : '147, 19, 216';
  };
  const accentRgb = st.accent === 'auto'
    ? (wallPalette[0] ? hexToRgb(wallPalette[0]) : (ACCENTS[0].rgb))
    : st.accent === 'custom'
      ? hexToRgb(st.accentCustom || '#9313d8')
      : (ACCENTS.find((a) => a.id === st.accent) || ACCENTS[0]).rgb;
  root.setProperty('--accent-rgb', accentRgb);
  root.setProperty('--accent', `rgb(${accentRgb})`);
  document.body.classList.toggle('accent-dynamic', st.accent === 'auto');
  root.setProperty('--wall-dim', (st.wallDim || 0) / 100);
  root.setProperty('--clock-font', CLOCK_FONTS[st.clockFont] || CLOCK_FONTS.oswald);
  root.setProperty('--clock-spacing', `${((st.clockSpacing ?? 0) / 100).toFixed(3)}em`);
  root.setProperty('--clock-shadow', ((st.clockShadow ?? 25) / 100).toFixed(2));
  document.body.classList.toggle('clock-font-serif', st.clockFont === 'serif');
  document.body.classList.toggle('clock-font-mono', st.clockFont === 'mono');
  document.body.classList.toggle('clock-liquid', st.clockLiquid !== false);
  document.body.classList.toggle('solid-glass', !!st.solidGlass);
  document.body.classList.toggle('clock-mini', !!st.clockMini);
  document.body.classList.toggle('hide-labels', !!st.hideLabels);
  document.body.dataset.iconStyle = st.iconStyle || 'default';
  setAnimMode(st.animMode || 'genie');
  applyCustomCss(st.customCss || '');
  ambientUI.set(st.ambientMode || 'auto');
  ambientUI.setParallax(st.parallax !== false);
  ambientUI.setPomoSync(st.pomoSoundSync !== false);
  ambientUI.setVolume(st.ambientVol ?? 0.35);
  syncSoundBtn();
  applyClockColor();
  updateGreet();
  if (typeof updateArrows === 'function') requestAnimationFrame(updateArrows);
  if (typeof fitTopbar === 'function') requestAnimationFrame(fitTopbar);
}

/* ============================ state ============================ */

// Two fixed modes. Each keeps its own list of apps.
const MODES = [
  {
    id: 'chill', name: 'Chill',
    icon: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"/></svg>',
    defaults: [
      ['YouTube', 'https://www.youtube.com/'],
      ['Netflix', 'https://www.netflix.com/'],
      ['Prime Video', 'https://www.primevideo.com/'],
      ['Spotify', 'https://open.spotify.com/'],
    ],
  },
  {
    id: 'work', name: 'Work',
    icon: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18"/></g></svg>',
    defaults: [
      ['Gmail', 'https://mail.google.com/'],
      ['Calendar', 'https://calendar.google.com/'],
      ['GitHub', 'https://github.com/'],
      ['Notion', 'https://www.notion.so/'],
    ],
  },
];
const modeMeta = (id) => MODES.find((m) => m.id === id);
const MAX_MODES = 5;
const EXTRA_MODE_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

function freshState() {
  return {
    v: 2,
    settings: { ...DEFAULT_SETTINGS },
    activeProfile: 'chill',
    profiles: MODES.map((m) => ({
      id: m.id, name: m.name,
      apps: m.defaults.map(([name, url]) => ({ id: uid(), name, url, icon: null })),
      wallpaper: m.id === 'chill' ? 'dusk' : 'builtin',
      ...(m.id === 'chill' ? { clock: { clockFade: 30 } } : {}), // Dusk looks best with the clock fading into the hills
    })),
    prairieDefault: true, duskDefault: true, wxLocSet: true,
  };
}

// Older versions had "Person 1 / Person 2" profiles: turn them into Chill / Work,
// keeping every app (anything from extra profiles goes into Work).
function migrate(st) {
  if (st.v >= 2 && MODES.every((m) => st.profiles.some((p) => p.id === m.id))) return st;
  const old = st.profiles || [];
  const chillApps = old[0]?.apps || [];
  const workApps = old.slice(1).flatMap((p) => p.apps || []);
  const activeIdx = Math.max(0, old.findIndex((p) => p.id === st.activeProfile));
  return {
    ...st,
    v: 2,
    activeProfile: activeIdx === 0 ? 'chill' : 'work',
    profiles: [
      { id: 'chill', name: 'Chill', apps: chillApps },
      { id: 'work', name: 'Work', apps: workApps },
    ],
  };
}

let state;
const iconCache = new Map(); // appId -> data URL
const inflight = new Set();

const profile = () => state.profiles.find((p) => p.id === state.activeProfile) || state.profiles[0];
const findApp = (id) => profile().apps.find((a) => a.id === id);

let saveTimer = null;
function save() {
  stashClock();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try { await store.set({ state }); } catch (err) { note('Could not save your setup', err); }
  }, 60);
}

async function loadIcons(apps) {
  const keys = apps.filter((a) => a.icon?.kind === 'data' && !iconCache.has(a.id)).map((a) => 'icon:' + a.id);
  if (!keys.length) return;
  const got = await store.get(keys);
  for (const [k, v] of Object.entries(got)) {
    iconCache.set(k.slice(5), v);
    showIcon(k.slice(5), v);
  }
}
// Icons drawn before their image loaded (e.g. in an app folder) catch up here.
function showIcon(id, src) {
  document.querySelectorAll(`img[data-app-icon="${CSS.escape(id)}"]`).forEach((img) => { img.src = src; });
}

/* ============================ clock ============================ */

const dateEl = $('#dateText');
const clockEl = $('#clock');
const greetEl = $('#greet');
let lastMinute = '';
/** Per-mode custom greeting, or "Good morning, Name" above the date. */
function updateGreet() {
  if (!greetEl || !state) return;
  const custom = String(state.settings.customGreet || '').trim();
  if (custom) { greetEl.hidden = false; greetEl.textContent = custom; return; }
  const name = String(state.settings.userName || '').trim();
  greetEl.hidden = !name;
  if (!name) { greetEl.textContent = ''; return; }
  const h = new Date().getHours();
  const part = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 21 ? 'Good evening' : 'Good night';
  greetEl.textContent = `${part}, ${name}`;
}
function tick() {
  const now = new Date();
  setClock24(state.settings.clock24); // every time on the page follows the clock's 12/24-hour choice
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  if (!state.settings.clock24) h = h % 12 || 12;
  const hh = state.settings.clock24 ? String(h).padStart(2, '0') : String(h);
  const key = hh + ':' + m;
  const sec = state.settings.clockSeconds && !state.settings.clockMini ? ':' + String(now.getSeconds()).padStart(2, '0') : '';
  const text = `${hh}:${m}${sec}`;
  if (clockEl.textContent !== text) clockEl.textContent = text;
  if (key !== lastMinute) {
    lastMinute = key;
    dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    document.title = 'New Tab';
    updateGreet();
    if (typeof fitTopbar === 'function') requestAnimationFrame(fitTopbar);
  }
  // the scheduled night turns on and off by itself; only touch the page when it flips
  if (state.settings.autoNight && isNightBetween(now, state.settings.nightStart, state.settings.nightEnd) !== document.body.classList.contains('night')) applyNight();
  setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}

/* ============================ top bar ============================ */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dockStack = $('#dockStack');

function moveThumb(animate = true) {
  const nav = $('#profiles');
  const thumb = nav.querySelector('.pill-thumb');
  const active = nav.querySelector('button[aria-pressed="true"]');
  if (!thumb || !active) return;
  nav.classList.toggle('no-anim', !animate);
  const from = { x: thumb._x ?? active.offsetLeft, w: thumb._w ?? active.offsetWidth };
  const to = { x: active.offsetLeft, w: active.offsetWidth };
  thumb.style.width = to.w + 'px';
  thumb.style.transform = `translateX(${to.x}px)`;
  thumb._x = to.x; thumb._w = to.w;
  if (!animate) { requestAnimationFrame(() => nav.classList.remove('no-anim')); return; }
  if (reducedMotion() || (from.x === to.x && from.w === to.w)) return;
  // Jelly: the thumb stretches across to the new mode, then its trailing edge catches up with a little bounce.
  const left = Math.min(from.x, to.x), span = Math.max(from.x + from.w, to.x + to.w) - left;
  thumb.getAnimations().forEach((an) => an.cancel());
  thumb.animate([
    { transform: `translateX(${from.x}px)`, width: from.w + 'px' },
    { transform: `translateX(${to.x > from.x ? from.x : left}px)`, width: span + 'px', offset: 0.45 },
    { transform: `translateX(${to.x}px)`, width: to.w + 'px' },
  ], { duration: 520, easing: 'cubic-bezier(.3, 1.25, .5, 1)' });
  active.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 380, delay: 120, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}

const modesOn = () => state.settings.modesOn !== false;
// Per-mode switches: the search bar and Keep watching can be hidden in one mode and shown in another.
const searchShown = () => profile().showSearch !== false;
const watchShown = () => profile().showWatch !== false;

function renderProfiles() {
  const nav = $('#profiles');
  nav.hidden = !modesOn();
  nav.innerHTML = '<span class="pill-thumb" aria-hidden="true"></span>';
  for (const p of state.profiles) {
    const b = document.createElement('button');
    b.innerHTML = (modeMeta(p.id)?.icon || EXTRA_MODE_ICON) + '<span></span>';
    b.querySelector('span').textContent = p.name;
    b.title = `${p.name} mode`;
    b.dataset.mode = p.id;
    b.setAttribute('aria-pressed', String(p.id === state.activeProfile));
    b.addEventListener('click', () => {
      // Small window: the switch is one round button; tapping it opens the full switch first.
      if (document.body.classList.contains('tb-compact') && !nav.classList.contains('open')) {
        nav.classList.add('open');
        moveThumb(false);
        return;
      }
      nav.classList.remove('open');
      switchMode(p.id);
      requestAnimationFrame(() => moveThumb(false));
    });
    nav.append(b);
  }
  moveThumb(false);
  document.fonts?.ready.then(() => { moveThumb(false); fitTopbar(); }); // widths settle once Inter loads
  fitTopbar();
}

// The top bar keeps its height at any size, giving things up as the window narrows:
// 1. the mode switch shrinks to one round button (tap to open it),
// 2. the small clock drops the date,
// 3. the zen button goes, then the night button, then 4. the widgets button, and the small clock moves to the right end.
// The small clock stays centred until then.
const TB_CLASSES = ['tb-compact', 'tb-no-date', 'tb-no-zen', 'tb-no-night', 'tb-no-widgets', 'tb-clock-right'];
function fitTopbar() {
  const body = document.body, nav = $('#profiles'), time = $('.time');
  if (!state || !time) return;
  nav.classList.remove('open');
  body.classList.remove(...TB_CLASSES);
  const W = innerWidth, pad = 26, room = 16, btn = 44, btnGap = 10;
  const mini = body.classList.contains('clock-mini');
  const navOn = !nav.hidden;
  const fullNav = navOn ? nav.offsetWidth : 0;
  body.classList.add('tb-compact');
  const smallNav = navOn ? nav.offsetWidth : 0;
  body.classList.remove('tb-compact');
  // the small clock's width with and without the date
  const span = (els) => {
    const rs = els.filter((e) => e && e.offsetParent !== null).map((e) => e.getBoundingClientRect());
    return rs.length ? Math.max(...rs.map((x) => x.right)) - Math.min(...rs.map((x) => x.left)) : 0;
  };
  const withDate = mini ? span([...time.children]) : 0;
  const timeOnly = mini ? span([clockEl]) : 0;
  const levels = mini
    ? [[], ['tb-compact'], ['tb-compact', 'tb-no-date'], ['tb-compact', 'tb-no-date', 'tb-no-zen'],
      ['tb-compact', 'tb-no-date', 'tb-no-zen', 'tb-no-night'],
      ['tb-compact', 'tb-no-date', 'tb-no-zen', 'tb-no-night', 'tb-no-widgets', 'tb-clock-right']]
    : [[], ['tb-compact'], ['tb-compact', 'tb-no-zen'], ['tb-compact', 'tb-no-zen', 'tb-no-night'],
      ['tb-compact', 'tb-no-zen', 'tb-no-night', 'tb-no-widgets']];
  const fits = (lv) => {
    const left = lv.includes('tb-compact') ? smallNav : fullNav;
    const nBtn = ['tb-no-zen', 'tb-no-night', 'tb-no-widgets'].filter((c) => !lv.includes(c)).length;
    const right = nBtn ? nBtn * btn + (nBtn - 1) * btnGap : 0;
    if (!mini) return pad + left + room + right + pad <= W;
    const cw = lv.includes('tb-no-date') ? timeOnly : withDate;
    if (lv.includes('tb-clock-right')) return true;
    return W / 2 - cw / 2 >= pad + left + room && W / 2 + cw / 2 <= W - pad - right - room;
  };
  const pick = levels.find(fits) || levels[levels.length - 1];
  body.classList.add(...pick);
  moveThumb(false);
}
addEventListener('resize', () => fitTopbar());
document.addEventListener('pointerdown', (e) => {
  const nav = $('#profiles');
  if (nav.classList.contains('open') && !nav.contains(e.target)) nav.classList.remove('open');
});

let switching = false;
let switchTurn = 0;
let booted = false;   // no entrance animations on first paint

/** Animate the bar from its old width to its new natural width (FLIP). */
function glideDockWidth(fromW) {
  dock.style.width = '';
  const toW = dock.getBoundingClientRect().width;
  if (Math.abs(toW - fromW) < 1) return;
  dock.style.width = fromW + 'px';
  dock.getBoundingClientRect();     // commit the starting width
  dock.classList.add('gliding');
  dock.style.width = toW + 'px';
  clearTimeout(glideDockWidth.t);
  glideDockWidth.t = setTimeout(() => {
    dock.classList.remove('gliding');
    dock.style.width = '';
    updateArrows();
  }, 520);
}
async function switchMode(id) {
  if (id === state.activeProfile || switching) return;
  switching = true;
  setDrawer(false);
  const prev = state.activeProfile;
  stashClock();
  state.activeProfile = id;
  if (state.settings.splitModes) swapSettings(state, prev, id);
  loadClock();
  document.body.dataset.mode = id;
  for (const b of $('#profiles').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.mode === id));
  moveThumb(true);
  save();
  // Order: everything fades out, the new wallpaper starts blending in, then the apps
  // and widgets come back, and the clock (in the new mode's style) follows.
  const turn = ++switchTurn;
  document.body.classList.add('clock-out');
  const fromW = dock.getBoundingClientRect().width;
  dockStack.classList.add('mode-out');
  widgetLayer.classList.add('mode-out');
  await wait(220);
  lastMinute = '';
  applyTypeStyle();
  if (state.settings.splitModes) applyAllSettings();
  applySearchOn();
  let shown;
  const wallShown = new Promise((r) => { shown = r; });
  applyWallpaper(shown).catch(() => {}).finally(shown);
  await wallShown;
  widgets.reset();
  requestAnimationFrame(() => widgetLayer.classList.remove('mode-out'));
  await renderDock();
  await renderContinue();
  track.scrollLeft = 0;
  glideDockWidth(fromW);
  if (sdlg.open) settingsUI.refresh();
  syncAdvanced();
  requestAnimationFrame(() => dockStack.classList.remove('mode-out'));
  switching = false;
  await wait(250); // partway into the wallpaper blend
  if (turn === switchTurn) document.body.classList.remove('clock-out');
}

function applyWidgetsShown() {
  const on = state.settings.widgetsShown !== false;
  $('#widgetLayer').classList.toggle('hidden-widgets', !on);
  const b = $('#widgetsBtn');
  b.setAttribute('aria-pressed', String(on));
  b.title = on ? 'Hide widgets' : 'Show widgets';
  b.setAttribute('aria-label', b.title);
}
function toggleWidgets() {
  state.settings.widgetsShown = state.settings.widgetsShown === false;
  applyWidgetsShown();
  save();
}
$('#widgetsBtn').addEventListener('click', toggleWidgets);

/** Whether night mode should be dimming the page right now: the moon button, or the auto schedule. */
function nightNow() {
  const s = state.settings;
  return s.autoNight ? isNightBetween(new Date(), s.nightStart, s.nightEnd) : !!s.night;
}
function applyNight() {
  const on = nightNow();
  document.body.classList.toggle('night', on);
  const b = $('#nightBtn');
  b.setAttribute('aria-pressed', String(on));
  b.title = state.settings.autoNight
    ? `Night mode on a schedule (${state.settings.nightStart}–${state.settings.nightEnd})`
    : 'Night mode';
}
function toggleNight() {
  // A click always overrides the schedule, so the moon button still does something while auto night is on.
  const on = nightNow();
  state.settings.autoNight = false;
  state.settings.night = !on;
  applyNight();
  save();
  if (sdlg.open) settingsUI.refresh();
}
$('#nightBtn').addEventListener('click', toggleNight);

/* ---------- Zen mode: just the wallpaper and the clock ---------- */
let zenOn = false, zenTipT = null;
function setZen(on) {
  zenOn = !!on;
  document.body.classList.toggle('zen', zenOn);
  $('#zenBtn').setAttribute('aria-pressed', String(zenOn));
  const tip = $('#zenTip');
  if (tip) {
    clearTimeout(zenTipT);
    tip.classList.toggle('in', zenOn);
    if (zenOn) zenTipT = setTimeout(() => tip.classList.remove('in'), 2600);
  }
  if (zenOn) {
    if (sdlg.open) closeSettings();
    closeMenu();
    setDrawer(false);
  }
}
$('#zenBtn').addEventListener('click', () => setZen(!zenOn));

/* ============================ dock ============================ */

const track = $('#track');
const dock = $('#dock');
const tip = $('#tip');

function iconSrc(app) {
  if (app.builtin === 'notes') return NOTES_ICON;
  if (!app.icon) return iconCache.get(app.id) || letterTile(app.name);
  if (app.icon.kind === 'remote') return app.icon.url;
  return iconCache.get(app.id) || letterTile(app.name);
}

function tileFor(app) {
  const a = document.createElement('a');
  a.className = 'tile';
  a.href = app.url;
  if (state.settings.appsNewTab && !app.builtin) { a.target = '_blank'; a.rel = 'noopener'; }
  a.dataset.id = app.id;
  a.setAttribute('role', 'listitem');
  a.setAttribute('aria-label', app.name);
  a.draggable = true;
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  if (app.icon?.kind === 'remote') img.referrerPolicy = 'strict-origin-when-cross-origin';
  img.src = iconSrc(app);
  img.addEventListener('error', () => {
    // Brandfetch hotlink failed (blocked / removed) → fall back to the site's own icon.
    if (app.icon?.kind === 'remote') {
      app.icon = null;
      app.bfMissAt = Date.now();
      img.src = letterTile(app.name);
      queueIcon(app, { skipBrandfetch: true });
    }
  }, { once: false });
  a.append(img);
  if (!app.icon || inflight.has(app.id)) a.classList.add('loading');
  return a;
}

const drawerEl = $('#drawer');
const drawerGrid = $('#drawerGrid');

function drawerButton() {
  const b = document.createElement('button');
  b.className = 'tile util drawer-btn';
  b.id = 'drawerBtn';
  b.setAttribute('aria-label', 'All apps');
  b.setAttribute('aria-expanded', String(dock.classList.contains('open')));
  b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M6 15l6-6 6 6"/></svg>';
  b.addEventListener('click', () => setDrawer(!dock.classList.contains('open')));
  return b;
}

function setDrawer(open, { focus = false } = {}) {
  if (open && state.settings.barStyle !== 'drawer') open = false;
  dock.classList.toggle('open', open);
  drawerEl.inert = !open;
  $('#drawerBtn')?.setAttribute('aria-expanded', String(open));
  hideTip();
  if (open && focus) setTimeout(() => drawerGrid.querySelector('.tile')?.focus(), 60);
}

function renderDrawer(apps) {
  drawerGrid.innerHTML = '';
  $('#drawerTitle').textContent = `${profile().name} apps`;
  $('#drawerCount').textContent = `${apps.length} app${apps.length === 1 ? '' : 's'}`;
  for (const app of apps) {
    const item = document.createElement('div');
    item.className = 'drawer-item';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = app.name;
    item.append(tileFor(app), name);
    drawerGrid.append(item);
  }
}

function needsIcon(app) {
  if (!app.icon) return true;
  const src = app.icon.source;
  if (src === 'custom') return false;
  const stale = app.icon.kind === 'data' && Date.now() - (app.icon.at || 0) > ICON_TTL;
  const oldPipeline = (app.icon.pv || 1) < ICON_PIPELINE;
  // Try Brandfetch once for icons found before a client ID was set.
  // (App Store and site app icons still win, so those don't need it).
  const upgrade = state.settings.brandfetchId && !['brandfetch', 'appstore', 'touch', 'maskable'].includes(src) && !app.bfTriedAt;
  return stale || oldPipeline || upgrade;
}

// Ids of apps kept in a folder widget in this mode: they're shown there, not on the bar.
// App folders hold shortcuts: every app stays on the bar.
const barApps = () => profile().apps;

async function renderDock() {
  const apps = barApps();
  const { barStyle, barCount } = state.settings;
  const drawerMode = barStyle === 'drawer';
  await loadIcons(profile().apps);

  const animate = booted && !switching;
  const fromW = dock.getBoundingClientRect().width;
  const tiles = () => [...track.children, searchEl, continueEl];
  const tileKey = (el) => el.dataset.id || el.id || el.className;
  const before = animate ? measure(tiles(), tileKey) : null;

  dock.classList.toggle('style-drawer', drawerMode);
  dock.style.setProperty('--count', barCount);
  track.innerHTML = '';
  if (!apps.length) {
    const e = document.createElement('div');
    e.className = 'empty';
    e.innerHTML = 'No apps yet. Press <b>+</b> to add some';
    track.append(e);
  }
  for (const app of drawerMode ? apps.slice(0, barCount) : apps) track.append(tileFor(app));
  if (drawerMode) {
    if (apps.length) track.append(drawerButton());
    renderDrawer(apps);
  } else {
    drawerGrid.innerHTML = '';
    setDrawer(false);
  }
  if (!apps.length) setDrawer(false);
  updateArrows();
  if (animate) {
    glideDockWidth(fromW);
    play(before, tiles(), { key: tileKey });
  }
  for (const app of apps) if (needsIcon(app)) queueIcon(app);
}

function refreshTile(app) {
  dock.querySelectorAll(`.tile[data-id="${app.id}"]`).forEach((old) => old.replaceWith(tileFor(app)));
}

/* ---------- icon queue (3 at a time) ---------- */

const queue = [];
let running = 0;
function queueIcon(app, opts = {}) {
  if (inflight.has(app.id)) return;
  inflight.add(app.id);
  dock.querySelectorAll(`.tile[data-id="${app.id}"]`).forEach((t) => t.classList.add('loading'));
  queue.push([app, opts]);
  pump();
}
function pump() {
  while (running < 3 && queue.length) {
    const [app, opts] = queue.shift();
    running++;
    fetchIconFor(app, opts).finally(() => { running--; inflight.delete(app.id); refreshTile(app); pump(); });
  }
}
async function fetchIconFor(app, { skipBrandfetch = false } = {}) {
  const bf = state.settings.brandfetchId;
  const recentMiss = app.bfMissAt && Date.now() - app.bfMissAt < ICON_TTL;
  if (bf) app.bfTriedAt = Date.now();
  try {
    const res = await resolveIcon(app.url, { brandfetchId: bf, skipBrandfetch: skipBrandfetch || recentMiss, name: app.name });
    await applyIcon(app, res);
  } catch (err) {
    note('icon lookup failed for', app.url, err); // it keeps its current icon
  }
}

async function applyIcon(app, res) {
  if (res.kind === 'remote') {
    app.icon = { kind: 'remote', url: res.url, source: res.source, at: Date.now(), pv: ICON_PIPELINE };
    iconCache.delete(app.id);
    await store.remove('icon:' + app.id);
  } else {
    app.icon = { kind: 'data', source: res.source, at: Date.now(), pv: ICON_PIPELINE };
    iconCache.set(app.id, res.dataUrl);
    showIcon(app.id, res.dataUrl);
    await store.set({ ['icon:' + app.id]: res.dataUrl });
  }
  if (res.source === 'brandfetch') delete app.bfMissAt;
  save();
}

/* ---------- carousel scrolling ---------- */

function updateArrows() {
  const max = track.scrollWidth - track.clientWidth;
  dock.classList.toggle('overflow-l', track.scrollLeft > 4);
  dock.classList.toggle('overflow-r', track.scrollLeft < max - 4);
}
track.addEventListener('scroll', updateArrows, { passive: true });
window.addEventListener('resize', () => { updateArrows(); hideTip(); });
const page = () => Math.max(track.clientWidth * 0.8, 120);
$('#arrowL').addEventListener('click', () => track.scrollBy({ left: -page() }));
$('#arrowR').addEventListener('click', () => track.scrollBy({ left: page() }));
track.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && track.scrollWidth > track.clientWidth) {
    e.preventDefault();
    track.scrollBy({ left: e.deltaY, behavior: 'auto' });
  }
}, { passive: false });

/* ---------- name tooltip ---------- */

function showTip(tile) {
  const app = findApp(tile.dataset.id);
  const label = app ? app.name : tile.getAttribute('aria-label');
  if (!label) return;
  tip.textContent = label;
  const r = tile.getBoundingClientRect();
  const wrap = tip.parentElement.getBoundingClientRect();
  const bar = dock.getBoundingClientRect();
  tip.style.left = (r.left + r.width / 2 - wrap.left) + 'px';
  tip.style.bottom = (wrap.bottom - bar.top + 12) + 'px';
  tip.classList.add('show');
}
const hideTip = () => tip.classList.remove('show');
const barTile = (el) => { const t = el.closest?.('.tile'); return t && !t.closest('.drawer') && !dock.classList.contains('open') ? t : null; };
dock.addEventListener('pointerover', (e) => { const t = barTile(e.target); if (t) showTip(t); else if (e.target.closest('.drawer')) hideTip(); });
dock.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !dock.contains(e.relatedTarget.closest?.('.tile'))) hideTip(); });
dock.addEventListener('focusin', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  if (barTile(t)) showTip(t); else hideTip();
  t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
dock.addEventListener('focusout', hideTip);

document.addEventListener('pointerdown', (e) => {
  if (!dock.classList.contains('open')) return;
  if (dock.contains(e.target) || $('#menu').contains(e.target) || document.querySelector('dialog[open]')) return;
  setDrawer(false);
});

/* ---------- keyboard: TV-style left/right ---------- */

function allTiles() { return [...dock.querySelectorAll('.tile')].filter((t) => !t.closest('[inert]')); }
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || !$('#menu').hidden || !$('#engineOverlay').hidden) return;
  if (e.target.matches('input, textarea')) return;
  if (document.body.classList.contains('zen')) return; // hidden bar: no focus moves
  const open = dock.classList.contains('open');
  if (e.key === 'Escape' && open) { setDrawer(false); $('#drawerBtn')?.focus(); return; }
  if (e.key === 'ArrowUp' && state.settings.barStyle === 'drawer' && !open && dock.contains(document.activeElement)) {
    e.preventDefault(); setDrawer(true, { focus: true }); return;
  }
  const tiles = allTiles();
  const i = tiles.indexOf(document.activeElement);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = i < 0 ? (step > 0 ? 0 : tiles.length - 1) : Math.min(tiles.length - 1, Math.max(0, i + step));
    tiles[next]?.focus();
  } else if (e.key === 'Delete' && i >= 0 && tiles[i].dataset.id) {
    openEditor(findApp(tiles[i].dataset.id));
  }
});

/* ---------- drag to reorder ---------- */

let dragId = null;
const clearDropMarks = () => dock.querySelectorAll('.drop-before,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
dock.addEventListener('dragstart', (e) => {
  const t = e.target.closest('.tile[data-id]');
  if (!t) return;
  dragId = t.dataset.id;
  t.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/uri-list', t.href);
  e.dataTransfer.setData('application/x-app-id', dragId); // lets an app folder widget take it
  hideTip();
});
dock.addEventListener('dragover', (e) => {
  if (!dragId) return;
  const t = e.target.closest('.tile[data-id]');
  e.preventDefault();
  clearDropMarks();
  if (t && t.dataset.id !== dragId) {
    const r = t.getBoundingClientRect();
    t.classList.add(e.clientX < r.left + r.width / 2 ? 'drop-before' : 'drop-after');
  }
  // auto-scroll the bar near its edges
  if (track.contains(e.target)) {
    const tr = track.getBoundingClientRect();
    if (e.clientX < tr.left + 40) track.scrollLeft -= 12;
    else if (e.clientX > tr.right - 40) track.scrollLeft += 12;
  }
});
dock.addEventListener('drop', (e) => {
  if (!dragId) return;
  e.preventDefault();
  const t = dock.querySelector('.drop-before,.drop-after');
  if (t) {
    const apps = profile().apps;
    const from = apps.findIndex((a) => a.id === dragId);
    const [moved] = apps.splice(from, 1);
    let to = apps.findIndex((a) => a.id === t.dataset.id);
    if (t.classList.contains('drop-after')) to++;
    apps.splice(to, 0, moved);
    save();
    renderDock();
  }
});
dock.addEventListener('dragend', () => {
  dragId = null;
  dock.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging'));
  clearDropMarks();
});

/* ============================ context menu ============================ */

const menu = $('#menu');
let menuApp = null;
dock.addEventListener('contextmenu', (e) => {
  const t = e.target.closest('.tile[data-id]');
  if (!t) return;
  e.preventDefault();
  menuApp = findApp(t.dataset.id);
  const apps = barApps();
  const idx = apps.indexOf(menuApp);
  menu.querySelector('[data-act="left"]').disabled = idx === 0;
  menu.querySelector('[data-act="right"]').disabled = idx === apps.length - 1;
  const other = state.profiles.find((p) => p.id !== state.activeProfile);
  menu.querySelector('[data-act="swap-mode"]').textContent = `Move to ${other.name}`;
  menu.hidden = false;
  const { innerWidth: W, innerHeight: H } = window;
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.min(e.clientX, W - mw - 8) + 'px';
  menu.style.top = Math.max(8, Math.min(e.clientY - mh, H - mh - 8)) + 'px';
  menu.querySelector('button:not(:disabled)').focus();
  hideTip();
});
const closeMenu = () => { menu.hidden = true; };
document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) closeMenu(); });
window.addEventListener('blur', closeMenu);
menu.addEventListener('click', async (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (!act || !menuApp) return;
  closeMenu();
  const apps = profile().apps;
  const i = apps.indexOf(menuApp);
  switch (act) {
    case 'open-new': window.open(menuApp.url, '_blank', 'noopener'); break;
    case 'edit': openEditor(menuApp); break;
    case 'refetch':
      if (menuApp.icon?.source === 'custom') menuApp.icon = null;
      delete menuApp.bfMissAt;
      queueIcon(menuApp);
      break;
    case 'left': case 'right': {
      // Swap with the neighbour on the bar (skipping apps tucked in folders).
      const shown = barApps();
      const k = shown.indexOf(menuApp) + (act === 'left' ? -1 : 1);
      const j = apps.indexOf(shown[k]);
      if (j < 0) break;
      [apps[i], apps[j]] = [apps[j], apps[i]];
      save(); await renderDock();
      dock.querySelector(`.tile[data-id="${menuApp.id}"]`)?.focus();
      break;
    }
    case 'swap-mode': {
      const other = state.profiles.find((p) => p.id !== state.activeProfile);
      apps.splice(i, 1);
      other.apps.push(menuApp);
      save(); renderDock();
      break;
    }
    case 'remove': removeApp(menuApp); break;
  }
});

async function removeApp(app) {
  const p = profile();
  p.apps = p.apps.filter((a) => a !== app);
  iconCache.delete(app.id);
  await store.remove('icon:' + app.id);
  save();
  renderDock();
}

/* ============================ add / edit dialog ============================ */

const dlg = $('#appDialog');
const f = {
  title: $('#appTitle'), url: $('#appUrl'), name: $('#appName'),
  prevIcon: $('#previewIcon'), prevName: $('#previewName'), prevSrc: $('#previewSrc'),
  err: $('#appError'), save: $('#appSave'), remove: $('#appRemove'),
  iconUrl: $('#iconUrl'), iconFile: $('#iconFile'), opts: $('.icon-opts'),
};
let draft = null;   // { app (existing or null), url, name, nameTouched, icon:{kind,url|dataUrl,source} }
let lookupSeq = 0;

function setPreview() {
  const img = draft.icon
    ? (draft.icon.kind === 'remote' ? draft.icon.url : draft.icon.dataUrl)
    : null;
  const spin = f.prevIcon.querySelector('.spinner');
  f.prevIcon.querySelectorAll('img').forEach((x) => x.remove());
  if (img) {
    const el = document.createElement('img');
    el.referrerPolicy = 'strict-origin-when-cross-origin';
    el.src = img;
    el.alt = '';
    f.prevIcon.prepend(el);
  }
  spin.hidden = !draft.busy;
  f.prevName.textContent = draft.name || (draft.url ? prettyName(draft.url) : 'New app');
  f.prevSrc.textContent = draft.busy ? 'Finding the best icon…'
    : draft.icon ? `Icon: ${SOURCE_LABEL[draft.icon.source] || draft.icon.source}`
      : 'Paste a link to find its icon';
  f.save.disabled = !!draft.busy || !f.url.value.trim();
}

function showError(msg) {
  f.err.textContent = msg || '';
  f.err.hidden = !msg;
}

function openEditor(app = null) {
  draft = {
    app,
    url: app?.url || '',
    name: app?.name || '',
    nameTouched: !!app,
    icon: app ? (app.icon?.kind === 'remote' ? { ...app.icon } : app.icon ? { ...app.icon, dataUrl: iconCache.get(app.id) } : null) : null,
    busy: false,
  };
  f.title.textContent = app ? 'Edit app' : 'Add an app';
  f.save.textContent = app ? 'Save' : 'Add';
  f.remove.hidden = !app;
  f.url.value = draft.url;
  f.name.value = draft.name;
  f.iconUrl.value = '';
  f.opts.open = false;
  showError('');
  setPreview();
  dlg.showModal();
  (app ? f.name : f.url).focus();
}

async function lookup() {
  let url;
  try { url = normalizeUrl(f.url.value); } catch (e) { if (f.url.value.trim()) showError(e.message); return; }
  showError('');
  if (url === draft.url && draft.icon) return;
  draft.url = url;
  const seq = ++lookupSeq;
  draft.busy = true;
  draft.icon = null;
  if (!draft.nameTouched) { draft.name = prettyName(url); f.name.value = draft.name; }
  setPreview();
  const page = await scanPage(url);
  if (seq !== lookupSeq) return;
  if (!draft.nameTouched && page.name) { draft.name = page.name; f.name.value = page.name; }
  const res = await resolveIcon(url, { brandfetchId: state.settings.brandfetchId, page, name: draft.name });
  if (seq !== lookupSeq) return;
  draft.icon = res;
  draft.busy = false;
  setPreview();
}

let urlTimer;
f.url.addEventListener('input', () => {
  f.save.disabled = !!draft.busy || !f.url.value.trim();
  clearTimeout(urlTimer);
  urlTimer = setTimeout(lookup, 650);
});
f.url.addEventListener('blur', () => { clearTimeout(urlTimer); lookup(); });
f.url.addEventListener('paste', () => { clearTimeout(urlTimer); setTimeout(lookup, 0); });
f.name.addEventListener('input', () => { draft.nameTouched = true; draft.name = f.name.value.trim(); setPreview(); });

async function withBusy(fn) {
  draft.busy = true; setPreview(); showError('');
  const seq = ++lookupSeq;
  try {
    const res = await fn();
    if (seq === lookupSeq) draft.icon = res;
  } catch (e) {
    showError(e.message || 'That image could not be loaded');
  } finally {
    if (seq === lookupSeq) { draft.busy = false; setPreview(); }
  }
}
$('#iconUrlBtn').addEventListener('click', () => withBusy(() => iconFromImageUrl(f.iconUrl.value)));
f.iconUrl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#iconUrlBtn').click(); } });
f.iconFile.addEventListener('change', () => { const file = f.iconFile.files[0]; f.iconFile.value = ''; withBusy(() => iconFromFile(file)); });
$('#iconAutoBtn').addEventListener('click', () => {
  let url;
  try { url = normalizeUrl(f.url.value); } catch (e) { showError(e.message); return; }
  draft.url = url;
  withBusy(() => resolveIcon(url, { brandfetchId: state.settings.brandfetchId, name: draft.name }));
});

$('#appCancel').addEventListener('click', () => { lookupSeq++; dlg.close(); });
f.remove.addEventListener('click', () => { if (draft.app) removeApp(draft.app); dlg.close(); });

$('#appForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let url;
  try { url = normalizeUrl(f.url.value); } catch (err) { showError(err.message); return; }
  if (draft.busy) return;
  const name = (f.name.value.trim() || draft.name || prettyName(url)).slice(0, 28);
  const app = draft.app || { id: uid() };
  app.name = name;
  app.url = url;
  if (draft.icon && (draft.icon.kind === 'remote' || draft.icon.dataUrl)) {
    await applyIcon(app, draft.icon);
  } else {
    app.icon = null; // found in the background after saving
  }
  if (!draft.app) profile().apps.push(app);
  save();
  dlg.close();
  await renderDock();
  const tile = track.querySelector(`[data-id="${app.id}"]`);
  tile?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
});
/* ============================ + menu (apps / widgets) ============================ */

// Popular picks. Chill leans to watching and social, Work to tools.
const POPULAR = {
  chill: [
    ['YouTube', 'https://www.youtube.com/'], ['Netflix', 'https://www.netflix.com/'], ['Prime Video', 'https://www.primevideo.com/'],
    ['Spotify', 'https://open.spotify.com/'], ['Instagram', 'https://www.instagram.com/'], ['WhatsApp', 'https://web.whatsapp.com/'],
    ['YouTube Music', 'https://music.youtube.com/'], ['X', 'https://x.com/'], ['Reddit', 'https://www.reddit.com/'],
    ['Twitch', 'https://www.twitch.tv/'], ['Disney+', 'https://www.disneyplus.com/'], ['JioHotstar', 'https://www.hotstar.com/'],
    ['Crunchyroll', 'https://www.crunchyroll.com/'], ['Apple TV', 'https://tv.apple.com/'], ['Pinterest', 'https://www.pinterest.com/'],
    ['SoundCloud', 'https://soundcloud.com/'], ['Letterboxd', 'https://letterboxd.com/'], ['Medium', 'https://medium.com/'],
    ['Substack', 'https://substack.com/'], ['Telegram', 'https://web.telegram.org/'],
  ],
  work: [
    ['Gmail', 'https://mail.google.com/'], ['Calendar', 'https://calendar.google.com/'], ['Drive', 'https://drive.google.com/'],
    ['Docs', 'https://docs.google.com/'], ['Sheets', 'https://sheets.google.com/'], ['Notion', 'https://www.notion.so/'],
    ['Slack', 'https://app.slack.com/'], ['GitHub', 'https://github.com/'], ['Figma', 'https://www.figma.com/'],
    ['Claude', 'https://claude.ai/'], ['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/'],
    ['Perplexity', 'https://www.perplexity.ai/'], ['NotebookLM', 'https://notebooklm.google.com/'], ['DeepSeek', 'https://chat.deepseek.com/'],
    ['Hugging Face', 'https://huggingface.co/'], ['Kaggle', 'https://www.kaggle.com/'], ['Google Colab', 'https://colab.research.google.com/'],
    ['arXiv', 'https://arxiv.org/'], ['LeetCode', 'https://leetcode.com/'], ['Coursera', 'https://www.coursera.org/'],
    ['Excalidraw', 'https://excalidraw.com/'], ['Vercel', 'https://vercel.com/'], ['Supabase', 'https://supabase.com/'],
    ['Postman', 'https://web.postman.co/'], ['MDN', 'https://developer.mozilla.org/'], ['Replit', 'https://replit.com/'],
    ['GitLab', 'https://gitlab.com/'], ['Linear', 'https://linear.app/'], ['Jira', 'https://www.atlassian.com/software/jira'],
    ['Canva', 'https://www.canva.com/'], ['YT Studio', 'https://studio.youtube.com/'], ['LinkedIn', 'https://www.linkedin.com/'],
    ['Trello', 'https://trello.com/'], ['Google Meet', 'https://meet.google.com/'], ['Zoom', 'https://app.zoom.us/'],
    ['Outlook', 'https://outlook.office.com/'], ['Discord', 'https://discord.com/app'], ['Stack Overflow', 'https://stackoverflow.com/'],
    ['Google Keep', 'https://keep.google.com/'], ['Todoist', 'https://app.todoist.com/'], ['CodePen', 'https://codepen.io/'],
    ['Groq', 'https://console.groq.com/'], ['Airtable', 'https://airtable.com/'], ['ClickUp', 'https://app.clickup.com/'],
  ],
};
const addSheet = $('#addSheet');
let popSet = 'chill';
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

function openAddSheet(tab = 'apps') {
  setDrawer(false);
  closeSettings();
  popSet = state.activeProfile === 'work' ? 'work' : 'chill';
  showAddTab(tab);
  renderPopular();
  renderWidgetCards();
  addSheet.showModal();
}
function showAddTab(tab) {
  addSheet.querySelectorAll('#addTabs button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tab === tab)));
  addSheet.querySelectorAll('.as-pane').forEach((p) => {
    const was = p.hidden;
    p.hidden = p.dataset.pane !== tab;
    if (was && !p.hidden && !reducedMotion()) p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}
addSheet.querySelectorAll('#addTabs button').forEach((b) => b.addEventListener('click', () => showAddTab(b.dataset.tab)));
$('#addClose').addEventListener('click', () => addSheet.close());
addSheet.addEventListener('click', (e) => { if (e.target === addSheet) addSheet.close(); }); // click on the backdrop
addSheet.addEventListener('close', () => { quick.seq++; resetQuick(); });

/* ---------- popular-pick icons: found like bar icons, cached briefly ---------- */
// Kept for two weeks then dropped; an icon moves to the app itself once it's added.
const POP_KEY = 'popicons';
const POP_TTL = 1000 * 60 * 60 * 24 * 14;
let popIcons = null;
let popSaveTimer;
const popQueue = [];
let popRunning = 0;
async function loadPopIcons() {
  if (popIcons) return popIcons;
  const all = (await store.get(POP_KEY))[POP_KEY] || {};
  popIcons = {};
  for (const [host, v] of Object.entries(all)) if (Date.now() - v.at < POP_TTL) popIcons[host] = v;
  if (Object.keys(popIcons).length !== Object.keys(all).length) savePopIcons();
  return popIcons;
}
function savePopIcons() {
  clearTimeout(popSaveTimer);
  popSaveTimer = setTimeout(() => store.set({ [POP_KEY]: popIcons }), 400);
}
const popSrc = (icon) => (icon.kind === 'remote' ? icon.url : icon.dataUrl);
// A saved pick is reusable once it has a plain icon (nothing drawn behind it).
const popFresh = (v) => v && Date.now() - v.at < POP_TTL && (v.icon?.kind === 'remote' || !!v.bare);
const popPending = new Set();
function queuePopIcon(name, url, host) {
  if (popPending.has(host)) return;
  popPending.add(host);
  popQueue.push([name, url, host]);
  pumpPop();
}
function pumpPop() {
  while (popRunning < 3 && popQueue.length) {
    const [name, url, host] = popQueue.shift();
    if (popFresh(popIcons[host])) { popPending.delete(host); continue; }
    popRunning++;
    resolveIcon(url, { brandfetchId: state.settings.brandfetchId, name, withBare: true })
      .then((res) => {
        if (res.source === 'letter') return;
        const { bare, ...icon } = res;
        popIcons[host] = { at: Date.now(), icon, bare: bare || '' };
        savePopIcons();
        const img = $('#popGrid').querySelector(`[data-host="${host}"] img`);
        if (img) { img.src = bare || popSrc(icon); img.parentElement.classList.add('full'); }
      })
      .catch(() => {})
      .finally(() => { popRunning--; popPending.delete(host); pumpPop(); });
  }
}

/* ---------- add a link, right in the sheet ---------- */
const quick = { seq: 0, url: '', icon: null, custom: false, busy: false, nameTouched: false };
const qUrl = $('#asUrl'), qName = $('#asName'), qBtn = $('#asAddBtn'), qIcon = $('#asAddIcon'), qNote = $('#asAddNote');
const ICON_SVG = qIcon.innerHTML;
function drawQuick(note) {
  qIcon.innerHTML = quick.busy && !quick.custom ? '<span class="spinner"></span>' : quick.icon ? '' : ICON_SVG;
  if (quick.icon && !(quick.busy && !quick.custom)) {
    const img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    img.src = popSrc(quick.icon);
    qIcon.append(img);
  }
  qIcon.classList.toggle('full', !!quick.icon);
  qBtn.disabled = quick.busy || !qUrl.value.trim();
  const text = note || (quick.busy && !quick.custom ? 'Finding an icon…' : '');
  qNote.textContent = text;
  qNote.classList.toggle('error', !!note);
}
function resetQuick() {
  Object.assign(quick, { url: '', icon: null, custom: false, busy: false, nameTouched: false });
  qUrl.value = qName.value = '';
  $('#asIconUrl').value = '';
  closeIconMenu();
  drawQuick();
}
async function withQuick(fn) {
  const seq = ++quick.seq;
  quick.busy = true;
  drawQuick();
  let err = '';
  try {
    const icon = await fn();
    if (seq === quick.seq) { quick.icon = icon; quick.custom = true; }
  } catch (e) {
    err = e.message || 'That image could not be loaded';
  } finally {
    if (seq === quick.seq) { quick.busy = false; drawQuick(err); }
  }
}
async function quickLookup() {
  let url;
  try { url = normalizeUrl(qUrl.value); } catch (e) { if (qUrl.value.trim()) drawQuick(e.message); return; }
  if (url === quick.url && (quick.icon || quick.busy)) return;
  const seq = ++quick.seq;
  quick.url = url;
  quick.busy = !quick.custom;
  if (!quick.custom) quick.icon = null;
  if (!quick.nameTouched) qName.value = prettyName(url);
  drawQuick();
  const page = await scanPage(url);
  if (seq !== quick.seq) return;
  if (!quick.nameTouched && page.name) qName.value = page.name.slice(0, 28);
  const icon = quick.custom ? null : await resolveIcon(url, { brandfetchId: state.settings.brandfetchId, page, name: qName.value });
  if (seq !== quick.seq) return;
  if (!quick.custom && icon) quick.icon = icon;
  quick.busy = false;
  drawQuick();
}
let quickTimer;
qUrl.addEventListener('input', () => {
  qBtn.disabled = quick.busy || !qUrl.value.trim();
  clearTimeout(quickTimer);
  quickTimer = setTimeout(quickLookup, 650);
});
qUrl.addEventListener('paste', () => { clearTimeout(quickTimer); setTimeout(quickLookup, 0); });
qUrl.addEventListener('blur', () => { clearTimeout(quickTimer); quickLookup(); });
qName.addEventListener('input', () => { quick.nameTouched = true; });
const iconMenu = $('#asIconMenu');
function closeIconMenu() {
  iconMenu.hidden = true;
  $('#asIconUrlRow').hidden = true;
  qIcon.setAttribute('aria-expanded', 'false');
}
function openIconMenu() {
  iconMenu.hidden = false;
  qIcon.setAttribute('aria-expanded', 'true');
  // The sheet clips anything past its edge, and the button sits at the bottom, so the menu opens upward.
  const d = addSheet.getBoundingClientRect();
  const b = qIcon.getBoundingClientRect();
  const mw = iconMenu.offsetWidth, mh = iconMenu.offsetHeight;
  iconMenu.style.left = Math.max(8, Math.min(b.left - d.left, d.width - mw - 8)) + 'px';
  const above = b.top - d.top - 6 - mh;
  iconMenu.style.top = (above >= 8 ? above : b.bottom - d.top + 6) + 'px';
}
qIcon.addEventListener('click', () => (iconMenu.hidden ? openIconMenu() : closeIconMenu()));
document.addEventListener('pointerdown', (e) => {
  if (!iconMenu.hidden && !iconMenu.contains(e.target) && !qIcon.contains(e.target)) closeIconMenu();
});
addSheet.addEventListener('cancel', (e) => { if (!iconMenu.hidden) { e.preventDefault(); closeIconMenu(); } });
$('#asIconFileBtn').addEventListener('click', () => { closeIconMenu(); $('#asIconFile').click(); });
$('#asIconFile').addEventListener('change', () => {
  const file = $('#asIconFile').files[0];
  $('#asIconFile').value = '';
  if (file) withQuick(() => iconFromFile(file));
});
$('#asIconLink').addEventListener('click', () => {
  $('#asIconUrlRow').hidden = false;
  openIconMenu();
  $('#asIconUrl').focus();
});
$('#asIconUrlBtn').addEventListener('click', () => {
  closeIconMenu();
  withQuick(() => iconFromImageUrl($('#asIconUrl').value));
});
$('#asIconUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#asIconUrlBtn').click(); } });
$('#asAdd').addEventListener('submit', async (e) => {
  e.preventDefault();
  let url;
  try { url = normalizeUrl(qUrl.value); } catch (err) { drawQuick(err.message); return; }
  if (quick.busy) return;
  const app = { id: uid(), name: (qName.value.trim() || prettyName(url)).slice(0, 28), url, icon: null };
  if (quick.icon && (quick.custom || quick.url === url)) await applyIcon(app, quick.icon);
  profile().apps.push(app);
  save();
  resetQuick();
  drawQuick(`${app.name} added`);
  qNote.classList.remove('error');
  renderPopular();
  await renderDock();
});

async function renderPopular({ fan = false } = {}) {
  const sets = $('#popSets');
  sets.innerHTML = '';
  for (const [id, label] of [['chill', 'Chill picks'], ['work', 'Work picks']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-checked', String(popSet === id));
    b.addEventListener('click', () => { if (popSet === id) return; popSet = id; renderPopular({ fan: true }); });
    sets.append(b);
  }
  $('#popTitle').textContent = modesOn() ? `Popular apps · adding to ${profile().name}` : 'Popular apps';
  const have = new Map(profile().apps.map((a) => [hostOf(a.url), a]));
  const cache = await loadPopIcons();
  const grid = $('#popGrid');
  grid.innerHTML = '';
  grid.append(notesPopItem());
  for (const [name, url] of POPULAR[popSet]) {
    const host = hostOf(url);
    const mine = have.get(host);
    const saved = cache[host];
    const hit = saved?.bare ? { kind: 'data', dataUrl: saved.bare }
      : mine?.icon ? { kind: 'remote', url: iconSrc(mine) } : saved?.icon;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.host = host;
    b.className = 'pop-item' + (have.has(host) ? ' added' : '');
    b.title = have.has(host) ? `Remove ${name} from your bar` : `Add ${name}`;
    b.setAttribute('aria-pressed', String(have.has(host)));
    b.innerHTML = `<span class="pop-icon${hit ? ' full' : ''}"><img alt=""></span><span class="pop-name"></span><span class="pop-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
    b.querySelector('.pop-name').textContent = name;
    const img = b.querySelector('img');
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    img.src = hit ? popSrc(hit) : `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
    img.onerror = () => { img.onerror = null; img.parentElement.classList.add('full'); img.src = letterTile(name); };
    if (!popFresh(saved)) queuePopIcon(name, url, host);
    b.addEventListener('click', async () => {
      if (b.classList.contains('added')) {
        // Ticked: untick to take it off the bar.
        const p = profile();
        p.apps = p.apps.filter((a) => hostOf(a.url) !== host);
        popAnim(b, false);
        b.classList.remove('added');
        b.title = `Add ${name}`;
        b.setAttribute('aria-pressed', 'false');
        save();
        await renderDock();
        return;
      }
      const app = { id: uid(), name, url, icon: null };
      const cached = popIcons[host]?.icon;
      if (cached) await applyIcon(app, cached);
      profile().apps.push(app);
      popAnim(b, true);
      b.classList.add('added');
      b.title = `Remove ${name} from your bar`;
      b.setAttribute('aria-pressed', 'true');
      save();
      await renderDock();          // without a cached icon it's looked up in the background
    });
    grid.append(b);
  }
  // Switching between Chill and Work picks: the new ones fan in.
  if (fan && !reducedMotion()) [...grid.children].forEach((el, i) => el.animate(
    [{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }],
    { duration: 380, delay: Math.min(i, 18) * 18, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}

// Adding pops the icon up; removing gives it a little squash.
function popAnim(b, added) {
  if (reducedMotion()) return;
  const icon = b.querySelector('.pop-icon');
  icon.animate(added
    ? [{ transform: 'scale(1)' }, { transform: 'scale(.82)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }]
    : [{ transform: 'scale(1)' }, { transform: 'scale(.86)' }, { transform: 'scale(1)' }],
  { duration: added ? 420 : 300, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}

// "Notes" in the add sheet: ticked when it's on the bar; tap to add it back or take it off.
function notesPopItem() {
  const b = document.createElement('button');
  b.type = 'button';
  const sync = () => {
    const on = profile().apps.some((a) => a.builtin === 'notes');
    b.className = 'pop-item builtin' + (on ? ' added' : '');
    b.title = on ? 'Remove Notes from your bar' : 'Add Notes';
    b.setAttribute('aria-pressed', String(on));
  };
  b.innerHTML = `<span class="pop-icon full"><img alt="" src="${NOTES_ICON}"></span><span class="pop-name">Notes</span><span class="pop-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
  b.addEventListener('click', async () => {
    const apps = profile().apps;
    const i = apps.findIndex((a) => a.builtin === 'notes');
    if (i >= 0) apps.splice(i, 1); else apps.push(notesApp());
    popAnim(b, i < 0);
    sync();
    save();
    await renderDock();
  });
  sync();
  return b;
}

function renderWidgetCards() {
  const box = $('#widgetCards');
  box.innerHTML = '';
  for (const [type, t] of Object.entries(WIDGET_TYPES)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'widget-card';
    card.innerHTML = '<span class="wc-name"></span><span class="wc-desc"></span>';
    card.querySelector('.wc-name').textContent = t.name;
    card.querySelector('.wc-desc').textContent = t.description;
    card.addEventListener('click', async () => {
      if (!reducedMotion()) await card.animate([{ transform: 'scale(1)' }, { transform: 'scale(.95)' }, { transform: 'scale(1.02)' }], { duration: 220, easing: 'cubic-bezier(.3,1.4,.5,1)' }).finished.catch(() => {});
      addSheet.close();
      if (state.settings.widgetsShown === false) { state.settings.widgetsShown = true; applyWidgetsShown(); }
      widgets.add(type);
    });
    box.append(card);
  }
}

$('#addBtn').addEventListener('click', () => openAddSheet());

/* ============================ settings ============================ */

const sdlg = $('#settingsDialog');
const ICON = {
  widgets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/></svg>',
  wallpaper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18l6-8 4 5 2.5-3L21 18z"/><circle cx="16.5" cy="7" r="1.6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></svg>',
  bar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="14" width="18" height="6" rx="2.5"/><rect x="5" y="4" width="5" height="5" rx="1.5"/><rect x="14" y="4" width="5" height="5" rx="1.5"/></svg>',
  watch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M10 9l4 2-4 2z" fill="currentColor"/><path d="M8 20h8" stroke-linecap="round"/></svg>',
  weather: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.5" cy="8" r="3"/><path d="M8.5 2.5v1M3 8h1M4.6 4.1l.7.7"/><path d="M8 19h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 19z"/></svg>',
  modes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="16" cy="12" r="3" fill="currentColor"/></svg>',
  about: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/></svg>',
  data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/></svg>',
  appearance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2.2-.9 2.2-2 0-.9-.6-1.4-.6-2.2 0-1 .8-1.8 1.9-1.8h1.9c1.4 0 2.6-1.2 2.6-2.7C20 7.6 16.4 3.5 12 3.5z"/><circle cx="7.8" cy="11" r=".9" fill="currentColor"/><circle cx="10.2" cy="7.4" r=".9" fill="currentColor"/><circle cx="14.4" cy="7.4" r=".9" fill="currentColor"/></svg>',
};
const pct = (v) => `${v}%`;
const typeSlider = (key, label, min, max, step, format) => ({
  type: 'slider', key, label, min, max, step, format, onChange: () => applyTypeStyle(),
});
/** "9:30" → "09:30"; null when it isn't a time. */
const cleanHM = (v) => {
  const m = parseHM(String(v || '').trim());
  return m == null ? null : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** After editing the custom search engine: keep the chosen engine valid and refresh the bar. */
function afterEngineEdit() {
  if (state.settings.searchEngine === 'custom' && !customEngineOf(state.settings.customEngine)) {
    state.settings.searchEngine = 'google';
    save();
  }
  searchUI.refresh();
}

// ---- Layout Presets + Share Codes + Default Style Reset ----
const allPresets = () => [
  ...PRESETS,
  ...(Array.isArray(state?.customPresets) ? state.customPresets.map((p) => ({ ...p, custom: true })) : []),
];

function ensureModeIsolation() {
  if (state.settings.splitModes) return;
  state.modeSettings = state.modeSettings || {};
  state.settings.splitModes = true;
  for (const prof of state.profiles) {
    state.modeSettings[prof.id] = { ...state.settings };
  }
  state.settingsMode = state.activeProfile;
}

function applyPresetObj(preset, { keepWidgets = true } = {}) {
  if (!preset) return false;
  // Guarantee presets ALWAYS apply only to the active mode (e.g. Chill=Calm, Work=Deep Work).
  ensureModeIsolation();
  const p = profile();
  stashClock();
  if (preset.wallpaper) p.wallpaper = preset.wallpaper;
  if (preset.settings) Object.assign(state.settings, preset.settings);
  if (Array.isArray(preset.widgets) && (!keepWidgets || preset.replaceWidgets)) {
    const existing = new Map();
    for (const old of p.widgets || []) if (!existing.has(old.type)) existing.set(old.type, old);
    p.widgets = preset.widgets.map((spec, i) => {
      const def = WIDGET_TYPES[spec.type];
      if (!def) return null;
      const keep = existing.get(spec.type);
      return {
        id: keep?.id || uid(),
        type: spec.type,
        size: spec.size || def.size || '2x2',
        ...(spec.bg ? { bg: spec.bg } : keep?.bg ? { bg: keep.bg } : {}),
        order: i,
        data: keep?.data ?? (def.create ? def.create() : {}),
      };
    }).filter(Boolean);
  }
  stashClock();
  state.modeSettings[p.id] = { ...state.settings };
  state.settingsMode = p.id;
  save();
  applyAllSettings();
  applyWallpaper(null, { rise: true });
  widgets.reset();
  renderDock();
  if (sdlg.open) settingsUI.refresh();
  return true;
}

function applyPresetById(id, opts = {}) {
  const preset = allPresets().find((p) => p.id === id || p.name.toLowerCase() === String(id).toLowerCase());
  return preset ? applyPresetObj(preset, opts) : false;
}

function applyShareCode(code, { keepWidgets = true } = {}) {
  const data = decodeShareCode(code, isKnownWidget);
  return applyPresetObj(data, { keepWidgets });
}

async function resetToDefaultStyle() {
  ensureModeIsolation();
  const p = profile();
  stashClock();
  p.wallpaper = 'dusk';
  Object.assign(state.settings, DEFAULT_STYLE_RESET);
  if (p.wallClocks) {
    for (const id of Object.keys(p.wallClocks)) delete p.wallClocks[id].top;
  }
  stashClock();
  state.modeSettings[p.id] = { ...state.settings };
  state.settingsMode = p.id;
  save();
  applyAllSettings();
  applyWallpaper(null, { rise: true });
  applyClockTop();
  widgets.reset();
  renderDock();
  if (sdlg.open) settingsUI.refresh();
}
$('#resetStyleTop')?.addEventListener('click', () => { resetToDefaultStyle(); });

// ---- The settings, by section. Add new settings here. ----
const SETTINGS = [
  {
    id: 'presets',
    title: 'Presets & Share',
    icon: ICON.widgets,
    summary: () => {
      const hit = allPresets().find((pr) => presetMatches(pr, profile(), state.settings));
      return `${profile().name}: ${hit ? `${hit.emoji || '✨'} ${hit.name}` : 'Custom'} · 10 presets & PT1 share`;
    },
    items: [
      {
        type: 'custom',
        render: (el) => {
          el.innerHTML = `<div class="preset-studio">
            <div class="preset-bar">
              <span class="ps-mode-pill" id="psModePill"></span>
              <label class="ps-keep"><input type="checkbox" id="psKeepWidgets" checked><span>Keep my current widgets</span></label>
              <button type="button" class="btn sm ghost ps-reset-btn" id="btResetDefault">↻ Reset to default</button>
            </div>
            <div class="preset-grid" id="btPresetGrid"></div>
            <form class="ps-save-row" id="btSavePresetForm" autocomplete="off">
              <input type="text" class="s-input" id="btPresetName" maxlength="24" placeholder="Save current look as preset…">
              <button type="submit" class="btn sm primary">Save</button>
            </form>
            <div class="ps-share-box">
              <div class="ps-share-head">
                <b>Share Code Studio</b>
                <div class="ps-share-actions">
                  <button type="button" class="btn sm ghost" id="btCopyShare">Copy code</button>
                  <button type="button" class="btn sm ghost" id="btExportPreset">Export .json</button>
                  <label class="btn sm ghost file-btn">Import .json<input type="file" id="btImportPreset" accept=".json,application/json" hidden></label>
                </div>
              </div>
              <div class="share-row">
                <input type="text" class="s-input" id="btShareIn" placeholder="Paste PT1:… or BT1:… share code">
                <button type="button" class="btn sm ghost" id="btPreviewShare">Preview</button>
                <button type="button" class="btn sm primary" id="btApplyShare">Apply</button>
              </div>
              <div class="ps-preview" id="btSharePreview" hidden></div>
              <div class="s-hint" id="btShareMsg"></div>
            </div>
          </div>`;

          const grid = el.querySelector('#btPresetGrid');
          const msg = el.querySelector('#btShareMsg');
          const preview = el.querySelector('#btSharePreview');
          const shareIn = el.querySelector('#btShareIn');
          const keepChk = el.querySelector('#psKeepWidgets');
          const ACCENT_HEX = { aqua: '#9fe3e8', violet: '#b79cff', amber: '#ffc46b', rose: '#ff9db5', mint: '#8fe3b0', sky: '#8cc8ff' };
          const say = (t) => { msg.textContent = t; };

          const drawPresets = () => {
            const pill = el.querySelector('#psModePill');
            if (pill) pill.textContent = `Applies only to ${profile().name} mode`;
            grid.innerHTML = '';
            for (const pr of allPresets()) {
              const active = presetMatches(pr, profile(), state.settings);
              const card = document.createElement('div');
              card.className = 'preset-card' + (active ? ' active' : '');
              const accent = ACCENT_HEX[pr.settings?.accent] || '#9fe3e8';
              const wCount = Array.isArray(pr.widgets) ? pr.widgets.length : 0;
              const tags = [pr.wallpaper || 'dusk', pr.settings?.clockFont || 'oswald', pr.settings?.ambientSound && pr.settings.ambientSound !== 'off' ? `🔊 ${pr.settings.ambientSound}` : '', `${wCount}w`].filter(Boolean).join(' · ');
              card.innerHTML = `
                <div class="pr-bar" style="background:linear-gradient(90deg, ${accent}, rgba(255,255,255,.18))"></div>
                <div class="pr-top"><span class="pr-emo">${pr.emoji || '✨'}</span><b></b>${active ? '<span class="pr-badge">Active</span>' : ''}</div>
                <small class="pr-desc"></small>
                <div class="pr-tags"></div>`;
              card.querySelector('b').textContent = pr.name;
              card.querySelector('.pr-desc').textContent = pr.description || 'Custom saved preset';
              card.querySelector('.pr-tags').textContent = tags;
              card.addEventListener('click', (e) => {
                if (e.target.closest('.pr-del')) return;
                applyPresetObj(pr, { keepWidgets: keepChk.checked });
                say(`Applied “${pr.name}”${keepChk.checked ? ' (kept your widgets)' : ' (replaced widgets)'}.`);
                drawPresets();
              });
              if (pr.custom) {
                const del = document.createElement('button');
                del.type = 'button'; del.className = 'pr-del'; del.title = 'Delete custom preset'; del.textContent = '×';
                del.addEventListener('click', (e) => {
                  e.stopPropagation();
                  state.customPresets = (state.customPresets || []).filter((x) => x.id !== pr.id);
                  save(); drawPresets();
                  say(`Deleted “${pr.name}”.`);
                });
                card.querySelector('.pr-top').append(del);
              }
              grid.append(card);
            }
          };

          const showPreview = (raw) => {
            try {
              const d = decodeShareCode(raw, isKnownWidget);
              const wNames = d.widgets.map((w) => WIDGET_TYPES[w.type]?.name || w.type);
              preview.hidden = false;
              preview.innerHTML = `<div><b>Ready to apply:</b> ${d.wallpaper} wallpaper · ${d.settings.accent || 'aqua'} accent · ${d.settings.clockFont || 'oswald'} clock · ${d.settings.ambientMode || 'auto'} ambient</div>
                <small>${wNames.length ? `Widgets (${wNames.length}): ${wNames.join(', ')}` : 'Minimal (no widgets)'}</small>`;
              say('Looks valid! Click Apply to load it.');
            } catch (err) {
              preview.hidden = true;
              say(err.message);
            }
          };

          el.querySelector('#btResetDefault').addEventListener('click', () => {
            resetToDefaultStyle();
            preview.hidden = true;
            say('Reset to clean Plus Tab default style. Your apps & data are untouched.');
            drawPresets();
          });

          el.querySelector('#btSavePresetForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const inp = el.querySelector('#btPresetName');
            const name = inp.value.trim().slice(0, 24);
            if (!name) return;
            state.customPresets = state.customPresets || [];
            const code = decodeShareCode(encodeShareCode(profile(), state.settings), isKnownWidget);
            state.customPresets.unshift({
              id: 'cp_' + uid(),
              name,
              emoji: '✨',
              description: `Saved ${new Date().toLocaleDateString()}`,
              wallpaper: code.wallpaper,
              settings: code.settings,
              widgets: code.widgets,
            });
            if (state.customPresets.length > 12) state.customPresets.length = 12;
            save(); inp.value = ''; drawPresets();
            say(`Saved custom preset “${name}”.`);
          });

          el.querySelector('#btCopyShare').addEventListener('click', async () => {
            const code = encodeShareCode(profile(), state.settings);
            shareIn.value = code;
            try { await navigator.clipboard.writeText(code); say('Copied PT1 share code to clipboard!'); }
            catch { shareIn.select(); say('Share code ready in the box — press Ctrl+C.'); }
          });

          el.querySelector('#btExportPreset').addEventListener('click', () => {
            const code = encodeShareCode(profile(), state.settings);
            const blob = new Blob([JSON.stringify({ plusTabPreset: 1, name: `${profile().name} Preset`, code }, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'plus-tab-preset.json'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            say('Exported plus-tab-preset.json');
          });

          el.querySelector('#btImportPreset').addEventListener('change', async (e) => {
            const file = e.target.files?.[0]; e.target.value = '';
            if (!file) return;
            try {
              const parsed = JSON.parse(await file.text());
              const code = typeof parsed?.code === 'string' ? parsed.code : '';
              shareIn.value = code;
              showPreview(code);
            } catch {
              say('That file is not a valid Plus Tab preset.');
            }
          });

          el.querySelector('#btPreviewShare').addEventListener('click', () => showPreview(shareIn.value));
          el.querySelector('#btApplyShare').addEventListener('click', () => {
            try {
              applyShareCode(shareIn.value, { keepWidgets: keepChk.checked });
              preview.hidden = true;
              say(`Applied shared layout${keepChk.checked ? ' (kept your widgets)' : ''}!`);
              shareIn.value = '';
              drawPresets();
            } catch (err) {
              say(err.message);
            }
          });

          el._drawPresets = drawPresets;
          drawPresets();
        },
        refresh: (el) => { el._drawPresets?.(); },
      },
    ],
  },
  {
    id: 'wallpaper',
    title: 'Wallpaper',
    icon: ICON.wallpaper,
    summary: () => `${modesOn() ? profile().name + ': ' : ''}${currentWallRec?.name || BUILTINS[profile().wallpaper]?.name || 'Mountains'}${state.settings.wallBlur ? ' · blurred' : ''}`,
    items: [
      {
        type: 'custom',
        render: (el) => { el.innerHTML = '<div class="s-hint wall-for" id="wallFor"></div><div class="wall-grid" id="wallGrid"></div>'; },
        refresh: () => { $('#wallFor').textContent = modesOn() ? `Wallpaper for ${profile().name} mode` : 'Wallpaper'; renderWallGrid(); },
      },
      {
        type: 'custom',
        render: (el) => {
          // A drop-down: the name and its state; the description and buttons open below it.
          el.innerHTML = `<details class="engine-dd">
            <summary><span class="s-title">3D Wallpaper Engine</span><span class="engine-state" id="engineState"></span>
              <svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6"/></svg></summary>
            <div class="engine-body">
              <p class="engine-desc" id="engineSub"></p>
              <div class="engine-progress" id="engineProg" hidden><span></span></div>
              <div class="engine-btns" id="engineActions"></div>
            </div></details>`;
        },
        refresh: () => renderEngineRow(),
      },
      { type: 'slider', key: 'wallDim', label: 'Dim wallpaper', min: 0, max: 80, step: 5, format: (v) => (+v ? v + '%' : 'Off'), onChange: () => applyTypeStyle() },
      {
        type: 'toggle', label: 'Shuffle built-in daily', hint: 'A different built-in wallpaper each day, for this mode',
        get: () => !!profile().wallShuffle,
        set: (v) => {
          const p = profile();
          p.wallShuffle = v;
          if (!v) { delete p.wallDay; save(); return; }
          p.wallDay = dayKeyOf(new Date());
          const next = shuffledBuiltin(p, p.wallDay);
          if (next !== (p.wallpaper || 'builtin')) { stashClock(); p.wallpaper = next; }
          save();
          applyWallpaper(null, { rise: true });
          renderWallGrid();
        },
      },
      { type: 'slider', key: 'wallBlur', label: 'Wallpaper blur', advanced: true, min: 0, max: 20, step: 1, format: (v) => (+v ? String(v) : 'Off'), onChange: () => applyTypeStyle() },
    ],
  },
  {
    id: 'clock',
    title: 'Clock',
    icon: ICON.clock,
    summary: () => (state.settings.clockMini ? 'Small, in the top bar' : `At ${currentClockTop()}% · ${state.settings.clockScale}% size`) + ` · ${state.settings.clock24 ? '24' : '12'}-hour`,
    items: [
      // Everyday: Position, Size, 24-hour time. Advanced adds Weight, Fade, Colour and the rest.
      {
        type: 'slider', label: 'Position', hint: 'Saved with this wallpaper, along with the rest of the clock', min: 2, max: 40, step: 0.5, format: pct,
        get: currentClockTop, set: setClockTop, off: () => !!state.settings.clockMini,
      },
      { ...typeSlider('clockScale', 'Size', 50, 150, 1, pct), off: () => !!state.settings.clockMini },
      {
        type: 'segment', label: 'Typeface', off: () => !!state.settings.clockMini,
        options: [
          { value: 'oswald', label: 'Oswald' },
          { value: 'inter', label: 'Clean' },
          { value: 'serif', label: 'Serif' },
          { value: 'mono', label: 'Mono' },
          { value: 'display', label: 'Display' },
        ],
        get: () => state.settings.clockFont || 'oswald', set: (v) => { state.settings.clockFont = v; save(); },
        onChange: () => applyTypeStyle(),
      },
      {
        type: 'slider', label: 'Bottom fade', hint: 'Soft iOS-style fade at the bottom of the clock digits', min: 0, max: 100, step: 2, format: (v) => (+v ? v + '%' : 'Off'),
        get: () => state.settings.clockFade ?? 32, set: (v) => { state.settings.clockFade = +v; applyClockColor(); save(); },
        off: () => !!state.settings.clockMini,
      },
      {
        type: 'toggle', key: 'clockLiquid', label: 'Liquid Glass clock', hint: 'iOS 26 translucent specular glass numerals',
        off: () => !!state.settings.clockMini, onChange: () => applyTypeStyle(),
      },
      { ...typeSlider('clockWeight', 'Weight', 200, 700, 1), advanced: true, off: () => !!state.settings.clockMini },
      { ...typeSlider('clockSpacing', 'Letter spacing', -4, 10, 0.5, (v) => `${v}%`), advanced: true, off: () => !!state.settings.clockMini },
      { ...typeSlider('clockShadow', 'Depth shadow', 0, 60, 5, (v) => (+v ? v + '%' : 'Off')), advanced: true, off: () => !!state.settings.clockMini },
      { type: 'custom', advanced: true, render: renderClockColors, refresh: (el) => { if (!el.contains(document.activeElement)) renderClockColors(el); } },
      {
        type: 'toggle', key: 'clock24', label: '24-hour time',
        hint: () => (state.settings.clock24 ? 'Like 15:45, here and in widgets and weather' : 'Off: 12-hour, like 3:45 pm, everywhere'),
        onChange: (v) => { setClock24(v); lastMinute = ''; widgets.reset(); },
      },
      {
        type: 'toggle', key: 'clockSeconds', label: 'Show seconds', advanced: true, hint: 'A live second count on the big clock',
        off: () => !!state.settings.clockMini, onChange: () => { lastMinute = ''; },
      },
      {
        type: 'toggle', label: 'Show date', advanced: true, hint: 'The day and date above the time',
        get: () => state.settings.showDate !== false, set: (v) => { state.settings.showDate = v; save(); }, onChange: () => applyTypeStyle(),
      },
      {
        type: 'toggle', key: 'clockMini', label: 'Small, in the top bar', advanced: true,
        hint: 'In line with the mode switch',
        onChange: () => { applyTypeStyle(); settingsUI.refresh(); },
      },
      { type: 'buttons', buttons: [{ label: 'Reset clock', onClick: resetClock }] },
    ],
  },
  {
    id: 'appearance',
    title: 'Appearance',
    icon: ICON.appearance,
    summary: () => {
      const a = ACCENTS.find((x) => x.id === state.settings.accent) || ACCENTS[0];
      return `${a.name} accent${state.settings.autoNight ? ' · night on a schedule' : state.settings.night ? ' · night on' : ''}`;
    },
    items: [
      {
        type: 'custom',
        render: (el) => {
          el.innerHTML = '<div class="s-label"><div class="s-title">Accent colour</div><div class="s-hint">Highlights buttons, focus rings and progress</div></div><div class="ac-row" id="acRow" role="radiogroup" aria-label="Accent colour"></div>';
          const row = el.querySelector('#acRow');
          for (const a of ACCENTS) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'ac-set'; b.setAttribute('role', 'radio');
            b.dataset.accent = a.id; b.title = a.name; b.setAttribute('aria-label', a.name);
            b.style.setProperty('--sw', a.rgb);
            b.addEventListener('click', () => { state.settings.accent = a.id; save(); applyTypeStyle(); settingsUI.refresh(); });
            row.append(b);
          }
          const dynBtn = document.createElement('button');
          dynBtn.type = 'button'; dynBtn.className = 'ac-dynamic';
          dynBtn.setAttribute('role', 'radio');
          dynBtn.title = 'Dynamic — matches wallpaper colors automatically';
          dynBtn.textContent = 'Auto';
          dynBtn.style.setProperty('--dyn-col', wallPalette[0] || '#9fe3e8');
          dynBtn.addEventListener('click', () => {
            state.settings.accent = 'auto';
            save(); applyTypeStyle(); settingsUI.refresh();
          });
          row.prepend(dynBtn);
          const customWrap = document.createElement('label');
          customWrap.className = 'ac-custom';
          customWrap.title = 'Custom hex accent color';
          const hexInp = document.createElement('input');
          hexInp.type = 'color';
          hexInp.id = 'acCustomHex';
          hexInp.value = state.settings.accentCustom || '#9313d8';
          hexInp.addEventListener('input', () => {
            state.settings.accent = 'custom';
            state.settings.accentCustom = hexInp.value;
            save(); applyTypeStyle();
            el.querySelectorAll('.ac-set').forEach((x) => x.setAttribute('aria-checked', 'false'));
            customWrap.classList.add('on');
          });
          customWrap.append(hexInp);
          row.append(customWrap);
        },
        refresh: (el) => {
          el.querySelectorAll('.ac-set').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.accent === state.settings.accent)));
          const db = el.querySelector('.ac-dynamic');
          if (db) {
            db.setAttribute('aria-checked', String(state.settings.accent === 'auto'));
            db.style.setProperty('--dyn-col', wallPalette[0] || '#9fe3e8');
          }
          const cw = el.querySelector('.ac-custom');
          if (cw) cw.classList.toggle('on', state.settings.accent === 'custom');
          const hi = el.querySelector('#acCustomHex');
          if (hi && state.settings.accentCustom) hi.value = state.settings.accentCustom;
        },
      },
      {
        type: 'text', key: 'customGreet', label: 'Mode greeting line', placeholder: 'e.g. Ship something meaningful today',
        hint: 'Custom headline above the date for this mode',
        onChange: () => { save(); updateGreet(); },
      },
      {
        type: 'toggle', key: 'wallMoodAuto', label: 'Wallpaper mood rules', hint: 'Auto-picks Mist (fog), Glen (day) or Dusk (night)',
        onChange: () => applyMoodWallpaper(),
      },
      {
        type: 'toggle', key: 'focusShieldOn', label: 'Pomodoro Focus Shield', hint: 'Blocks distracting sites while a Pomodoro focus session runs',
        onChange: () => syncFocusShield(),
      },
      {
        type: 'text', key: 'focusSites', label: 'Blocked sites', placeholder: 'instagram.com, x.com, reddit.com',
        when: () => !!state.settings.focusShieldOn,
        onChange: () => syncFocusShield(),
      },
      {
        type: 'toggle', key: 'modeSchedOn', label: 'Auto-switch modes by time', hint: 'Switches to Work during your work hours and Chill outside',
        onChange: () => { save(); settingsUI.refresh(); },
      },
      {
        type: 'text', label: 'Work starts', placeholder: '09:00', when: () => !!state.settings.modeSchedOn,
        get: () => state.settings.workStart || '09:00', set: (v) => { const hm = cleanHM(v); if (hm) { state.settings.workStart = hm; save(); } },
      },
      {
        type: 'text', label: 'Work ends', placeholder: '18:00', when: () => !!state.settings.modeSchedOn,
        get: () => state.settings.workEnd || '18:00', set: (v) => { const hm = cleanHM(v); if (hm) { state.settings.workEnd = hm; save(); } },
      },
      {
        type: 'toggle', key: 'dailyReviewOn', label: 'Daily shutdown review', hint: 'Gentle nightly summary after the time below',
      },
      {
        type: 'text', label: 'Review time', placeholder: '22:30', when: () => !!state.settings.dailyReviewOn,
        get: () => state.settings.dailyReviewTime || '22:30', set: (v) => { const hm = cleanHM(v); if (hm) { state.settings.dailyReviewTime = hm; save(); } },
      },
      { type: 'toggle', key: 'solidGlass', label: 'Solid panels', hint: 'Turn off glass blur behind panels, dialogs and the search bar', onChange: () => applyTypeStyle() },
      {
        type: 'segment', key: 'animMode', label: 'Animation engine', hint: 'Genie uses macOS curved suction warp for panels and widgets',
        options: [{ value: 'genie', label: 'Genie' }, { value: 'spring', label: 'Spring' }, { value: 'minimal', label: 'Minimal' }],
        onChange: () => applyTypeStyle(),
      },
      {
        type: 'toggle', key: 'parallax', label: '3D depth parallax', hint: 'Subtle pointer-driven depth between sky, clock and hills',
        onChange: () => applyTypeStyle(),
      },
      {
        type: 'custom',
        render: (el) => {
          el.innerHTML = '<div class="s-label"><div class="s-title">Ambient particles</div><div class="s-hint">Auto matches live weather &amp; time of day</div></div><select class="s-select" id="ambModeSel"></select>';
          const sel = el.querySelector('#ambModeSel');
          [['off', 'Off'], ['auto', 'Auto (Weather)'], ['stars', 'Stars + meteors'], ['aurora', 'Aurora'], ['rain', 'Rain'], ['snow', 'Snow'], ['fireflies', 'Fireflies'], ['dust', 'Sunlit dust'], ['bubbles', 'Bubbles']]
            .forEach(([v, l]) => sel.add(new Option(l, v)));
          sel.addEventListener('change', () => { state.settings.ambientMode = sel.value; save(); applyTypeStyle(); });
        },
        refresh: () => { const sel = $('#ambModeSel'); if (sel) sel.value = state.settings.ambientMode || 'auto'; },
      },
      {
        type: 'custom',
        render: (el) => {
          el.innerHTML = '<div class="s-label"><div class="s-title">Ambient sound</div><div class="s-hint">Synthesized live — zero audio files</div></div><select class="s-select" id="ambSoundSel"></select>';
          const sel = el.querySelector('#ambSoundSel');
          [['off', 'Off'], ['rain', 'Soft Rain'], ['brown', 'Brown Noise'], ['wind', 'Mountain Wind'], ['drone', 'Warm Drone']]
            .forEach(([v, l]) => sel.add(new Option(l, v)));
          sel.addEventListener('change', () => { state.settings.ambientSound = sel.value; ambientUI.setSound(sel.value); save(); syncSoundBtn(); });
        },
        refresh: () => { const sel = $('#ambSoundSel'); if (sel) sel.value = ambientUI.sound || state.settings.ambientSound || 'off'; },
      },
      {
        type: 'slider', label: 'Sound volume', min: 0, max: 100, step: 5, format: pct,
        get: () => Math.round((state.settings.ambientVol ?? 0.35) * 100),
        set: (v) => { state.settings.ambientVol = v / 100; ambientUI.setVolume(v / 100); save(); },
      },
      { type: 'toggle', key: 'pomoSoundSync', label: 'Tie sound to Pomodoro', hint: 'Full volume while focusing, soft during breaks', onChange: () => applyTypeStyle() },
      {
        type: 'custom', advanced: true,
        render: (el) => {
          el.innerHTML = '<div class="s-label"><div class="s-title">Custom CSS</div><div class="s-hint">Power-user styling applied live</div></div><textarea id="btCssInput" class="s-css-box" spellcheck="false" placeholder=".clock { letter-spacing: 0.02em; }"></textarea><div class="s-btns"><button type="button" class="btn sm ghost" id="btCssReset">Clear CSS</button></div>';
          const ta = el.querySelector('#btCssInput');
          ta.addEventListener('input', () => { state.settings.customCss = ta.value; applyCustomCss(ta.value); save(); });
          el.querySelector('#btCssReset').addEventListener('click', () => { ta.value = ''; state.settings.customCss = ''; applyCustomCss(''); save(); });
        },
        refresh: () => { const ta = $('#btCssInput'); if (ta && document.activeElement !== ta) ta.value = state.settings.customCss || ''; },
      },
      {
        type: 'text', key: 'userName', label: 'Greeting name', placeholder: 'Optional', hint: 'Shows “Good morning, Name” above the date',
        onChange: () => { state.settings.userName = String(state.settings.userName || '').trim().slice(0, 24); save(); updateGreet(); },
      },
      {
        type: 'toggle', key: 'autoNight', label: 'Night mode on a schedule',
        hint: () => `Dims the page between ${state.settings.nightStart} and ${state.settings.nightEnd}`,
        onChange: () => { applyNight(); settingsUI.refresh(); },
      },
      {
        type: 'text', label: 'Night starts', placeholder: '21:00', when: () => !!state.settings.autoNight,
        get: () => state.settings.nightStart, set: (v) => { const hm = cleanHM(v); if (hm) { state.settings.nightStart = hm; save(); } },
        onChange: () => { applyNight(); },
      },
      {
        type: 'text', label: 'Night ends', placeholder: '06:00', when: () => !!state.settings.autoNight,
        get: () => state.settings.nightEnd, set: (v) => { const hm = cleanHM(v); if (hm) { state.settings.nightEnd = hm; save(); } },
        onChange: () => { applyNight(); },
      },
    ],
  },
  {
    id: 'search',
    title: 'Search',
    icon: ICON.search,
    summary: () => {
      if (!searchShown()) return modesOn() ? `Off in ${profile().name}` : 'Off';
      const list = enginesFor(customEngineOf(state.settings.customEngine));
      return `${(list.find((e) => e.id === state.settings.searchEngine) || list[0]).name}${state.settings.searchApps === false ? '' : ' · finds your apps too'}`;
    },
    items: [
      {
        type: 'toggle', label: 'Show search bar',
        hint: () => (modesOn() ? `Just for ${profile().name} mode` : ''),
        get: () => searchShown(), set: (v) => { profile().showSearch = v; save(); },
        onChange: () => applySearchOn(),
      },
      {
        type: 'custom', when: () => searchShown(),
        render: (el) => { el.innerHTML = '<div class="s-label"><div class="s-title">Search with</div><div class="s-hint">You can also pick it in the search bar</div></div><select class="s-select" id="engineSelect"></select>'; el.querySelector('select').addEventListener('change', (e) => { state.settings.searchEngine = e.target.value; save(); searchUI.refresh(); settingsUI.refresh(); }); },
        refresh: () => {
          const sel = $('#engineSelect');
          const list = enginesFor(customEngineOf(state.settings.customEngine));
          const key = list.map((e) => e.id + ':' + e.name).join('|');
          if (sel.dataset.key !== key) {
            sel.innerHTML = '';
            for (const e of list) sel.add(new Option(e.name, e.id));
            sel.dataset.key = key;
          }
          sel.value = state.settings.searchEngine || 'google';
          if (sel.value !== (state.settings.searchEngine || 'google')) sel.value = 'google';
        },
      },
      {
        type: 'group', label: 'Custom search engine', advanced: true, when: () => searchShown(),
        items: [
          {
            type: 'text', label: 'Name', placeholder: 'Kagi', hint: 'Shown in the search bar',
            get: () => state.settings.customEngine.name,
            set: (v) => { state.settings.customEngine = { ...state.settings.customEngine, name: v }; save(); },
            onChange: () => afterEngineEdit(),
          },
          {
            type: 'text', label: 'Address', placeholder: 'https://kagi.com/search?q=%s', hint: 'Put %s where the search words go',
            get: () => state.settings.customEngine.url,
            set: (v) => { state.settings.customEngine = { ...state.settings.customEngine, url: v }; save(); },
            onChange: () => afterEngineEdit(),
          },
        ],
      },
      {
        type: 'toggle', label: 'Remember last service', advanced: true, when: () => searchShown(),
        hint: () => (state.settings.searchRemember === false ? 'Each new tab starts with the service above' : 'The one you pick in the search bar becomes the default'),
        get: () => state.settings.searchRemember !== false, set: (v) => { state.settings.searchRemember = v; save(); },
      },
      {
        type: 'toggle', label: 'Find my apps', advanced: true, when: () => searchShown(),
        hint: 'Show your apps that match as you type',
        get: () => state.settings.searchApps !== false, set: (v) => { state.settings.searchApps = v; save(); }, onChange: () => searchUI.refresh(),
      },
      {
        type: 'segment', label: 'Open in', advanced: true, when: () => searchShown(),
        options: [{ value: false, label: 'Same tab' }, { value: true, label: 'New tab' }],
        get: () => !!state.settings.searchNewTab, set: (v) => { state.settings.searchNewTab = v; save(); },
      },
      {
        type: 'toggle', label: 'Start typing anywhere', advanced: true, when: () => searchShown(),
        hint: 'Typing on the page jumps into search. / always works',
        get: () => state.settings.searchAnywhere !== false, set: (v) => { state.settings.searchAnywhere = v; save(); },
      },
      {
        type: 'toggle', label: 'Keyboard hints', advanced: true, when: () => searchShown(),
        hint: 'The Enter / Shift + Enter line under the search bar',
        get: () => state.settings.searchHints !== false, set: (v) => { state.settings.searchHints = v; save(); }, onChange: () => searchUI.refresh(),
      },
    ],
  },
  {
    id: 'appbar',
    title: 'App bar',
    icon: ICON.bar,
    summary: () => `${state.settings.barStyle === 'drawer' ? 'Drawer' : 'Bar'} · ${state.settings.barCount} icons · ${state.settings.barScale}% size`,
    items: [
      {
        type: 'segment', key: 'barStyle', label: 'Style',
        hint: () => (state.settings.barStyle === 'drawer' ? 'First apps in the bar, the arrow opens the rest' : 'Scrolls sideways when apps don’t fit'),
        options: [{ value: 'bar', label: 'Bar' }, { value: 'drawer', label: 'Drawer' }],
        onChange: () => renderDock(),
      },
      { type: 'slider', key: 'barScale', label: 'Bar size', min: 70, max: 150, step: 1, format: pct, onChange: () => applyTypeStyle() },
      {
        type: 'segment', key: 'iconStyle', label: 'Icon style', hint: 'iOS 26 Clear & Tinted icon looks',
        options: [{ value: 'default', label: 'Default' }, { value: 'glass', label: 'Glass' }, { value: 'tinted', label: 'Tinted' }, { value: 'mono', label: 'Mono' }],
        onChange: () => applyTypeStyle(),
      },
      { type: 'toggle', key: 'hideLabels', label: 'Hide app labels', hint: 'Clean icon-only dock look', onChange: () => applyTypeStyle() },
      { type: 'slider', key: 'barCount', label: 'Icons shown', min: 3, max: 16, step: 1, advanced: true, onChange: () => renderDock() },
      {
        type: 'toggle', key: 'appsNewTab', label: 'Open apps in a new tab', advanced: true,
        hint: 'Keeps this page open behind them', onChange: () => renderDock(),
      },
      {
        type: 'text', key: 'brandfetchId', label: 'Brandfetch client ID', advanced: true,
        placeholder: 'Optional',
        hint: 'Extra icon source. Free ID at developers.brandfetch.com',
        onChange: () => {
          for (const p of state.profiles) for (const a of p.apps) { delete a.bfTriedAt; delete a.bfMissAt; }
          renderDock();
        },
      },
      {
        type: 'buttons', label: 'App icons', hint: 'Look up every icon in this mode again', advanced: true,
        buttons: [{
          label: 'Refresh icons',
          onClick: (btn) => {
            for (const a of profile().apps) { if (a.icon?.source === 'custom') continue; delete a.bfMissAt; queueIcon(a); }
            btn.textContent = 'Refreshing…';
            setTimeout(() => { btn.textContent = 'Refresh icons'; }, 1500);
          },
        }],
      },
    ],
  },
  {
    id: 'widgets',
    title: 'Widgets',
    icon: ICON.widgets,
    advanced: true,
    summary: () => (state.settings.widgetsFree ? 'Move freely' : 'Snap to grid'),
    items: [
      {
        type: 'toggle', key: 'widgetsFree', label: 'Move widgets freely',
        hint: () => (state.settings.widgetsFree ? 'Widgets stay exactly where you drop them' : 'Widgets snap to an invisible grid that shows while you move them'),
        onChange: () => widgets.render(),
      },
    ],
  },
  {
    id: 'watching',
    title: 'Keep watching',
    icon: ICON.watch,
    summary: () => {
      if (!watchShown()) return modesOn() ? `Off in ${profile().name}` : 'Off';
      const on = WATCH_SERVICES.filter((svc) => state.settings[svc.setting] !== false).map((svc) => svc.name);
      return on.length ? on.join(', ') : 'Off';
    },
    items: [
      {
        type: 'toggle', label: 'Show Keep watching',
        hint: () => (modesOn() ? `Just for ${profile().name} mode` : 'Pick up shows where you left off'),
        get: () => watchShown(),
        set: (v) => {
          // Keep watching takes room from the bottom of the widget area: refuse while widgets fill it.
          if (v && !roomForWatch()) {
            uiAlert({ title: 'No room for Keep watching', message: 'Your widgets fill the space Keep watching needs. Remove some widgets to turn on Keep watching.' });
            return;
          }
          profile().showWatch = v; save();
        },
        onChange: () => renderContinue(),
      },
    ].concat(WATCH_SERVICES.map((svc) => ({
      type: 'toggle', key: svc.setting, label: svc.name, advanced: true, when: () => watchShown(),
      hint: {
        prime: 'Your last show with time left',
        netflix: 'Artwork appears once you’ve browsed Netflix in this browser',
        hotstar: 'Best effort: JioHotstar’s pages change often',
      }[svc.id],
      onChange: async (on) => { if (!on) await store.remove(watchKey(svc.id)); renderContinue(); },
    }))),
  },
  {
    id: 'weather',
    title: 'Weather',
    icon: ICON.weather,
    summary: () => (state.settings.weatherOn
      ? `${state.settings.weatherUnit === 'fahrenheit' ? '°F' : '°C'} · ${locName() || 'No location set'}`
      : 'Off'),
    items: [
      { type: 'toggle', key: 'weatherOn', label: 'Show weather', hint: () => (state.settings.weatherOn && !state.settings.weatherLoc ? 'Choose a location below to see it' : 'Next to the date'), onChange: () => { refreshWeather(true); settingsUI.refresh(); } },
      {
        type: 'segment', key: 'weatherUnit', label: 'Units',
        options: [{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }],
        onChange: () => refreshWeather(true),
      },
      { type: 'custom', render: renderLocationRow, refresh: refreshLocationRow },
    ],
  },
  {
    id: 'modes',
    title: 'Modes',
    icon: ICON.modes,
    summary: () => {
      if (!modesOn()) return 'One mode';
      const n = state.profiles.length;
      return `${n} modes · ${state.settings.splitModes ? 'separate setups' : 'shared setup'}`;
    },
    items: [
      {
        type: 'toggle', key: 'modesOn', label: 'Mode switcher',
        hint: () => (modesOn() ? 'Switch between Chill, Work and any extra modes from the top left' : `Off: one mode, using your ${profile().name} apps and wallpaper`),
        onChange: () => { renderProfiles(); syncAdvanced(); renderContinue(); applyWallpaper(); },
      },
      {
        type: 'custom', advanced: true, when: modesOn,
        render: (el) => { el.innerHTML = '<div class="s-label"><div class="s-title">Extra modes</div><div class="s-hint">Up to 5 modes in total, each with its own apps, wallpaper and widgets</div></div><div class="mode-list" id="modeList"></div>'; },
        refresh: renderModeList,
      },
      {
        type: 'toggle', label: 'Separate setups', advanced: true, when: modesOn,
        hint: 'Each mode keeps its own app bar, weather and night mode. Wallpapers and the clock are always separate.',
        get: () => !!state.settings.splitModes,
        set: (v) => { setSplitModes(v); syncAdvanced(); },
      },
    ],
  },
  {
    id: 'data',
    title: 'Backup',
    icon: ICON.data,
    advanced: true,
    summary: () => 'Save or restore your apps and settings',
    items: [
      {
        type: 'buttons', label: 'Backup file', hint: 'Apps, modes and settings (not wallpapers)',
        buttons: [
          { label: 'Export', onClick: exportBackup },
          { label: 'Import', file: true, accept: 'application/json', onFile: importBackup },
        ],
      },
      {
        type: 'buttons', label: 'Start over', hint: 'Apps, modes, widgets, notes, wallpapers and settings',
        buttons: [{ label: 'Reset everything', kind: 'danger-ghost', onClick: resetEverything }],
      },
    ],
  },
  {
    id: 'about',
    title: 'About',
    icon: ICON.about,
    summary: () => `Plus Tab ${appVersion}${updateFound ? ` · ${updateFound.version} is out` : ''}`,
    items: [
      {
        type: 'buttons', label: 'Keyboard shortcuts', hint: 'Every shortcut on one page (or press ?)',
        buttons: [{ label: 'Show shortcuts', onClick: () => openShortcuts() }],
      },
      {
        type: 'toggle', key: 'updateCheck', label: 'Tell me about new versions',
        hint: 'Checks GitHub once a day and shows a small notice',
        onChange: (v) => { if (v) showUpdate(); else hideUpdate(); },
      },
      {
        type: 'buttons', label: 'Updates', hint: () => updateHint,
        buttons: [
          { label: 'Check now', onClick: async () => {
            updateHint = 'Checking…'; settingsUI.refresh();
            try {
              updateFound = await checkForUpdate({ force: true, ignoreDismissed: true });
              updateHint = updateFound ? `Plus Tab ${updateFound.version} is out` : `You have the latest version (${appVersion})`;
              if (updateFound) showUpdate({ again: true });
            } catch { updateHint = 'Couldn’t reach GitHub. Try again later.'; }
            settingsUI.refresh();
          } },
          { label: 'Releases', onClick: () => window.open(`https://github.com/${REPO}/releases`, '_blank', 'noopener') },
        ],
      },
      {
        type: 'buttons', label: 'Install here', when: () => canUpdateInPlace(),
        hint: () => (updateFolder ? `Updates install into your “${updateFolder}” folder. Update now installs the latest version from GitHub.` : 'Update now installs the latest version from GitHub. The first time, it asks for the folder BetterTab is installed in.'),
        buttons: [
          { label: 'Update now', kind: 'primary', onClick: async () => {
            try { updateFound = await checkForUpdate({ force: true, ignoreDismissed: true }); } catch { updateFound = null; }
            if (!updateFound) { updateHint = `You have the latest version (${appVersion})`; settingsUI.refresh(); return; }
            showUpdate({ again: true });
            await runUpdate(updateFound, $('#updNote'), null);
          } },
          { label: 'Forget folder', onClick: async () => { await forgetFolder(); updateFolder = ''; settingsUI.refresh(); } },
        ],
      },
    ],
  },
];

let settingsUI = { refresh() {} };

function setClockTop(v) {
  applyClockTop(v);
  const p = profile();
  const id = wallKey(p);
  p.wallClocks = { ...p.wallClocks, [id]: { ...p.wallClocks?.[id], top: v } };
  save();
}

/** Settings → Clock → Reset: everything in the section back to how it starts, for this mode.
    Position and fade go back to what the current wallpaper comes with. */
async function resetClock() {
  if (!(await uiConfirm({ title: 'Reset the clock?', message: 'Position, size, weight, fade, colour, typeface, seconds, 24-hour time, date and small clock go back to how they started.', confirmLabel: 'Reset' }))) return;
  const st = state.settings, p = profile();
  const id = wallKey(p);
  for (const k of ['clockScale', 'clockWeight', 'clockColor', 'clockCustom', 'clockMini', 'clock24', 'clockFont', 'clockSeconds']) st[k] = DEFAULT_SETTINGS[k];
  delete st.showDate;
  st.clockFade = BUILTINS[id]?.clockFade ?? currentWallRec?.clockFade ?? 0;
  if (p.wallClocks?.[id]) delete p.wallClocks[id].top;
  stashClock();
  setClock24(st.clock24); lastMinute = '';
  applyTypeStyle(); applyClockTop();
  save(); widgets.reset(); settingsUI.refresh();
}

async function exportBackup() {
  const all = await store.getAll();
  for (const k of Object.keys(all)) if (/^(pinterest|gitlab|jira|gacc|upd):/.test(k) || k === POP_KEY) delete all[k]; // sign-in and caches stay on this computer
  // The Events widget's calendar link is a secret address (anyone with it can read the calendar):
  // it stays on this computer too. After a restore, the widget asks to connect again.
  for (const p of all.state?.profiles || []) {
    for (const w of p.widgets || []) if (w.type === 'agenda' && w.data?.url) { w.data = { ...w.data }; delete w.data.url; }
  }
  const blob = new Blob([JSON.stringify({ betterTab: 1, ...all }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'plus-tab-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function resetEverything() {
  if (!(await uiConfirm({
    title: 'Reset everything?',
    message: 'Plus Tab goes back to brand new. Apps, modes, widgets, notes, wallpapers and settings are removed. This can’t be undone.',
    confirmLabel: 'Reset everything',
    danger: true,
  }))) return;
  clearTimeout(saveTimer);
  await store.clear();
  await clearWallpapers().catch(() => {});
  await removeEngine().catch(() => {});
  location.reload();
}
/**
 * What a backup may restore, checked before anything is saved. Only three things come in: the
 * main state (apps, modes, widgets, settings), notes, and app icons. Everything else in the file
 * (update records, sign-ins, caches) is ignored: those belong to this computer only, and a file
 * from someone else must never be able to set them (e.g. where Update now downloads from).
 * Throws when the file isn't a usable backup, so a broken file can't leave the new tab blank.
 */
function checkBackup(data) {
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!obj(data) || !obj(data.state)) throw new Error('not a backup');
  const st = data.state;
  if (!Array.isArray(st.profiles) || !st.profiles.length || st.profiles.length > 20) throw new Error('no modes');
  for (const p of st.profiles) {
    if (!obj(p) || typeof p.id !== 'string' || !p.id || p.id.length > 60) throw new Error('bad mode');
    if (p.apps != null && !Array.isArray(p.apps)) throw new Error('bad apps');
    if (p.widgets != null && !Array.isArray(p.widgets)) throw new Error('bad widgets');
    p.apps = (p.apps || []).filter((a) => obj(a) && typeof a.id === 'string' && typeof a.url === 'string');
    // Unknown widget types are skipped so the rest of the backup still imports.
    p.widgets = (p.widgets || []).filter((w) => obj(w) && typeof w.id === 'string' && typeof w.type === 'string' && isKnownWidget(w.type));
    if (typeof p.name !== 'string') p.name = p.id;
  }
  if (st.settings != null && !obj(st.settings)) throw new Error('bad settings');
  if (!st.profiles.some((p) => p.id === st.activeProfile)) st.activeProfile = st.profiles[0].id;
  const out = { state: st };
  if (obj(data.notes) && Array.isArray(data.notes.list)) {
    out.notes = {
      ...data.notes,
      list: data.notes.list
        .filter((n) => obj(n) && typeof n.id === 'string')
        .map((n) => ({ ...n, title: String(n.title ?? ''), body: String(n.body ?? ''), star: !!n.star })),
    };
  }
  for (const [k, v] of Object.entries(data)) {
    if (/^icon:[\w-]{1,60}$/.test(k) && typeof v === 'string' && v.startsWith('data:image/') && v.length < 3e6) out[k] = v;
  }
  return out;
}

async function importBackup(file) {
  let data;
  try {
    data = checkBackup(JSON.parse(await file.text()));
  } catch {
    uiAlert({ title: 'Can’t import this file', message: 'That file isn’t a backup from this new tab page, or it’s damaged. Choose a file made with Export.' });
    return;
  }
  await store.set(data);
  location.reload();
}

function initSettings() {
  settingsUI = buildSettings($('#settingsBody'), SETTINGS, {
    settings: () => state.settings,
    save,
    openSections: () => [],
    setOpenSections: () => {},
  });
  syncAdvanced();
}
function syncAdvanced() {
  $('#showAdvanced').checked = !!state.settings.showAdvanced;
  sdlg.classList.toggle('show-adv', !!state.settings.showAdvanced);
  // With separate setups, show which mode's settings are being edited.
  const chip = $('#spMode');
  chip.hidden = !state.settings.splitModes || !modesOn();
  chip.textContent = `${profile().name} mode`;
}
$('#showAdvanced').addEventListener('change', () => {
  state.settings.showAdvanced = $('#showAdvanced').checked;
  save(); syncAdvanced();
});

/* open / close: slides in from the right, slides back out; outside click closes */
function openSettings(sectionId) {
  if (sdlg.open) { if (sectionId) settingsUI.openSection?.(sectionId); return; }
  setDrawer(false);
  settingsUI.refresh();
  sdlg.show();
  if (sectionId) settingsUI.openSection?.(sectionId);
  requestAnimationFrame(() => requestAnimationFrame(() => sdlg.classList.add('in')));
}
function closeSettings() {
  if (!sdlg.open || !sdlg.classList.contains('in')) return;
  sdlg.classList.remove('in');
  const done = () => { if (!sdlg.classList.contains('in')) sdlg.close(); };
  sdlg.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 480);
}
$('#settingsBtn').addEventListener('click', () => (sdlg.open && sdlg.classList.contains('in') ? closeSettings() : openSettings()));
$('#settingsClose').addEventListener('click', closeSettings);
document.addEventListener('pointerdown', (e) => {
  if (!sdlg.open) return;
  const t = e.target;
  if (sdlg.contains(t) || t.closest('#settingsBtn') || t.closest('dialog[open]:not(#settingsDialog)') || t.closest('#menu')) return;
  if (!$('#engineOverlay').hidden) return;
  closeSettings();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sdlg.open && !document.querySelector('dialog[open]:not(#settingsDialog)')) closeSettings(); });

function renderModeList() {
  const box = $('#modeList');
  if (!box) return;
  box.innerHTML = '';
  for (const p of state.profiles.filter((x) => !modeMeta(x.id))) {
    const row = document.createElement('div');
    row.className = 'mode-row';
    const input = document.createElement('input');
    input.type = 'text'; input.className = 's-input'; input.maxLength = 16; input.value = p.name;
    input.setAttribute('aria-label', 'Mode name');
    input.addEventListener('change', () => { p.name = input.value.trim() || 'Mode'; save(); renderProfiles(); settingsUI.refresh(); });
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn sm danger-ghost'; del.textContent = 'Delete';
    del.addEventListener('click', async () => {
      if (!(await uiConfirm({ title: `Delete “${p.name}”?`, message: `${p.apps.length ? `Its ${p.apps.length} app${p.apps.length === 1 ? '' : 's'} and widgets are` : 'Its widgets are'} deleted too. Your other modes aren’t affected.`, confirmLabel: 'Delete mode', danger: true }))) return;
      if (state.activeProfile === p.id) await switchMode('chill');
      state.profiles = state.profiles.filter((x) => x !== p);
      delete state.modeSettings?.[p.id];
      await store.remove(p.apps.map((a) => 'icon:' + a.id));
      save(); renderProfiles(); settingsUI.refresh();
    });
    row.append(input, del);
    box.append(row);
  }
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'btn sm ghost';
  const full = state.profiles.length >= MAX_MODES;
  add.textContent = full ? 'You have 5 modes' : 'Add a mode';
  add.disabled = full;
  add.addEventListener('click', () => {
    const id = 'm_' + uid();
    const n = state.profiles.length + 1;
    state.profiles.push({ id, name: `Mode ${n}`, apps: [], wallpaper: 'builtin', widgets: [] });
    if (state.settings.splitModes) state.modeSettings[id] = { ...state.settings };
    save(); renderProfiles(); settingsUI.refresh();
    box.querySelector('.mode-row:last-of-type input')?.select();
  });
  box.append(add);
}

/* ============================ wallpaper ============================ */

// Built-in wallpapers. fg: a cut-out picture drawn over the clock; mask: the same photo again,
// cut to the mask's shape (white = in front of the clock).
const BUILTINS = {
  builtin: { name: 'Mountains', bg: 'assets/wallpaper.jpg', fg: 'assets/wallpaper-fg.webp', thumb: 'assets/wallpaper-thumb.jpg', clockFade: 30 },
  dusk: { name: 'Dusk', bg: 'assets/wallpaper-dusk.jpg', fg: 'assets/wallpaper-dusk-fg.webp', thumb: 'assets/wallpaper-dusk-thumb.jpg', clockTop: 20, clockFade: 38 },
  glen: { name: 'Glen', bg: 'assets/wallpaper-glen.jpg', fg: 'assets/wallpaper-glen-fg.webp', thumb: 'assets/wallpaper-glen-thumb.jpg', clockTop: 13.5, clockFade: 28 },
  mist: { name: 'Mist', bg: 'assets/wallpaper-mist.jpg', fg: 'assets/wallpaper-mist-fg.webp', thumb: 'assets/wallpaper-mist-thumb.jpg', clockTop: 10, clockFade: 28 },
  dolomites: { name: 'Dolomites', bg: 'assets/wallpaper-dolomites.jpg', fg: 'assets/wallpaper-dolomites-fg.webp', thumb: 'assets/wallpaper-dolomites-thumb.jpg', clockTop: 12, clockFade: 26 },
  highlands: { name: 'Highlands', bg: 'assets/wallpaper-highlands.jpg', fg: 'assets/wallpaper-highlands-fg.webp', thumb: 'assets/wallpaper-highlands-thumb.jpg', clockTop: 10, clockFade: 24 },
  pass: { name: 'Night Pass', bg: 'assets/wallpaper-pass.jpg', fg: 'assets/wallpaper-pass-fg.webp', thumb: 'assets/wallpaper-pass-thumb.jpg', clockTop: 6, clockFade: 30 },
  canyon: { name: 'Aurora Canyon', bg: 'assets/wallpaper-canyon.jpg', thumb: 'assets/wallpaper-canyon-thumb.jpg', clockTop: 14, clockFade: 32 },
  lagoon: { name: 'Lagoon', bg: 'assets/wallpaper-lagoon.jpg', thumb: 'assets/wallpaper-lagoon-thumb.jpg', clockTop: 10, clockFade: 32 },
  summit: { name: 'Summit', bg: 'assets/wallpaper-summit.jpg', thumb: 'assets/wallpaper-summit-thumb.jpg', clockTop: 12, clockFade: 34 },
  dunes: { name: 'Emerald Hills', bg: 'assets/wallpaper-dunes.jpg', thumb: 'assets/wallpaper-dunes-thumb.jpg', clockTop: 12, clockFade: 34 },
  forest: { name: 'Amber Forest', bg: 'assets/wallpaper-forest.jpg', thumb: 'assets/wallpaper-forest-thumb.jpg', clockTop: 12, clockFade: 36 },
  viaduct: { name: 'Viaduct', bg: 'assets/wallpaper-viaduct.jpg', thumb: 'assets/wallpaper-viaduct-thumb.jpg', clockTop: 10, clockFade: 32 },
};
const DEFAULT_CLOCK_TOP = 14; // vh
let currentWallRec = null;    // the saved record of the wallpaper on screen (null = built-in)

// The mode's own position, else the one saved with its wallpaper.
function currentClockTop() {
  const p = profile();
  const id = wallKey(p);
  const own = p.wallClocks?.[id]?.top;
  if (own != null) return own;
  if (!BUILTINS[id] && currentWallRec) return currentWallRec.clockTop ?? DEFAULT_CLOCK_TOP;
  const b = BUILTINS[id];
  if (b?.clockTop != null) return b.clockTop;
  if (id === 'builtin' && state.settings.builtinClockTop != null) return state.settings.builtinClockTop;
  return DEFAULT_CLOCK_TOP;
}
// A wallpaper you haven't adjusted yet uses the fade it was saved with.
function tuneUnsavedWallClock() {
  const p = profile();
  const id = wallKey(p);
  if (p.wallClocks?.[id] || !currentWallRec || currentWallRec.clockFade == null) return;
  state.settings.clockFade = currentWallRec.clockFade;
  applyClockColor();
}
// The clock's spot is a % of the wallpaper's height, not the window's. The wallpaper fills the
// window and is cropped to fit, so on a wider or taller screen (a 16:10 laptop vs a 16:9 monitor)
// the hills land at a different height in the window. Measuring from the picture keeps the clock
// in the same place in the scene on every screen, and its size follows the picture too.
function applyClockTop(v = currentClockTop()) {
  const root = document.documentElement.style;
  const iw = wallBg.naturalWidth, ih = wallBg.naturalHeight, W = innerWidth, H = innerHeight;
  if (!iw || !ih) { root.setProperty('--clock-top', v + 'vh'); root.removeProperty('--wall-h'); return; }
  const dh = ih * Math.max(W / iw, H / ih);   // the picture's height on screen (object-fit: cover)
  const y = (H - dh) * 0.42;                   // how far it's shifted up (object-position: 50% 42%)
  root.setProperty('--clock-top', (y + (v / 100) * dh) + 'px');
  root.setProperty('--wall-h', dh + 'px');
}
addEventListener('resize', () => applyClockTop());
const wallBg = $('#wallBg'), wallFg = $('#wallFg');
let shownWall = null;
let wallUrls = [];

const loadImg = (el, src) => new Promise((resolve) => {
  el.onload = () => resolve(); el.onerror = () => resolve();
  el.src = src;
});

// Text that sits right on the wallpaper (date, clock, "Keep watching") turns dark when the
// picture behind it is light, so it stays readable on a white or pale wallpaper.
function readWallBrightness() {
  try {
    const W = 96, H = Math.max(24, Math.round(96 * innerHeight / innerWidth));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    // Same crop as the page: cover, centred at 50% 42%.
    const iw = wallBg.naturalWidth, ih = wallBg.naturalHeight;
    if (!iw || !ih) return;
    const k = Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k;
    g.drawImage(wallBg, (W - dw) * 0.5, (H - dh) * 0.42, dw, dh);
    if (!wallFg.classList.contains('none') && wallFg.naturalWidth) g.drawImage(wallFg, (W - dw) * 0.5, (H - dh) * 0.42, dw, dh);
    const band = (y0, y1, x0 = 0.2, x1 = 0.8) => {
      const d = g.getImageData(Math.round(W * x0), Math.round(H * y0), Math.max(1, Math.round(W * (x1 - x0))), Math.max(1, Math.round(H * (y1 - y0)))).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      return sum / (d.length / 4);
    };
    document.body.classList.toggle('wall-light-top', band(0.05, 0.55) > 0.68);   // date and clock
    document.body.classList.toggle('wall-light-bottom', band(0.62, 0.86) > 0.68); // Keep watching label
    applyClockColor();
  } catch { /* a picture we can't read: keep the usual white text */ }
}
// Five colours taken from the wallpaper, for the clock's colour choices.
// Picked by how much of the picture they cover (more vivid counts more), kept apart from each
// other, and lifted to a readable brightness.
let wallPalette = [];
function readWallPalette() {
  wallPalette = pictureColors(wallBg);
  if (state?.settings?.accent === 'auto' && wallPalette[0]) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(wallPalette[0]);
    if (m) {
      const rgb = `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
      document.documentElement.style.setProperty('--accent-rgb', rgb);
      document.documentElement.style.setProperty('--accent', `rgb(${rgb})`);
    }
  }
  applyClockColor();
  if (sdlg.open) settingsUI.refresh();
}

/** The clock's colour: Default (the usual soft white), Dark, a wallpaper colour, or your own. */
function clockFill() {
  return clockFillFor(state.settings.clockColor || 'default', wallPalette, state.settings.clockCustom);
}
/** The colour actually showing: 'white', 'dark', or a colour choice ('w0'–'w4', 'custom').
    Default follows the wallpaper (dark on a light one). The small clock is only ever white or dark. */
function clockTone() {
  const c = state.settings.clockColor || 'default';
  const lightWall = document.body.classList.contains('wall-light-top');
  if (c === 'white' || c === 'dark') return c;
  if (c === 'default' || state.settings.clockMini) return lightWall ? 'dark' : 'white';
  return c;
}
function applyClockColor() {
  const tone = clockTone();
  const fill = tone === 'white' || tone === 'dark' ? null : clockFill();
  document.body.classList.toggle('clock-tint', !!fill);
  document.body.classList.toggle('clock-dark', tone === 'dark'); // clock, date and weather
  if (fill) document.documentElement.style.setProperty('--clock-fill', fill);
  const fade = (state.settings.clockFade ?? 0) / 100;
  document.body.classList.toggle('clock-fade-off', !fade);
  document.documentElement.style.setProperty('--clock-fade', fade);
}

function renderClockColors(el) {
  const st = state.settings;
  const opts = [
    ...BASE_SWATCHES,
    ...wallPalette.map((c, i) => ({ id: 'w' + i, label: `From the wallpaper (${c})`, bg: swatchBg(c) })),
  ];
  const mini = !!st.clockMini;
  el.innerHTML = `<div class="s-label"><div class="s-title">Colour</div><div class="s-hint">${mini ? 'White or dark in the top bar' : 'Five picked from your wallpaper, or choose your own'}</div></div><div class="cc-row" role="radiogroup" aria-label="Clock colour"></div>`;
  const row = el.querySelector('.cc-row');
  // The swatch that's showing is the one ticked, so a clock that turned dark on a light wallpaper shows Dark.
  const mark = () => { const t = clockTone(); row.querySelectorAll('.cc-swatch').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === t))); };
  const pick = (id) => {
    // White or Dark matching what the wallpaper picks anyway stays automatic, so it keeps following the wallpaper.
    const auto = document.body.classList.contains('wall-light-top') ? 'dark' : 'white';
    st.clockColor = (id === 'white' || id === 'dark') && id === auto ? 'default' : id;
    applyClockColor(); save(); mark();
  };
  for (const o of opts) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cc-swatch'; b.dataset.id = o.id; b.title = o.label;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', o.label);
    b.style.background = o.bg;
    b.addEventListener('click', () => pick(o.id));
    // the small clock in the top bar is only white or dark
    if (mini && o.id !== 'white' && o.id !== 'dark') { b.disabled = true; b.classList.add('off'); }
    row.append(b);
  }
  // 6th: your own colour
  const lab = document.createElement('label');
  lab.className = 'cc-swatch cc-custom'; lab.dataset.id = 'custom'; lab.title = 'Pick your own colour';
  lab.setAttribute('role', 'radio');
  lab.style.setProperty('--cc', st.clockCustom || '#ffb36b');
  const inp = Object.assign(document.createElement('input'), { type: 'color', value: st.clockCustom || '#ffb36b' });
  inp.setAttribute('aria-label', 'Pick your own colour');
  inp.addEventListener('input', () => { st.clockCustom = inp.value; lab.style.setProperty('--cc', inp.value); pick('custom'); });
  inp.addEventListener('click', () => { if (st.clockColor !== 'custom') pick('custom'); });
  lab.append(inp);
  if (mini) { inp.disabled = true; lab.classList.add('off'); }
  row.append(lab);
  mark();
}

addEventListener('resize', () => { clearTimeout(readWallBrightness.t); readWallBrightness.t = setTimeout(readWallBrightness, 300); });

// Opening a new tab: the clock starts held (hidden, class="time clock-hold" in newtab.html) and
// rises only once it's in its real place: the wallpaper has loaded (its size sets the clock's spot
// and size, its brightness the colour) and the fonts are in. Showing it before then made it jump.
let clockShown = false;
function showClockFirst() {
  if (clockShown) return;
  clockShown = true;
  const time = $('.time');
  const fonts = document.fonts?.ready || Promise.resolve();
  Promise.race([fonts, wait(600)]).then(() => {
    applyClockTop();
    requestAnimationFrame(() => {
      time.classList.remove('clock-hold');
      time.style.animation = 'none'; // start the rise from the top now that it's visible
      void time.offsetWidth;
      time.style.animation = '';
    });
  });
}

// Same entrance as a new tab: the clock rises into its place for this picture.
function replayClockEntrance() {
  const time = $('.time');
  if (!time) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    time.classList.add('clock-hold');
    void time.offsetWidth;
  }
  loadClock();
  tuneUnsavedWallClock();
  lastMinute = '';
  readWallBrightness();
  readWallPalette();
  applyTypeStyle();
  applyClockTop();
  if (sdlg.open) settingsUI.refresh();
  if (reduce) return;
  time.classList.remove('clock-hold');
  time.style.animation = 'none';
  void time.offsetWidth;
  time.style.animation = '';
}

// onShow runs as soon as the new picture starts showing; the promise settles once the blend is done.
// rise: wallpaper choice only. The clock keeps its old look until the crossfade, then rises in.
async function applyWallpaper(onShow, { rise = false } = {}) {
  let id = profile().wallpaper || 'builtin';
  let pick = BUILTINS[id] || BUILTINS.builtin, urls = [];
  let rec = null;
  if (!BUILTINS[id]) {
    try {
      const w = await getWallpaper(id);
      if (w?.bg) {
        rec = w;
        const bg = URL.createObjectURL(w.bg);
        const fg = w.fg ? URL.createObjectURL(w.fg) : null;
        urls = [bg, fg].filter(Boolean);
        pick = { bg, fg };
      } else { id = 'builtin'; pick = BUILTINS.builtin; }
    } catch { id = 'builtin'; pick = BUILTINS.builtin; }
  }
  currentWallRec = rec;
  if (!rise) tuneUnsavedWallClock();
  if (id === shownWall) { urls.forEach(URL.revokeObjectURL); applyClockTop(); onShow?.(); return; }
  const first = shownWall === null;
  shownWall = id;
  // A copy of the old picture stays on top while the new one loads underneath, then fades away.
  const ghosts = first ? [] : [wallBg, wallFg].filter((el) => !el.classList.contains('none')).map((el) => {
    const g = el.cloneNode();
    g.removeAttribute('id');
    el.after(g);
    return g;
  });
  await Promise.all(ghosts.map((g) => g.decode().catch(() => {})));
  wallFg.classList.remove('ready');
  const fgSrc = pick.fg || (pick.mask ? pick.bg : null);
  wallFg.style.webkitMaskImage = wallFg.style.maskImage = pick.mask ? `url("${pick.mask}")` : '';
  await Promise.all([
    loadImg(wallBg, pick.bg),
    fgSrc ? loadImg(wallFg, fgSrc) : Promise.resolve(),
  ]);
  wallFg.classList.toggle('none', !fgSrc);
  if (!rise) {
    readWallBrightness();
    readWallPalette();
    applyClockTop();
    if (sdlg.open) settingsUI.refresh();
    onShow?.();
    showClockFirst(); // first load only: the clock appears now, in its place
  }
  requestAnimationFrame(() => {
    if (rise) {
      replayClockEntrance();
      save();
      onShow?.();
    }
    wallBg.classList.add('ready'); wallFg.classList.add('ready');
    ghosts.forEach((g) => g.classList.remove('ready'));
  });
  await wait(first ? 0 : 1100);
  ghosts.forEach((g) => g.remove());
  wallUrls.forEach(URL.revokeObjectURL);
  wallUrls = urls;
}

// Keep the clock you set on this picture. The next picture fades in, and its clock rises
// the way it does when a new tab opens. Nothing else on the page moves.
function useWallpaper(id) {
  const p = profile();
  if ((p.wallpaper || 'builtin') === id) return;
  stashClock();
  p.wallpaper = id;
  applyWallpaper(null, { rise: true });
}

/* wallpaper settings */
let thumbUrls = [];
async function renderWallGrid() {
  const grid = $('#wallGrid');
  thumbUrls.forEach(URL.revokeObjectURL); thumbUrls = [];
  let mine = [];
  try { mine = await listWallpapers(); } catch { /* storage unavailable */ }
  const items = [...BUILTIN_WALLS.map((id) => ({ id, name: BUILTINS[id].name, thumb: BUILTINS[id].thumb })),
    ...mine.map((w) => { const u = URL.createObjectURL(w.thumb); thumbUrls.push(u); return { id: w.id, name: w.name, thumb: u, mine: true, clockFade: w.clockFade }; })];
  grid.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wall-item';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String((profile().wallpaper || 'builtin') === it.id));
    b.title = it.name;
    const im = document.createElement('img'); im.src = it.thumb; im.alt = '';
    const nm = document.createElement('span'); nm.className = 'wi-name'; nm.textContent = it.name;
    b.append(im, nm);
    if (it.mine) {
      const x = document.createElement('span');
      x.className = 'wi-x'; x.title = 'Delete';
      x.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
      x.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!(await uiConfirm({ title: `Delete “${it.name}”?`, message: 'Modes using it switch back to Mountains.', confirmLabel: 'Delete wallpaper', danger: true }))) return;
        await deleteWallpaper(it.id);
        for (const p of state.profiles) if (p.wallpaper === it.id) {
          if (p.wallClocks) delete p.wallClocks[it.id];
          p.wallpaper = 'builtin';
        }
        loadClock();
        applyTypeStyle();
        save(); applyWallpaper();
        renderWallGrid();
      });
      b.append(x);
    }
    b.addEventListener('click', () => {
      useWallpaper(it.id);
      grid.querySelectorAll('.wall-item').forEach((el) => el.setAttribute('aria-checked', String((profile().wallpaper || 'builtin') === it.id && el === b)));
    });
    grid.append(b);
  }
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'wall-item wall-add';
  add.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg><span>Add your own</span>';
  add.title = 'Use a photo from your computer';
  add.addEventListener('click', () => wallFile.click());
  grid.append(add);
}

// One file picker for "Add your own" that outlives grid redraws.
const wallFile = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
document.body.append(wallFile);
wallFile.addEventListener('change', async () => {
  const f = wallFile.files?.[0];
  wallFile.value = '';
  if (!f) return;
  const label = $('.wall-add span');
  if (label) label.textContent = 'Adding…';
  try {
    const rec = await photoWallpaper(f);
    await putWallpaper(rec);
    useWallpaper(rec.id);
  } catch {
    uiAlert({ title: 'Can’t use this image', message: 'Choose a JPG, PNG or WebP photo.' });
  }
  renderWallGrid();
});

// A plain photo wallpaper: no cut-out, so the clock sits in front of it.
async function photoWallpaper(f) {
  const bmp = await createImageBitmap(f);
  const fit = async (max, q) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.convertToBlob({ type: 'image/jpeg', quality: q });
  };
  const [bg, thumb] = [await fit(3840, 0.9), await fit(360, 0.8)];
  bmp.close?.();
  const name = (f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'My photo').slice(0, 24);
  return { id: 'wp_' + Math.random().toString(36).slice(2, 10), name, createdAt: Date.now(), kind: 'photo', bg, fg: null, thumb };
}

let engineBusy = false;
async function renderEngineRow() {
  const box = $('#engineActions'), sub = $('#engineSub');
  if (engineBusy) return;
  const installed = await engineInstalled();
  $('#engineState').textContent = installed ? 'Installed' : 'Not installed';
  box.innerHTML = '';
  const mk = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label; b.addEventListener('click', fn); box.append(b); return b; };
  if (installed) {
    sub.textContent = `Turns your photo into a wallpaper with the clock behind the scene. Uses about ${MODEL_SIZE_MB} MB. Removing it keeps the wallpapers you’ve made.`;
    mk('Open', 'primary sm', openEngine);
    mk('Remove', 'ghost sm engine-remove', async () => {
      if (!(await uiConfirm({ title: 'Remove the 3D Wallpaper Engine?', message: `Frees about ${MODEL_SIZE_MB} MB. Wallpapers you’ve made stay, and you can download it again any time.`, confirmLabel: 'Remove', danger: true }))) return;
      await removeEngine();
      renderEngineRow();
    });
  } else {
    sub.textContent = `Turn your own photos into wallpapers with the clock behind the scene. Optional ${MODEL_SIZE_MB} MB download.`;
    mk('Download', 'primary sm', async (e) => {
      engineBusy = true;
      const btn = e.currentTarget, bar = $('#engineProg');
      btn.disabled = true; bar.hidden = false;
      try {
        await downloadEngine((p) => {
          bar.firstElementChild.style.width = `${(p * 100).toFixed(1)}%`;
          btn.textContent = `${Math.round(p * 100)}%`;
        });
      } catch (err) {
        sub.textContent = `Download failed (${err.message}). Check your connection and try again.`;
        engineBusy = false; bar.hidden = true;
        btn.disabled = false; btn.textContent = 'Retry';
        return;
      }
      engineBusy = false; bar.hidden = true;
      renderEngineRow();
    });
  }
}

/* ============================ engine overlay ============================ */

const engineOverlay = $('#engineOverlay');
const engineFrame = $('#engineFrame');
function openEngine() {
  closeSettings();
  setDrawer(false);
  engineFrame.src = 'engine.html?overlay=1';
  engineOverlay.hidden = false;
  engineFrame.addEventListener('load', () => engineFrame.focus(), { once: true });
}
function closeEngine() {
  if (engineOverlay.hidden) return;
  engineOverlay.hidden = true;
  engineFrame.src = 'about:blank'; // frees the model's memory
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== engineFrame.contentWindow) return;
  if (e.data?.type === 'bettertab-engine-close') closeEngine();
  if (e.data?.type === 'bettertab-engine-saved') { applyWallpaper(); setTimeout(closeEngine, 700); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !engineOverlay.hidden) closeEngine(); });
engineOverlay.addEventListener('click', (e) => { if (e.target === engineOverlay) closeEngine(); });

/* ============================ weather ============================ */

const WX_KEY = 'wx:cache';
const WX_TTL = 15 * 60 * 1000;
const wxEl = $('#weather');
let wxBusy = false;

async function weatherCoords() {
  const loc = state.settings.weatherLoc;
  if (!loc) return null;                  // no location chosen yet: nothing to show, nothing asked
  if (!loc.auto) return { lat: loc.lat, lon: loc.lon, name: loc.name };
  try {
    const pos = await currentPosition();
    await store.set({ 'wx:coords': pos });
    return { ...pos, name: '' };
  } catch {
    const saved = (await store.get('wx:coords'))['wx:coords'];
    return saved ? { ...saved, name: '' } : null;
  }
}

function paintWeather(w) {
  if (!w || !state.settings.weatherOn) { wxEl.hidden = true; ambientUI.setWeather(null); return; }
  lastWeatherInfo = w;
  ambientUI.setWeather({ code: w.code, isDay: w.isDay });
  applyMoodWallpaper();
  $('#wxIcon').innerHTML = iconSvg(w.code, w.isDay);
  $('#wxTemp').textContent = `${Math.round(w.temp)}°${w.unit === 'fahrenheit' ? 'F' : 'C'}`;
  wxEl.title = [describe(w.code), w.name].filter(Boolean).join(' · ');
  wxEl.hidden = false;
  fitTopbar();
}

async function refreshWeather(force = false) {
  if (!state.settings.weatherOn) { wxEl.hidden = true; fitTopbar(); return; }
  const unit = state.settings.weatherUnit;
  const loc = state.settings.weatherLoc;
  const locKey = !loc ? 'none' : loc.auto ? 'auto' : `${loc.lat},${loc.lon}`;
  const cached = (await store.get(WX_KEY))[WX_KEY];
  const fits = cached && cached.unit === unit && cached.locKey === locKey;
  if (fits) paintWeather(cached);          // show the last reading straight away
  if (!force && fits && Date.now() - cached.at < WX_TTL) return;
  if (wxBusy) return;
  wxBusy = true;
  try {
    const c = await weatherCoords();
    if (!c) { if (!fits) wxEl.hidden = true; return; }
    const now = await fetchCurrent(c.lat, c.lon, unit);
    const w = { ...now, unit, locKey, name: c.name, at: Date.now() };
    await store.set({ [WX_KEY]: w });
    paintWeather(w);
  } catch {
    if (!fits) wxEl.hidden = true;        // offline: keep whatever we had
  } finally {
    wxBusy = false;
  }
}
setInterval(() => refreshWeather(), WX_TTL);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWeather(); });

/* weather location row (rendered inside Settings) */
function renderLocationRow(el) {
  el.innerHTML = `<div class="loc-line">
      <div class="s-label"><div class="s-title">Location</div><div class="s-hint" id="locLabel"></div></div>
      <button type="button" class="btn sm ghost" id="useMyLoc">Use my location</button>
    </div>
    <div class="city-search">
      <input type="text" class="s-input" id="citySearch" placeholder="Search a city" spellcheck="false">
      <button type="button" class="btn sm ghost" id="citySearchBtn">Search</button>
    </div>
    <div class="city-results" id="cityResults"></div>`;
  el.querySelector('#useMyLoc').addEventListener('click', async () => {
    const btn = el.querySelector('#useMyLoc');
    btn.disabled = true; btn.textContent = 'Finding you…';
    try {
      const pos = await currentPosition();   // the browser asks for permission here
      await store.set({ 'wx:coords': pos });
      state.settings.weatherLoc = { auto: true };
      save(); refreshWeather(true);
    } catch {
      $('#locLabel').textContent = 'Couldn’t get your location. Allow it for this page, or search a city.';
      btn.disabled = false; btn.textContent = 'Use my location';
      return;
    }
    settingsUI.refresh();
  });
  el.querySelector('#citySearchBtn').addEventListener('click', runCitySearch);
  el.querySelector('#citySearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runCitySearch(); } });
}
const locName = () => { const l = state.settings.weatherLoc; return !l ? '' : l.auto ? 'My location' : l.name; };
function refreshLocationRow() {
  const loc = state.settings.weatherLoc, btn = $('#useMyLoc');
  $('#locLabel').textContent = !loc ? 'Not set: use your location or search a city'
    : loc.auto ? 'Your current location' : `${loc.name}${loc.detail ? ', ' + loc.detail : ''}`;
  // Always there; shows when it's the one in use.
  const on = !!loc?.auto;
  btn.disabled = on;
  btn.textContent = on ? 'Using my location' : 'Use my location';
  btn.setAttribute('aria-pressed', String(on));
}
async function runCitySearch() {
  const q = $('#citySearch').value.trim();
  const box = $('#cityResults');
  if (q.length < 2) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="msg">Searching…</div>';
  try {
    const list = await searchCities(q);
    box.innerHTML = list.length ? '' : '<div class="msg">No places found</div>';
    for (const c of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.name;
      const d = document.createElement('span');
      d.textContent = c.detail;
      b.append(d);
      b.addEventListener('click', () => {
        state.settings.weatherLoc = { name: c.name, detail: c.detail, lat: c.lat, lon: c.lon };
        box.innerHTML = '';
        $('#citySearch').value = '';
        save(); settingsUI.refresh(); refreshWeather(true);
      });
      box.append(b);
    }
  } catch {
    box.innerHTML = '<div class="msg">Couldn’t search right now. Check your connection.</div>';
  }
}

/* ============================ keep watching ============================ */

const WATCH_MAX_AGE = 1000 * 60 * 60 * 24 * 21; // hide after 3 weeks
const MAX_CARDS = 3;
const continueEl = $('#continue');
const continueRow = $('#continueRow');

// Keep watching scrolls sideways when its cards don't fit the bar's width:
// faded edges and arrows show where more cards are; trackpad swipes (sideways or up/down) scroll it.
function updateContinueEdges() {
  const max = continueRow.scrollWidth - continueRow.clientWidth;
  continueEl.classList.toggle('overflow-l', continueRow.scrollLeft > 4);
  continueEl.classList.toggle('overflow-r', continueRow.scrollLeft < max - 4);
  // Fade the cards that cross a scrollable edge (see .watch-card.at-edge in styles.css).
  const row = continueRow.getBoundingClientRect();
  const fl = continueRow.scrollLeft > 4, fr = continueRow.scrollLeft < max - 4;
  for (const card of continueRow.children) {
    const r = card.getBoundingClientRect();
    const a = fl ? row.left - r.left : -9999, b = fr ? row.right - r.left : 9999;
    const edge = a > -72 || b < r.width + 72;
    card.classList.toggle('at-edge', edge);
    if (edge) { card.style.setProperty('--fa', a + 'px'); card.style.setProperty('--fb', b + 'px'); }
  }
}
continueRow.addEventListener('scroll', updateContinueEdges, { passive: true });
new ResizeObserver(updateContinueEdges).observe(continueRow);
new MutationObserver(() => requestAnimationFrame(updateContinueEdges)).observe(continueRow, { childList: true });
continueRow.addEventListener('wheel', (e) => {
  if (continueRow.scrollWidth <= continueRow.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  e.preventDefault();
  continueRow.scrollBy({ left: e.deltaY, behavior: 'auto' });
}, { passive: false });
continueEl.querySelectorAll('.cw-arrow').forEach((b) => b.addEventListener('click', () => {
  const step = Math.max(continueRow.clientWidth * 0.8, 200);
  continueRow.scrollBy({ left: b.classList.contains('left') ? -step : step });
}));

function timeLeft(sec) {
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h ${r}m left` : `${h}h left`;
}

function episodeLabel(rec) {
  if (typeof rec.episode === 'string') return rec.episode;          // older saves ("S3 E2")
  if (rec.season && rec.episode) return `S${rec.season} E${rec.episode}`;
  if (rec.episode) return `E${rec.episode}`;
  return '';                                                       // a movie or video
}

function serviceIcon(svc) {
  for (const p of state.profiles) {
    for (const a of p.apps) {
      if (svc.match.test(a.url)) {
        if (a.icon?.kind === 'remote') return a.icon.url;
        if (iconCache.has(a.id)) return iconCache.get(a.id);
      }
    }
  }
  return null;
}

async function renderContinue() {
  const shown = watchShown(); // per mode
  const on = !shown ? [] : WATCH_SERVICES.filter((svc) => state.settings[svc.setting] !== false);
  const got = on.length ? await store.get(on.map((svc) => watchKey(svc.id))) : {};
  const items = on
    .map((svc) => ({ svc, rec: got[watchKey(svc.id)] }))
    .filter(({ rec }) => {
      if (!rec?.url || !rec.duration) return false;
      const pct = rec.position / rec.duration;
      return pct > 0.01 && pct < 0.95
        && Date.now() - rec.updatedAt < WATCH_MAX_AGE
        && !(rec.dismissedAt && rec.dismissedAt >= rec.updatedAt);
    })
    .sort((a, b) => b.rec.updatedAt - a.rec.updatedAt)
    .slice(0, MAX_CARDS);

  const quiet = dockStack.classList.contains('mode-out');
  await flip(() => [searchEl, continueEl, ...continueRow.children],
    () => {
      continueEl.hidden = !items.length;
      continueRow.replaceChildren(...items.map((it) => watchCard(it.svc, it.rec)));
    },
    { key: (el) => el.dataset.key || el.id || el, enter: !quiet && booted });
  continueRow.scrollLeft = 0;
  requestAnimationFrame(updateContinueEdges);
  setTimeout(updateContinueEdges, 450); // after the cards' entrance animation
}

function dockTopWithoutWatch() {
  if (continueEl.hidden) return dockStack.getBoundingClientRect().top;
  continueEl.hidden = true;
  const top = dockStack.getBoundingClientRect().top;
  continueEl.hidden = false;
  return top;
}

// Would the widgets still fit with Keep watching showing? Measured by showing a stand-in card for
// a moment (and putting things back) in the same frame, so nothing flashes on screen.
function roomForWatch() {
  let top;
  if (!continueEl.hidden) top = dockStack.getBoundingClientRect().top;
  else {
    const kids = [...continueRow.children];
    continueEl.hidden = false;
    continueRow.replaceChildren(watchCard(WATCH_SERVICES[0], { url: '#', title: ' ', position: 1, duration: 2, updatedAt: Date.now() }));
    top = dockStack.getBoundingClientRect().top;
    continueRow.replaceChildren(...kids);
    continueEl.hidden = true;
  }
  return widgets.fitsAbove(top - 14); // same 14px gap as getBounds
}

function watchCard(svc, rec) {
  const pct = rec.position / rec.duration;
  const card = document.createElement('a');
  card.className = 'watch-card';
  card.dataset.key = svc.id;
  card.href = rec.url;
  card.title = `Continue ${rec.title}${episodeLabel(rec) ? ' — ' + episodeLabel(rec) : ''}${rec.episodeTitle ? ': ' + rec.episodeTitle : ''}`;

  const thumb = document.createElement('div');
  thumb.className = 'wc-thumb';
  const play = '<svg class="wc-play" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  if (rec.poster) {
    const img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.src = rec.poster;
    img.onerror = () => { thumb.innerHTML = play; };
    thumb.append(img);
  } else {
    thumb.innerHTML = play;
  }

  const body = document.createElement('div');
  body.className = 'wc-body';
  const service = document.createElement('div');
  service.className = 'wc-service';
  const badge = document.createElement('span');
  badge.className = 'wc-badge';
  badge.style.background = svc.color;
  const icon = serviceIcon(svc);
  if (icon) { const i = document.createElement('img'); i.alt = ''; i.src = icon; badge.append(i); }
  else badge.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true"><path fill="#fff" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  service.append(badge, document.createTextNode(svc.name));

  const title = document.createElement('div');
  title.className = 'wc-title';
  title.textContent = rec.title;
  const ep = document.createElement('div');
  ep.className = 'wc-ep';
  ep.textContent = [episodeLabel(rec) || rec.sub, timeLeft(rec.duration - rec.position)].filter(Boolean).join(' · ');
  const bar = document.createElement('div');
  bar.className = 'wc-bar';
  bar.innerHTML = `<span style="width:${(pct * 100).toFixed(1)}%"></span>`;
  body.append(service, title, ep, bar);

  const x = document.createElement('button');
  x.className = 'wc-x';
  x.type = 'button';
  x.setAttribute('aria-label', 'Dismiss');
  x.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  x.addEventListener('click', async (e) => {
    e.preventDefault(); e.stopPropagation();
    card.style.pointerEvents = 'none';
    await exit(card);
    await store.set({ [watchKey(svc.id)]: { ...rec, dismissedAt: Date.now() } });
    renderContinue();
  });

  card.append(thumb, body, x);
  return card;
}

/* ============================ search ============================ */

const searchEl = $('#search');
let tabEngine = null;
const searchUI = createSearch({
  root: searchEl,
  // Apps from every mode, the current mode's first, without duplicates.
  getApps: () => {
    const seen = new Set();
    const order = [profile(), ...state.profiles.filter((p) => p !== profile())];
    return order.flatMap((p) => p.apps).filter((a) => (seen.has(a.url) ? false : seen.add(a.url)));
  },
  iconFor: (a) => iconSrc(a),
  // With "Remember last service" off, a pick in the bar lasts for this tab only.
  getEngine: () => tabEngine || state?.settings?.searchEngine || 'google',
  setEngine: (id) => { if (state.settings.searchRemember === false) tabEngine = id; else { tabEngine = null; state.settings.searchEngine = id; save(); } },
  getOptions: () => ({
    apps: state?.settings?.searchApps !== false,
    newTab: !!state?.settings?.searchNewTab,
    anywhere: state?.settings?.searchAnywhere !== false,
    hints: state?.settings?.searchHints !== false,
    customEngine: state?.settings?.customEngine,
  }),
});
function applySearchOn() {
  const hide = !searchShown(); // per mode
  if (searchEl.hidden === hide) return;
  flip(() => [searchEl, continueEl], () => { searchEl.hidden = hide; }, { enter: booted });
}

/* ============================ widgets ============================ */

const widgetLayer = $('#widgetLayer');
// Edge stacks stop just above the bar and the Keep watching cards.
function updateWidgetBounds() {
  const top = dockStack.getBoundingClientRect().top;
  widgetLayer.style.setProperty('--w-bottom', Math.max(120, innerHeight - top + 14) + 'px');
  if (state) widgets.render(); // the grid ends just above the bar
}
addEventListener('resize', updateWidgetBounds);
new ResizeObserver(updateWidgetBounds).observe(dockStack);
// Opening a tab: the widgets are placed once, with everything around them ready, then fade in.
let widgetsShown = false;
function showWidgetsFirst() {
  if (widgetsShown) return;
  widgetsShown = true;
  updateWidgetBounds(); // measures the bar and Keep watching, then lays the widgets out
  requestAnimationFrame(() => {
    widgetLayer.classList.add('w-enter');
    widgetLayer.classList.remove('w-hold');
    setTimeout(() => widgetLayer.classList.remove('w-enter'), 600);
  });
}
const widgets = createWidgetLayer({
  layer: widgetLayer,
  getList: () => (profile().widgets = profile().widgets || []),
  save,
  getSettings: () => state.settings,
  apps: { all: () => profile().apps, onBar: barApps, icon: iconSrc, changed: () => renderDock() },
  ambient: {
    get: () => ({ sound: ambientUI.sound, volume: ambientUI.volume }),
    setSound: (s) => { ambientUI.setSound(s); state.settings.ambientSound = s; save(); syncSoundBtn(); },
    setVolume: (v) => { ambientUI.setVolume(v); state.settings.ambientVol = v; save(); },
  },
  // The other modes, for a widget's right-click "Move to …".
  modes: {
    others: () => (modesOn() ? state.profiles.filter((p) => p.id !== state.activeProfile).map((p) => ({ id: p.id, name: p.name })) : []),
    listOf: (id) => { const p = state.profiles.find((x) => x.id === id); return p ? (p.widgets = p.widgets || []) : null; },
  },
  // Imaginary rounded rectangle: under the mode switcher, above the Keep watching cards and bar.
  // Left and right edges line up with the mode switcher and the night button.
  // { noWatch: true } measures as if Keep watching were off (hidden for a moment in the same
  // frame, so nothing flashes): the widget limit never counts its space.
  getBounds: ({ noWatch = false } = {}) => {
    const topEl = $('#profiles').hidden ? $('#nightBtn') : $('#profiles');
    const right = $('#nightBtn').getBoundingClientRect().right || innerWidth - 16;
    const left = $('#profiles').hidden ? innerWidth - right : $('#profiles').getBoundingClientRect().left;
    return {
      left,
      right,
      top: topEl.getBoundingClientRect().bottom + 14,
      bottom: (noWatch ? dockTopWithoutWatch() : dockStack.getBoundingClientRect().top) - 14,
    };
  },
});

/* ============================ command palette & shortcuts ============================ */

const scDlg = $('#shortcutsDialog');
function openShortcuts() {
  if (scDlg.open) return;
  if (sdlg.open) closeSettings();
  closeMenu();
  scDlg.showModal();
  requestAnimationFrame(() => genieIn(scDlg, { duration: 360 }));
}
$('#shortcutsClose').addEventListener('click', () => scDlg.close());
scDlg.addEventListener('pointerdown', (e) => { if (e.target === scDlg) scDlg.close(); });

function ensureWidget(type) {
  const p = profile();
  p.widgets = p.widgets || [];
  let w = p.widgets.find((x) => x.type === type);
  if (!w) {
    const def = WIDGET_TYPES[type];
    if (!def) return null;
    w = { id: uid(), type, size: def.size || '2x2', order: p.widgets.length, data: def.create ? def.create() : {} };
    p.widgets.push(w);
    if (state.settings.widgetsShown === false) { state.settings.widgetsShown = true; applyWidgetsShown(); }
  }
  return w;
}

async function runQuickCapture(qc) {
  if (qc.kind === 'calc') {
    try { await navigator.clipboard.writeText(qc.value); } catch { /* ignore */ }
    return;
  }
  if (qc.kind === 'task') {
    const w = ensureWidget('todo');
    if (!w) return;
    w.data.items = w.data.items || [];
    const dueTag = [qc.due, qc.time].filter(Boolean).join(' ');
    w.data.items.unshift({ id: uid(), text: dueTag ? `${qc.text} (${dueTag})` : qc.text, done: false });
    save(); widgets.reset();
    return;
  }
  if (qc.kind === 'note') {
    const got = await store.get('notes');
    const bag = got.notes && Array.isArray(got.notes.list) ? got.notes : { list: [] };
    bag.list.unshift({ id: 'n_' + uid(), title: '', body: String(qc.text || ''), star: false, created: Date.now(), updated: Date.now() });
    await store.set({ notes: bag });
    return;
  }
  if (qc.kind === 'habit') {
    const w = ensureWidget('habits');
    if (!w) return;
    w.data.items = w.data.items || [];
    w.data.items.push({ id: uid(), name: qc.name, days: {} });
    save(); widgets.reset();
    return;
  }
  if (qc.kind === 'focus') {
    const w = ensureWidget('focus');
    if (!w) return;
    w.data.day = dayKeyOf(new Date());
    w.data.text = qc.text;
    save(); widgets.reset();
    return;
  }
  if (qc.kind === 'goal') {
    const w = ensureWidget('goals');
    if (!w) return;
    w.data.items = w.data.items || [];
    w.data.items.unshift({ id: uid(), title: qc.title, category: 'Quick', now: 0, target: qc.target, unit: qc.unit || '', since: Date.now(), due: 0, milestones: [25, 50, 75, 100] });
    save(); widgets.reset();
    return;
  }
  if (qc.kind === 'sound') {
    state.settings.ambientSound = qc.sound;
    ambientUI.setSound(qc.sound);
    save(); syncSoundBtn();
    return;
  }
  if (qc.kind === 'preset') {
    applyPresetById(qc.name);
    return;
  }
  if (qc.kind === 'stash') {
    const w = ensureWidget('tabstash');
    if (!w || !globalThis.chrome?.tabs?.query) return;
    try {
      w.data.workspaces = w.data.workspaces || [];
      const all = await chrome.tabs.query({ currentWindow: true });
      const [cur] = await chrome.tabs.query({ active: true, currentWindow: true });
      const others = all.filter((t) => t.id !== cur?.id && t.url && /^(https?:|file:)/i.test(t.url));
      if (!others.length) return;
      w.data.workspaces.unshift({
        id: uid(),
        name: qc.name,
        at: Date.now(),
        tabs: others.map((t) => ({ id: uid(), title: t.title || t.url, url: t.url, favIconUrl: t.favIconUrl || '' })),
      });
      if (w.data.workspaces.length > 25) w.data.workspaces.length = 25;
      save(); widgets.reset();
    } catch { /* tabs API unavailable */ }
  }
}

const palette = createCommandPalette({
  dialog: $('#paletteDialog'), input: $('#palInput'), list: $('#palList'),
  getQuickActions: (q) => {
    // ;snippet trigger search in Ctrl+K Spotlight
    if (q.startsWith(';')) {
      const term = q.slice(1).trim().toLowerCase();
      const all = [
        ...(profile().widgets || []).filter((w) => w.type === 'snippets').flatMap((w) => w.data?.items || []),
        ...STARTER_SNIPPETS,
      ];
      const seen = new Set();
      return all
        .filter((s) => {
          if (!s?.key || seen.has(s.key)) return false;
          seen.add(s.key);
          return !term || s.key.toLowerCase().includes(term) || String(s.title || '').toLowerCase().includes(term);
        })
        .slice(0, 6)
        .map((s) => ({
          title: `;${s.key} — ${s.title}`,
          hint: String(s.body || '').replace(/\s+/g, ' ').slice(0, 64),
          group: 'Snippet',
          keys: 'Copy',
          quick: true,
          run: () => { navigator.clipboard?.writeText(s.body).catch(() => {}); },
        }));
    }
    const qc = parseQuickCapture(q);
    if (!qc) return [];
    const map = {
      calc: { title: `= ${qc.value}`, hint: `${qc.expr} · Enter copies result`, group: 'Calculator', keys: 'Copy' },
      task: { title: `Add task: ${qc.text}`, hint: [qc.due, qc.time].filter(Boolean).join(' ') || 'Routes to To-do widget', group: 'Quick capture', keys: '→ To-do' },
      note: { title: `Save note: ${qc.text.slice(0, 48)}`, hint: 'Saves directly to Plus Tab Notes', group: 'Quick capture', keys: '→ Notes' },
      stash: { title: `Save window tabs → “${qc.name}”`, hint: 'Creates a named Tab Workspace snapshot', group: 'Workspaces', keys: '→ Tabs' },
      habit: { title: `Add habit: ${qc.name}`, hint: 'Routes to Habits widget', group: 'Quick capture', keys: '→ Habits' },
      focus: { title: `Set today’s focus: ${qc.text}`, hint: 'Updates Daily focus & Mission Control', group: 'Quick capture', keys: '→ Focus' },
      goal: { title: `Add goal: ${qc.title} (${qc.target}${qc.unit ? ' ' + qc.unit : ''})`, hint: 'Routes to Goals widget', group: 'Quick capture', keys: '→ Goals' },
      sound: { title: `Ambient sound: ${qc.sound}`, hint: 'Procedural Web Audio synthesizer', group: 'Audio', keys: 'Audio' },
      preset: { title: `Apply preset: ${qc.name}`, hint: 'Switches wallpaper, theme, clock & widgets', group: 'Presets', keys: 'Preset' },
    };
    const meta = map[qc.kind];
    return meta ? [{ ...meta, quick: true, run: () => runQuickCapture(qc) }] : [];
  },
  getCommands: () => {
    const cmds = [
      { title: 'Open Notes', hint: 'Quick notes and lists', group: 'Apps', run: () => openNotes() },
      { title: 'Accent: Dynamic (Match wallpaper)', hint: 'Auto-extracts vivid accent from your wallpaper', group: 'Appearance', run: () => { state.settings.accent = 'auto'; save(); applyTypeStyle(); if (sdlg.open) settingsUI.refresh(); } },
      { title: 'Open Daily Review', hint: 'Summarize today & set tomorrow’s focus', group: 'Focus', keys: 'Alt+R', run: () => openDailyReview() },
      { title: 'Add an app', hint: 'Pin a link to the bar', group: 'Apps', run: () => openAddSheet('apps') },
      { title: 'Add a widget', hint: 'Mission Control, Goals, Flashcards & more', group: 'Widgets', run: () => openAddSheet('widgets') },
      { title: 'Enter Session Focus Mode', hint: 'Zen + Rain audio + Pomodoro', group: 'Focus', run: () => { setZen(true); ambientUI.setSound('rain'); state.settings.ambientSound = 'rain'; save(); syncSoundBtn(); } },
      { title: zenOn ? 'Exit Zen mode' : 'Enter Zen mode', hint: 'Just the wallpaper and the clock', group: 'View', keys: 'Z', run: () => setZen(!zenOn) },
      { title: 'Toggle night mode', hint: 'Dim the page for late nights', group: 'View', run: () => toggleNight() },
      { title: state.settings.widgetsShown === false ? 'Show widgets' : 'Hide widgets', group: 'View', run: toggleWidgets },
      { title: state.settings.clockLiquid !== false ? 'Clock: Switch to Solid' : 'Clock: Switch to Liquid Glass', hint: 'iOS 26 glass numerals', group: 'Clock', run: () => { state.settings.clockLiquid = state.settings.clockLiquid === false; save(); applyTypeStyle(); } },
      { title: ambientUI.sound === 'off' ? 'Ambient: Play Soft Rain' : 'Ambient: Mute Sound', group: 'Audio', run: () => $('#soundBtn')?.click() },
      { title: 'Ambient: Brown Noise', group: 'Audio', run: () => { ambientUI.setSound('brown'); state.settings.ambientSound = 'brown'; save(); syncSoundBtn(); } },
      { title: 'Ambient: Mountain Wind', group: 'Audio', run: () => { ambientUI.setSound('wind'); state.settings.ambientSound = 'wind'; save(); syncSoundBtn(); } },
      { title: 'Ambient: Warm Drone', group: 'Audio', run: () => { ambientUI.setSound('drone'); state.settings.ambientSound = 'drone'; save(); syncSoundBtn(); } },
      { title: 'Copy layout share code', hint: 'Export PT1:… code to clipboard', group: 'Presets', run: async () => { try { await navigator.clipboard.writeText(encodeShareCode(profile(), state.settings)); } catch { openSettings('presets'); } } },
      { title: 'Reset to default style', hint: 'Refresh wallpaper, clock & look (keeps your apps/data)', group: 'Settings', run: () => resetToDefaultStyle() },
      { title: 'Open Settings', group: 'Settings', run: () => openSettings() },
      { title: 'Presets & Share codes', hint: 'Calm, Student, Deep Work, Creator, Minimal', group: 'Settings', run: () => openSettings('presets') },
      { title: 'Wallpaper settings', hint: 'Picture, dim, blur, daily shuffle', group: 'Settings', run: () => openSettings('wallpaper') },
      { title: 'Clock settings', hint: 'Fade, Liquid Glass, typeface, size, colour', group: 'Settings', run: () => openSettings('clock') },
      { title: 'Appearance & Ambient settings', hint: 'Particles, sound, parallax, Genie, CSS', group: 'Settings', run: () => openSettings('appearance') },
      { title: 'Search settings', hint: 'Engine, bangs, custom engine', group: 'Settings', run: () => openSettings('search') },
      { title: 'Backup and restore', group: 'Settings', run: () => openSettings('data') },
      { title: 'Keyboard shortcuts', group: 'Help', keys: '?', run: openShortcuts },
    ];
    for (const pr of PRESETS) {
      cmds.push({ title: `Preset: ${pr.emoji} ${pr.name}`, hint: pr.description, group: 'Presets', run: () => applyPresetById(pr.id) });
    }
    // Tab Workspaces directly searchable/restorable from Ctrl+K
    for (const w of profile().widgets || []) {
      if (w.type !== 'tabstash') continue;
      for (const ws of w.data?.workspaces || []) {
        cmds.push({
          title: `Open workspace: ${ws.name}`,
          hint: `${(ws.tabs || []).length} tabs`,
          group: 'Workspaces',
          run: () => {
            for (const t of ws.tabs || []) {
              if (!t?.url || !/^(https?:|file:)/i.test(t.url)) continue;
              if (globalThis.chrome?.tabs?.create) chrome.tabs.create({ url: t.url }).catch(() => {});
              else window.open(t.url, '_blank', 'noopener');
            }
          },
        });
      }
    }
    if (modesOn()) {
      for (const p of state.profiles) if (p.id !== state.activeProfile) cmds.push({ title: `Switch to ${p.name}`, hint: 'Mode', group: 'Modes', run: () => switchMode(p.id) });
    }
    return cmds;
  },
});

// Page-wide keys: Ctrl/Cmd+K (palette), Z (Zen), ? (shortcuts), Esc (leave Zen).
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;
  const notesOpen = !!document.querySelector('.notes-overlay:not([hidden])');
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    if (notesOpen || document.querySelector('dialog[open]:not(#paletteDialog)') || !$('#engineOverlay').hidden) return;
    e.preventDefault();
    palette.toggle();
    return;
  }
  if (e.key === 'Escape' && zenOn) { e.preventDefault(); setZen(false); return; }
  // Personalized Alt+* quick launcher shortcuts (Alt+1..5 modes, P promo, S sound, N notes, W widgets, R review)
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    const k = e.key.toLowerCase();
    if (/^[1-5]$/.test(k) && modesOn()) {
      const target = state.profiles[Number(k) - 1];
      if (target) { e.preventDefault(); switchMode(target.id); return; }
    }
    if (k === 's') { e.preventDefault(); $('#soundBtn')?.click(); return; }
    if (k === 'w') { e.preventDefault(); toggleWidgets(); return; }
    if (k === 'n') { e.preventDefault(); openNotes(); return; }
    if (k === 'r') { e.preventDefault(); openDailyReview(); return; }
    if (k === 'p') {
      const goBtn = document.querySelector('.widget.type-pomodoro .pm-go');
      if (goBtn) { e.preventDefault(); goBtn.click(); return; }
    }
  }
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if (e.ctrlKey || e.metaKey || e.altKey || typing) return;
  if (notesOpen || document.querySelector('dialog[open]') || !$('#menu').hidden || !$('#engineOverlay').hidden) return;
  if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); setZen(!zenOn); }
  else if (e.key === '?') { e.preventDefault(); openShortcuts(); }
});

/* ============================ boot ============================ */

// Look again when you come back to the tab (e.g. after opening Gmail).
document.addEventListener('visibilitychange', () => { if (!document.hidden && state) addGoogleFolder(); });
// The first time Gmail accounts are found on this browser, a "Gmail accounts" widget is added
// for them (once; remove it and it stays gone, and it's always in + → Widgets).
async function addGoogleFolder() {
  if (state.gaccAdded) return;
  const list = await loadGoogleAccounts().catch(() => []);
  if (!list.length) return; // not signed in to Gmail yet: try again later
  state.gaccAdded = true;
  save();
  if (!state.profiles.some((p) => (p.widgets || []).some((w) => w.type === 'gaccounts'))) {
    if (state.settings.widgetsShown === false) { state.settings.widgetsShown = true; applyWidgetsShown(); }
    widgets.add('gaccounts');
  }
}

/* ---------- "A new version is out" (js/updates.js) ---------- */
let appVersion = '', updateFound = null, updateHint = 'Checks for a new version once a day', updateFolder = '';
folderName().then((n) => { updateFolder = n; }).catch(() => {});
currentVersion().then((v) => { appVersion = v; });
function hideUpdate() {
  const el = $('#updNote');
  if (!el) return;
  el.classList.remove('in');
  setTimeout(() => el.remove(), 300);
}
const X_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
const NOTE_SUB = (inPlace) => (inPlace
  ? 'Installs in a few seconds. Your settings, notes and wallpapers stay.'
  : 'Download it, unzip it over your Plus Tab folder, then press ↻ on the extensions page.');

/** The update card: BetterTab's icon, the version change, a progress bar while it installs. */
async function showUpdate({ again = false } = {}) {
  if (state.settings.updateCheck === false) return;
  const rel = again ? updateFound : await checkForUpdate().catch(() => null);
  if (!rel) return;
  updateFound = rel;
  $('#updNote')?.remove();
  const el = document.createElement('div');
  el.id = 'updNote';
  el.className = 'upd-note';
  el.setAttribute('role', 'status');
  const inPlace = canUpdateInPlace();
  el.innerHTML = `
    <div class="upd-top">
      <img class="upd-logo" src="assets/icon48.png" alt="">
      <div class="upd-titles"><span class="upd-kicker">Update available</span><b class="upd-title"></b><span class="upd-ver"></span></div>
      <button type="button" class="upd-x" aria-label="Dismiss until the next version" title="Dismiss until the next version">${X_ICON}</button>
    </div>
    <p class="upd-sub"></p>
    <div class="upd-bar" hidden><span></span></div>
    <div class="upd-btns">${inPlace ? '<button type="button" class="upd-btn primary wide" data-k="go">Update now</button>' : ''}<a class="upd-btn" target="_blank" rel="noopener" data-k="notes">What’s new</a><a class="upd-btn${inPlace ? '' : ' primary'}" target="_blank" rel="noopener" data-k="dl">Download</a></div>`;
  el.querySelector('.upd-title').textContent = `Plus Tab ${rel.version}`;
  el.querySelector('.upd-ver').textContent = appVersion ? `You have ${appVersion}` : '';
  el.querySelector('.upd-sub').textContent = NOTE_SUB(inPlace);
  el.querySelector('[data-k="notes"]').href = rel.notes;
  el.querySelector('[data-k="dl"]').href = rel.download;
  el.querySelector('[data-k="go"]')?.addEventListener('click', (e) => runUpdate(rel, el, e.currentTarget));
  el.querySelector('.upd-x').addEventListener('click', () => { dismissUpdate(rel.version); hideUpdate(); });
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
}

// Before the folder picker opens (first time only): say exactly which folder to choose.
const askForFolder = () => uiConfirm({
  title: 'Choose your Plus Tab folder',
  message: 'Next, pick the folder Plus Tab is installed in: the one you chose with “Load unpacked”, with manifest.json inside. Then allow Plus Tab to edit it.\n\nNot sure where it is? Open chrome://extensions, click Details on Plus Tab and look at “Loaded from”.',
  confirmLabel: 'Choose folder',
});

// "Update now" (js/updater.js): writes the new release into the BetterTab folder, then reloads.
async function runUpdate(rel, note, btn) {
  const sub = note?.querySelector('.upd-sub'), bar = note?.querySelector('.upd-bar');
  const say = (t, bad = false) => { if (sub) { sub.textContent = t; sub.classList.toggle('upd-err', bad); } else if (bad) uiAlert({ title: 'Couldn’t update', message: t }); };
  const progress = (f) => {
    if (!bar) return;
    bar.hidden = f == null;
    if (f != null) bar.firstElementChild.style.width = `${Math.round(f * 100)}%`;
  };
  if (btn) { btn.disabled = true; btn.textContent = 'Updating…'; }
  note?.classList.add('busy');
  try {
    await installUpdate(rel, (t, f) => { say(t); progress(f); }, { beforePick: askForFolder });
    note?.classList.add('done');
  } catch (e) {
    note?.classList.remove('busy');
    progress(null);
    if (btn) { btn.disabled = false; btn.textContent = 'Update now'; }
    if (e?.name === 'AbortError') { say(NOTE_SUB(true)); return; } // closed the folder picker
    say(`${e?.message || 'The update didn’t finish.'} You can also use Download.`, true);
  }
}
// After an update: a short confirmation on the next new tab.
async function sayUpdated() {
  const v = (await store.get(JUST_UPDATED))[JUST_UPDATED];
  if (!v) return;
  store.remove(JUST_UPDATED);
  if (v !== appVersion && v !== (await currentVersion())) return; // didn't take (e.g. not reloaded from that folder)
  const el = document.createElement('div');
  el.className = 'upd-note upd-done';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="upd-top"><img class="upd-logo" src="assets/icon48.png" alt=""><div class="upd-titles"><span class="upd-kicker upd-ok">Updated</span><b class="upd-title"></b><span class="upd-ver">Your settings, notes and wallpapers are all here.</span></div></div>`;
  el.querySelector('.upd-title').textContent = `Plus Tab ${v}`;
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 5000);
}

async function boot() {
  store.remove('watch:youtube'); // Keep watching no longer supports YouTube
  store.remove('gacc:seen');     // the old Gmail-page account list (accounts now come from Gmail's feed)
  const got = await store.get('state');
  const firstNotes = !got.state?.notesAdded; // Notes was just added to the bar: keep that
  state = normalize(got.state?.profiles ? got.state : freshState());
  if (state !== got.state || firstNotes) await store.set({ state });
  // Load only the active mode's icons first for faster Time-to-First-Paint; warm others when idle.
  const activeApps = profile().apps || [];
  loadIcons(activeApps).catch(() => {});
  document.body.dataset.mode = state.activeProfile;
  applyTypeStyle();
  initSettings();
  applyWallpaper();
  applyNight();
  applyWidgetsShown();
  applySearchOn(); searchUI.refresh();
  tick();
  renderProfiles();
  await renderDock();
  // The widgets' area ends above the bar and Keep watching: lay them out once those are drawn.
  await renderContinue().catch(() => {});
  showWidgetsFirst();
  initGenieHover();
  refreshWeather();
  addGoogleFolder();
  const warmRest = () => {
    const otherApps = state.profiles.filter((p) => p.id !== state.activeProfile).flatMap((p) => p.apps || []);
    if (otherApps.length) loadIcons(otherApps).catch(() => {});
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warmRest, { timeout: 2500 });
  else setTimeout(warmRest, 800);
  setTimeout(showClockFirst, 1500); // a wallpaper that never loads still gets its clock
  setTimeout(showWidgetsFirst, 1500); // and widgets show even if something above got stuck
  setTimeout(() => showUpdate(), 1500); // after the page has settled
  setTimeout(() => sayUpdated(), 900);

  setTimeout(() => { booted = true; }, 600);
  // Notes opens from its tile, search or a folder via #notes.
  const notesFromHash = () => {
    if (location.hash !== '#notes') return;
    history.replaceState(null, '', location.pathname + location.search);
    openNotes();
  };
  addEventListener('hashchange', notesFromHash);
  notesFromHash();
  // Keep several open tabs in sync, and pick up Prime Video progress live.
  store.onChange(async (changes) => {
    if (Object.keys(changes).some((k) => k.startsWith('watch:') && k !== 'watch:netflix-art')) renderContinue();
    if (!changes.state) return;
    // Skip the echo of this tab's own save (and any write identical to what's already showing).
    try { if (changes.state.newValue && JSON.stringify(changes.state.newValue) === JSON.stringify(state)) return; } catch { /* apply it */ }
    const fresh = (await store.get('state')).state;
    if (!fresh) return;
    state = normalize(fresh);
    applyTypeStyle();
    renderContinue();
    refreshWeather();
    applyWallpaper();
    syncAdvanced();
    if (sdlg.open) settingsUI.refresh();
    document.body.dataset.mode = state.activeProfile;
    iconCache.clear();
    applyNight();
    applyWidgetsShown();
    applySearchOn();
    searchUI.refresh();
    renderProfiles();
    if (!document.activeElement?.closest?.('.widget')) widgets.reset();
    if (!document.querySelector('dialog[open]')) renderDock();
    loadIcons(state.profiles.flatMap((p) => p.apps)); // folders in other spots catch up too
  });
}
// If BetterTab can't start (saved data damaged in some unexpected way), show a way out instead of
// a blank new tab: save a copy of what's there, or start fresh. Notes and wallpapers are kept.
function showRecovery(err) {
  note('BetterTab could not start', err);
  if (document.getElementById('btRecover')) return;
  const box = document.createElement('div');
  box.id = 'btRecover';
  box.className = 'bt-recover';
  box.innerHTML = `<div class="bt-recover-card" role="alertdialog" aria-labelledby="btRecoverTitle">
      <h2 id="btRecoverTitle">Plus Tab couldn’t start</h2>
      <p>Your saved setup looks damaged. You can keep a copy of it, then start fresh. Your notes and wallpapers stay.</p>
      <div class="bt-recover-btns"><button type="button" data-k="save">Save a copy</button><button type="button" class="primary" data-k="fresh">Start fresh</button></div>
    </div>`;
  box.querySelector('[data-k="save"]').addEventListener('click', async () => {
    const all = await store.getAll().catch(() => ({}));
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify(all, null, 1)], { type: 'application/json' }));
    a.href = url;
    a.download = 'plus-tab-damaged-setup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  box.querySelector('[data-k="fresh"]').addEventListener('click', async () => {
    const old = (await store.get('state').catch(() => ({}))).state;
    await store.set({ 'broken:state': old ?? null, state: freshState() });
    location.reload();
  });
  document.body.append(box);
}

boot().catch(showRecovery);

// Sync Focus Shield settings to storage for the content script.
function syncFocusShield() {
  const sites = String(state?.settings?.focusSites || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  store.set({ 'focus:enabled': state?.settings?.focusShieldOn !== false, 'focus:sites': sites }).catch(() => {});
}

// Wallpaper Mood Rules: adapt built-in wallpaper to time of day & weather.
let lastWeatherInfo = null;
function applyMoodWallpaper() {
  if (!state?.settings?.wallMoodAuto) return;
  const h = new Date().getHours();
  const isNight = h >= 19 || h < 6;
  const code = lastWeatherInfo?.code;
  const want = (code === 45 || code === 48) ? 'mist' : isNight ? 'dusk' : 'glen';
  if (profile().wallpaper !== want) {
    stashClock();
    profile().wallpaper = want;
    applyWallpaper(null, { rise: true });
  }
}

// Daily Shutdown / Review modal card summarizing today across widgets.
function openDailyReview() {
  if (document.getElementById('drOverlay')) return;
  const list = profile().widgets || [];
  const today = dayKeyOf(new Date());
  const tasksDone = list.filter((w) => w.type === 'todo').reduce((n, w) => n + (w.data?.items || []).filter((i) => i.done).length, 0);
  const habitsDone = list.filter((w) => w.type === 'habits').reduce((n, w) => n + (w.data?.items || []).filter((i) => i.days?.[today]).length, 0);
  const pomoDone = list.filter((w) => w.type === 'pomodoro').reduce((n, w) => n + (w.data?.day === today ? (w.data?.today || 0) : 0), 0);
  const cardsDone = list.filter((w) => w.type === 'flashcards').reduce((n, w) => n + (w.data?.day === today ? (w.data?.reviewed || 0) : 0), 0);

  const ov = document.createElement('div');
  ov.id = 'drOverlay';
  ov.className = 'dr-overlay';
  ov.innerHTML = `<div class="dr-card" role="dialog" aria-modal="true" aria-label="Daily Review">
    <div class="dr-kicker">DAILY SHUTDOWN</div>
    <h2>Today’s wrap-up</h2>
    <div class="dr-stats">
      <div><b>${tasksDone}</b><span>Tasks done</span></div>
      <div><b>${habitsDone}</b><span>Habits hit</span></div>
      <div><b>${pomoDone}</b><span>Pomodoros</span></div>
      <div><b>${cardsDone}</b><span>Cards reviewed</span></div>
    </div>
    <label class="dr-next">One focus for tomorrow<input type="text" id="drNextIn" maxlength="120" placeholder="What matters most tomorrow?"></label>
    <div class="dr-btns">
      <button type="button" class="btn sm ghost" id="drClose">Close</button>
      <button type="button" class="btn sm primary" id="drSave">Save &amp; finish</button>
    </div>
  </div>`;
  const close = () => {
    store.set({ 'dr:lastDay': today }).catch(() => {});
    ov.remove();
  };
  ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
  ov.querySelector('#drClose').addEventListener('click', close);
  const onEsc = (e) => { if (e.key === 'Escape') { removeEventListener('keydown', onEsc); close(); } };
  addEventListener('keydown', onEsc);
  ov.querySelector('#drSave').addEventListener('click', () => {
    const val = ov.querySelector('#drNextIn').value.trim();
    if (val) {
      const fw = ensureWidget('focus');
      if (fw) { fw.data.text = val; fw.data.day = today; save(); widgets.reset(); }
    }
    store.set({ 'dr:lastDay': today }).catch(() => {});
    close();
  });
  document.body.append(ov);
  requestAnimationFrame(() => ov.querySelector('#drNextIn')?.focus());
}

// Check auto-mode schedule & sync Focus Shield once after boot settles (never auto-pops Daily Review).
setTimeout(() => {
  if (!state) return;
  syncFocusShield();
  applyMoodWallpaper();
  if (state.settings.modeSchedOn && modesOn()) {
    const inWork = isNightBetween(new Date(), state.settings.workStart || '09:00', state.settings.workEnd || '18:00');
    const want = inWork ? 'work' : 'chill';
    if (state.profiles.some((p) => p.id === want) && state.activeProfile !== want) switchMode(want);
  }
}, 2200);

// Zero-shake, 120fps Apple Dock wave:
// Uses layout coordinates (offsetLeft) immune to active transforms, no discontinuous
// focusIdx jump, and no horizontal overflow feedback loop — stays silky even with 30+ apps.
(() => {
  const dockTrack = $('#track');
  if (!dockTrack) return;
  let raf = 0, inside = false, localX = null, trackLeft = 0, items = [];
  const RADIUS = 135;
  const MAX_SCALE = 0.24;
  const MAX_LIFT = 11;

  const measureTiles = () => {
    trackLeft = dockTrack.getBoundingClientRect().left;
    const prev = new Map(items.map((it) => [it.el, it]));
    items = [...dockTrack.querySelectorAll('.tile')].map((el) => {
      const old = prev.get(el);
      return {
        el,
        // Pure layout center: unaffected by active scale/translate transforms!
        cx: el.offsetLeft + el.offsetWidth * 0.5,
        s: old ? old.s : 1,
        y: old ? old.y : 0,
      };
    });
  };

  new MutationObserver(() => {
    if (inside) measureTiles();
    else items = [];
  }).observe(dockTrack, { childList: true });

  const step = () => {
    raf = 0;
    if (reducedMotion() || state?.settings?.animMode === 'minimal') {
      dockTrack.classList.remove('dock-tracking');
      for (const it of items) { it.el.style.transform = ''; it.el.style.zIndex = ''; }
      return;
    }
    if (!items.length) measureTiles();
    const k = inside ? 0.34 : 0.24;
    let moving = false;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let ts = 1, ty = 0;
      if (inside && localX != null) {
        const ad = Math.abs(localX - it.cx);
        if (ad < RADIUS) {
          const wave = 0.5 * (1 + Math.cos((Math.PI * ad) / RADIUS));
          ts = 1 + wave * MAX_SCALE;
          ty = -wave * MAX_LIFT;
        }
      }
      it.s += (ts - it.s) * k;
      it.y += (ty - it.y) * k;
      if (Math.abs(it.s - ts) < 0.002 && Math.abs(it.y - ty) < 0.1) {
        it.s = ts; it.y = ty;
      } else {
        moving = true;
      }
      if (it.s <= 1.002 && Math.abs(it.y) < 0.1) {
        if (it.el.style.transform) { it.el.style.transform = ''; it.el.style.zIndex = ''; }
      } else {
        it.el.style.transform = `translate3d(0, ${it.y.toFixed(1)}px, 0) scale(${it.s.toFixed(3)})`;
        it.el.style.zIndex = String(10 + Math.round((it.s - 1) * 100));
      }
    }

    if (moving) raf = requestAnimationFrame(step);
    else if (!inside) dockTrack.classList.remove('dock-tracking');
  };

  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };

  dockTrack.addEventListener('pointerenter', (e) => {
    inside = true;
    dockTrack.classList.add('dock-tracking');
    measureTiles();
    localX = e.clientX - trackLeft + dockTrack.scrollLeft;
    kick();
  }, { passive: true });
  dockTrack.addEventListener('pointermove', (e) => {
    inside = true;
    localX = e.clientX - trackLeft + dockTrack.scrollLeft;
    kick();
  }, { passive: true });
  dockTrack.addEventListener('pointerleave', () => {
    inside = false;
    localX = null;
    kick();
  }, { passive: true });
  dockTrack.addEventListener('scroll', () => {
    // Only adjust localX cheaply from scrollLeft — never re-read transformed rects!
    if (inside) kick();
  }, { passive: true });
  addEventListener('resize', () => { items = []; }, { passive: true });
})();
