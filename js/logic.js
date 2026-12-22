// Small pure helpers shared by widgets, the command palette and settings.
// No DOM in here, so tests/selfcheck.mjs can import it in Node.

/* ---------- calculator ---------- */

/** Evaluate a small arithmetic expression (+ - * / ^ % parentheses). Throws with a short reason when it can't. */
export function calcEvaluate(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Type a sum');
  let src = input.trim()
    .replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-').replace(/,/g, '');
  if (src.length > 160) throw new Error('Too long');
  const opens = (src.match(/\(/g) || []).length, closes = (src.match(/\)/g) || []).length;
  if (opens > closes) src += ')'.repeat(opens - closes); // "2*(3+4" still works
  let i = 0;
  const skip = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  function expr() {
    let v = term();
    for (;;) {
      skip();
      const c = src[i];
      if (c === '+' || c === '-') { i++; const r = term(); v = c === '+' ? v + r : v - r; }
      else return v;
    }
  }
  function term() {
    let v = unary();
    for (;;) {
      skip();
      const c = src[i];
      if (c === '*' || c === '/') {
        i++;
        const r = unary();
        if (c === '/') { if (r === 0) throw new Error('Cannot divide by zero'); v = v / r; }
        else v = v * r;
      } else return v;
    }
  }
  function unary() {
    skip();
    if (src[i] === '+') { i++; return unary(); }
    if (src[i] === '-') { i++; return -unary(); }
    return power();
  }
  function power() {
    const base = postfix();
    skip();
    if (src[i] === '^') {
      i++;
      const r = Math.pow(base, unary());
      if (!Number.isFinite(r)) throw new Error('Not a number');
      return r;
    }
    return base;
  }
  function postfix() {
    let v = primary();
    for (;;) {
      skip();
      if (src[i] === '%') { i++; v /= 100; } else return v;
    }
  }
  function primary() {
    skip();
    if (src[i] === '(') {
      i++;
      const v = expr();
      skip();
      if (src[i] !== ')') throw new Error('Missing )');
      i++;
      return v;
    }
    const m = /^(?:\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (!m) throw new Error('Check the sum');
    i += m[0].length;
    return parseFloat(m[0]);
  }
  const result = expr();
  skip();
  if (i < src.length) throw new Error('Check the sum');
  if (!Number.isFinite(result)) throw new Error('Not a number');
  const clean = Number(result.toPrecision(12));
  return Object.is(clean, -0) ? 0 : clean;
}

/** Print a calculator result without floating-point noise like 0.30000000000000004. */
export function calcFormat(n) {
  if (!Number.isFinite(n)) return 'Error';
  const a = Math.abs(n);
  if (a !== 0 && (a >= 1e12 || a < 1e-9)) return n.toExponential(6).replace(/\.?0+e/, 'e');
  return String(Number(n.toPrecision(12)));
}

/* ---------- dates & schedules ---------- */

export const dayKeyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "HH:MM" -> minutes since midnight, or null. */
export function parseHM(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const h = +m[1], min = +m[2];
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Is the local time of `date` inside the night window from → to? Handles windows past midnight (21:00 → 06:00). */
export function isNightBetween(date, from, to) {
  const a = parseHM(from), b = parseHM(to);
  if (a == null || b == null || a === b) return false; // same start and end: no scheduled night
  const now = date.getHours() * 60 + date.getMinutes();
  return a < b ? now >= a && now < b : now >= a || now < b;
}

/** Time left until `target` (ms timestamp). */
export function countdownTo(target, now = Date.now()) {
  let ms = Math.max(0, target - now);
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return { done: target - now <= 0, ms, days, hours, minutes, seconds };
}

/** Consecutive days ticked in `days` (a { 'YYYY-MM-DD': true } map), up to today (or yesterday if today isn't ticked yet). */
export function habitStreak(days, today = new Date()) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days?.[dayKeyOf(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days?.[dayKeyOf(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** How far through the year, month, week (Monday start) and day `date` is: 0..1 each. */
export function progressOf(date = new Date()) {
  const y = date.getFullYear(), mo = date.getMonth(), da = date.getDate();
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const yStart = new Date(y, 0, 1).getTime(), yEnd = new Date(y + 1, 0, 1).getTime();
  const mStart = new Date(y, mo, 1).getTime(), mEnd = new Date(y, mo + 1, 1).getTime();
  const wd = (date.getDay() + 6) % 7;
  const wStart = new Date(y, mo, da - wd).getTime();
  const dStart = new Date(y, mo, da).getTime();
  return {
    year: clamp((date.getTime() - yStart) / (yEnd - yStart)),
    month: clamp((date.getTime() - mStart) / (mEnd - mStart)),
    week: clamp((date.getTime() - wStart) / (7 * 86400000)),
    day: clamp((date.getTime() - dStart) / 86400000),
  };
}

/* ---------- command palette ---------- */

/** How well `text` matches what's typed: 0 = no match. Prefers exact, prefix, word starts, then letters in order. */
export function fuzzyScore(text, query) {
  const t = String(text || '').toLowerCase().trim(), q = String(query || '').toLowerCase().trim();
  if (!q) return 1;
  if (!t) return 0;
  if (t === q) return 100;
  const words = t.split(/[\s\-_./:]+/).filter(Boolean);
  if (t.startsWith(q)) return 90;
  if (words.some((w) => w === q)) return 86;
  if (words.some((w) => w.startsWith(q))) return 80;
  if (t.includes(q)) return 68;
  let ti = 0, score = 0, chars = 0;
  for (const ch of q) {
    if (ch === ' ') continue;
    const at = t.indexOf(ch, ti);
    if (at < 0) return 0;
    const start = at === 0 || /[\s\-_./:]/.test(t[at - 1]);
    score += 10 + (at === ti ? 7 : 0) + (start ? 8 : 0);
    chars++; ti = at + 1;
  }
  return Math.min(58, score / Math.max(1, chars) + 10);
}

/* ---------- daily notes (quotes) ---------- */

// Original short lines written for BetterTab: calm, no misattributed quotes.
export const QUOTES = [
  'Small steps, taken daily, quietly become the distance.',
  'You don’t need more hours. You need fewer open loops.',
  'Start before you feel ready; readiness follows motion.',
  'What you repeat, you become. Choose the repetition on purpose.',
  'One tab, one task. Attention is the rarest thing you own.',
  'Clarity comes from writing things down, not from thinking harder.',
  'The work you avoid is usually the work that matters most.',
  'Rest is part of the work, not a reward for finishing it.',
  'A calm mind makes faster decisions than a busy one.',
  'Progress hides in boring days.',
  'Doubt is loudest right before you begin.',
  'Do the next small thing well.',
  'Comparison is a tax on your attention. Stop paying it.',
  'You become the average of what you look at every day.',
  'Learn in public. Questions are cheaper than guesses.',
  'Discipline is remembering what you actually want.',
  'Slow is smooth, and smooth is fast.',
  'Make it easy to start and hard to quit.',
  'Your future self is watching what you do with this hour.',
  'Not everything urgent belongs to you.',
  'A good question opens more doors than a quick answer.',
  'The screen is a tool. Make it work for you.',
  'Energy follows curiosity. Follow both.',
  'Done is a decision, not a feeling.',
  'Keep the promise you made to yourself this morning.',
  'Read a little. Build a little. Rest a little.',
  'Depth beats speed. Go one layer deeper.',
  'You are allowed to do one thing at a time.',
  'Simplify until the next step is obvious.',
  'Curiosity is a muscle. Use it daily.',
  'The best system is the one you don’t have to think about.',
  'Make room for quiet; ideas arrive there.',
];

/** Which quote today shows: the date picks one, `offset` lets you shuffle through the rest. */
export function quoteIndex(date, len, offset = 0) {
  if (!len) return 0;
  const key = dayKeyOf(date);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (((h >>> 0) + offset) % len + len) % len;
}

/* ---------- goals & flashcards ---------- */

/**
 * How a goal is going. `since` and `due` are ms timestamps (due optional).
 * Returns the filled share, the share expected by now on a straight line, days left, and whether
 * you're on track (null when there's no deadline to judge by).
 */
export function goalPace({ now = 0, target = 0, since = 0, due = 0 } = {}, at = Date.now()) {
  const pct = target > 0 ? Math.min(1, Math.max(0, now / target)) : 0;
  const daysLeft = due ? Math.max(0, Math.ceil((due - at) / 86400000)) : null;
  const remaining = Math.max(0, target - now);
  const perDay = daysLeft && daysLeft > 0 ? remaining / daysLeft : null;
  if (!due || !since || due <= since || target <= 0) return { pct, expected: null, daysLeft, onTrack: null, remaining, perDay };
  const t = Math.min(1, Math.max(0, (at - since) / (due - since)));
  return { pct, expected: t, daysLeft, onTrack: pct + 0.001 >= t, remaining, perDay };
}

/* ---------- quick capture parser ---------- */

/**
 * Parse a quick-capture line from the command palette.
 * Supports:
 *   task <text> [today|tomorrow] [5pm|17:00]
 *   note <text>
 *   stash [workspace name]
 *   habit <name>
 *   focus <intention>
 *   goal <title> <target>
 *   sound <off|rain|brown|wind|drone>
 *   preset <name>
 *   = <math expression>  (or bare arithmetic like "24*7")
 * Returns null if the input doesn't look like a quick capture.
 */
export function parseQuickCapture(raw, now = new Date()) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const lower = s.toLowerCase();

  // Explicit math prefix "= ..." or bare arithmetic containing operators + digits
  if (s.startsWith('=')) {
    const expr = s.slice(1).trim();
    if (!expr) return null;
    try { return { kind: 'calc', expr, value: calcFormat(calcEvaluate(expr)) }; } catch { return null; }
  }
  if (/^[\d\s()+\-*/^%.×÷−,]+$/.test(s) && /\d/.test(s) && /[+\-*/^%×÷−]/.test(s)) {
    try { return { kind: 'calc', expr: s, value: calcFormat(calcEvaluate(s)) }; } catch { /* not math */ }
  }

  const m = /^(task|todo|t|note|n|stash|ws|workspace|habit|h|focus|goal|sound|audio|preset|calc)\s+(.+)$/i.exec(s);
  if (m) {
    const cmd = m[1].toLowerCase();
    const rest = m[2].trim();
    if (!rest) return null;
    if (cmd === 'calc') {
      try { return { kind: 'calc', expr: rest, value: calcFormat(calcEvaluate(rest)) }; } catch { return null; }
    }
    if (cmd === 'task' || cmd === 'todo' || cmd === 't') {
      let text = rest;
      let due = '';
      if (/\btomorrow\b/i.test(text)) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        due = dayKeyOf(d);
        text = text.replace(/\btomorrow\b/i, '');
      } else if (/\btoday\b/i.test(text)) {
        due = dayKeyOf(now);
        text = text.replace(/\btoday\b/i, '');
      }
      const tm = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/i.exec(text);
      let time = '';
      if (tm) {
        if (tm[3]) {
          let h = parseInt(tm[1], 10);
          const min = tm[2] || '00';
          if (tm[3].toLowerCase() === 'pm' && h < 12) h += 12;
          if (tm[3].toLowerCase() === 'am' && h === 12) h = 0;
          time = `${String(h).padStart(2, '0')}:${min}`;
        } else {
          time = `${String(parseInt(tm[4], 10)).padStart(2, '0')}:${tm[5]}`;
        }
        text = text.replace(tm[0], '');
      }
      text = text.replace(/\s{2,}/g, ' ').replace(/\s+at\s*$/i, '').trim();
      if (!text) return null;
      return { kind: 'task', text, due, time };
    }
    if (cmd === 'note' || cmd === 'n') return { kind: 'note', text: rest };
    if (cmd === 'stash' || cmd === 'ws' || cmd === 'workspace') {
      return { kind: 'stash', name: rest.replace(/\btabs?\b$/i, '').trim() || rest };
    }
    if (cmd === 'habit' || cmd === 'h') return { kind: 'habit', name: rest.slice(0, 32) };
    if (cmd === 'focus') return { kind: 'focus', text: rest.slice(0, 180) };
    if (cmd === 'goal') {
      const gm = /^(.+?)\s+(\d+(?:\.\d+)?)(?:\s*([a-zA-Z%+₹$]+))?$/.exec(rest);
      if (gm) return { kind: 'goal', title: gm[1].trim().slice(0, 40), target: Number(gm[2]), unit: gm[3] || '' };
      return { kind: 'goal', title: rest.slice(0, 40), target: 100, unit: '' };
    }
    if (cmd === 'sound' || cmd === 'audio') {
      const pick = rest.toLowerCase();
      if (/^(off|mute|stop|none)$/.test(pick)) return { kind: 'sound', sound: 'off' };
      if (/^rain/.test(pick)) return { kind: 'sound', sound: 'rain' };
      if (/^brown|^noise/.test(pick)) return { kind: 'sound', sound: 'brown' };
      if (/^wind|^breeze/.test(pick)) return { kind: 'sound', sound: 'wind' };
      if (/^drone|^hum|^lofi|^ambient/.test(pick)) return { kind: 'sound', sound: 'drone' };
      return null;
    }
    if (cmd === 'preset') return { kind: 'preset', name: rest.toLowerCase() };
  }
  if (lower === 'stash') return { kind: 'stash', name: 'Quick stash' };
  return null;
}

/** Days between reviews for each flashcard box (Leitner). */
export const CARD_DAYS = [0, 1, 3, 7, 16, 35];

/** The next flashcard to study: due now, lowest box first, then the one waiting longest. */
export function nextCard(cards, at = Date.now()) {
  return (cards || [])
    .filter((c) => (c.due || 0) <= at)
    .sort((a, b) => (a.box || 0) - (b.box || 0) || (a.due || 0) - (b.due || 0))[0] || null;
}

/** Review a card: Again drops it to the first box, Good moves it up one. Returns the new card. */
export function reviewCard(card, good, at = Date.now()) {
  const box = good ? Math.min(CARD_DAYS.length - 1, (card.box || 0) + 1) : 0;
  return { ...card, box, due: at + CARD_DAYS[box] * 86400000 };
}

/* ---------- small text tools ---------- */

/** Turn a little Markdown into safe HTML: headings, lists, bold, italics, code, links. Escapes everything first. */
export function markdownToHtml(src) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s"'<>]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const out = [];
  let list = null;
  const flush = () => {
    if (list) out.push('<ul>' + list.map((x) => `<li>${inline(x)}</li>`).join('') + '</ul>');
    list = null;
  };
  for (const line of String(src ?? '').split('\n')) {
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    const li = /^\s*[-*]\s+(.*)$/.exec(line);
    if (li) { (list = list || []).push(li[1]); continue; }
    flush();
    if (h) out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('\n');
}

/** One of a handful of text transforms, for the Quick tools widget. */
export function textTransform(text, kind) {
  const s = String(text ?? '');
  const slug = () => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  switch (kind) {
    case 'upper': return s.toUpperCase();
    case 'lower': return s.toLowerCase();
    case 'title': return s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
    case 'sentence': return s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
    case 'slug': return slug();
    case 'kebab': return slug();
    case 'snake': return slug().replace(/-/g, '_');
    case 'camel': return s.trim().toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase());
    case 'reverse': return [...s].reverse().join('');
    case 'trim': return s.split('\n').map((l) => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    case 'words': return String(s.trim() ? s.trim().split(/\s+/).length : 0);
    case 'chars': return String([...s].length);
    case 'lines': return String(s ? s.split('\n').length : 0);
    default: return s;
  }
}

const UNITS = {
  length: { m: 1, km: 1000, cm: 0.01, mi: 1609.344, ft: 0.3048, in: 0.0254 },
  mass: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 },
  data: { KB: 1e3, MB: 1e6, GB: 1e9, KiB: 1024, MiB: 1048576, GiB: 1073741824 },
  time: { s: 1, min: 60, h: 3600, day: 86400 },
  temp: { C: 1, F: 1, K: 1 },
};
/** Convert a number between units of one kind (length, mass, data, time, temperature). Null when the units don't fit. */
export function convertUnits(value, from, to) {
  const v = Number(value);
  if (!Number.isFinite(v)) return null;
  const kind = Object.keys(UNITS).find((k) => from in UNITS[k]);
  if (!kind || !(to in UNITS[kind])) return null;
  if (kind === 'temp') {
    const c = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
    const out = to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
    return Math.round(out * 100) / 100;
  }
  return (v * UNITS[kind][from]) / UNITS[kind][to];
}
