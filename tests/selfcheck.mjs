// Tiny self-check for the pure helpers behind the new features. Run: node tests/selfcheck.mjs
import assert from 'node:assert/strict';
import {
  calcEvaluate, calcFormat, parseHM, isNightBetween, countdownTo, habitStreak, progressOf,
  fuzzyScore, quoteIndex, QUOTES, goalPace, nextCard, reviewCard, markdownToHtml,
  textTransform, convertUnits, parseQuickCapture,
} from '../js/logic.js';
import { ENGINES, enginesFor, customEngineOf, parseBang, BANGS } from '../js/search.js';
import { PRESETS, encodeShareCode, decodeShareCode, presetMatches, DEFAULT_STYLE_RESET } from '../js/presets.js';

/* calculator */
assert.equal(calcEvaluate('2 + 3 * 4'), 14);
assert.equal(calcEvaluate('(2 + 3) * 4'), 20);
assert.equal(calcEvaluate('-2^2'), -4);
assert.equal(calcEvaluate('2^3^2'), 512);
assert.equal(calcEvaluate('50% * 200'), 100);
assert.equal(calcEvaluate('1.5 × 4 ÷ 2'), 3);
assert.equal(calcEvaluate('2*(3+4'), 14);
assert.equal(calcEvaluate('0.1 + 0.2'), 0.3);
assert.equal(calcEvaluate('9 − 4'), 5);
assert.equal(calcFormat(calcEvaluate('0.1 + 0.2')), '0.3');
assert.throws(() => calcEvaluate('1/0'), /zero/);
assert.throws(() => calcEvaluate('2 +'), /Check/);
assert.throws(() => calcEvaluate(''), /sum/);
assert.throws(() => calcEvaluate('alert(1)'), /Check|sum/);
assert.equal(calcEvaluate('2 + 2'), 4); // plain sanity after throws

/* dates & night schedule */
assert.equal(parseHM('21:00'), 1260);
assert.equal(parseHM('25:00'), null);
assert.equal(isNightBetween(new Date(2026, 0, 1, 22, 30), '21:00', '06:00'), true);
assert.equal(isNightBetween(new Date(2026, 0, 1, 5, 59), '21:00', '06:00'), true);
assert.equal(isNightBetween(new Date(2026, 0, 1, 6, 0), '21:00', '06:00'), false);
assert.equal(isNightBetween(new Date(2026, 0, 1, 13, 0), '09:00', '17:00'), true);
assert.equal(isNightBetween(new Date(2026, 0, 1, 13, 0), '21:00', '21:00'), false);

const cd = countdownTo(Date.UTC(2026, 0, 3, 4, 5, 6), Date.UTC(2026, 0, 1, 2, 0, 0));
assert.deepEqual([cd.days, cd.hours, cd.minutes, cd.seconds, cd.done], [2, 2, 5, 6, false]);
assert.equal(countdownTo(1000, 2000).done, true);
assert.equal(countdownTo(1000, 2000).ms, 0);

const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = new Date(2026, 11, 22);
const ticked = { [day(today)]: true };
const yest = new Date(2026, 11, 21); ticked[day(yest)] = true;
const older = new Date(2026, 11, 20); ticked[day(older)] = true;
assert.equal(habitStreak(ticked, today), 3);
assert.equal(habitStreak({ [day(yest)]: true }, today), 1); // today not ticked yet
assert.equal(habitStreak({ [day(older)]: true }, today), 0);
assert.equal(habitStreak(null, today), 0);

const pr = progressOf(new Date(2026, 6, 4, 12, 0, 0));
assert.ok(pr.year > 0.49 && pr.year < 0.52);
assert.ok(pr.month > 0.1 && pr.month < 0.2);
assert.equal(progressOf(new Date(2026, 0, 1, 0, 0, 0)).year, 0);
assert.equal(progressOf(new Date(2026, 0, 5, 0, 0, 0)).week, 0); // Mon Jan 5 2026 starts a fresh week
assert.ok(progressOf(new Date(2026, 0, 1, 0, 0, 0)).week > 0.42 && progressOf(new Date(2026, 0, 1, 0, 0, 0)).week < 0.43); // Thu Jan 1 → 3 days into the week

/* fuzzy matching */
assert.equal(fuzzyScore('Night mode', ''), 1);
assert.equal(fuzzyScore('Night mode', 'night'), 90);
assert.equal(fuzzyScore('Toggle night mode', 'night'), 86); // exact word
assert.equal(fuzzyScore('Toggle nightly mode', 'night'), 80); // word starts with it
assert.ok(fuzzyScore('Toggle night mode', 'tnm') > 0);
assert.equal(fuzzyScore('Toggle night mode', 'zzz'), 0);
assert.ok(fuzzyScore('Toggle night mode', 'night') > fuzzyScore('Toggle night mode', 'nigm'));

/* quotes */
assert.ok(QUOTES.length >= 24);
assert.equal(quoteIndex(new Date(2026, 11, 22), QUOTES.length), quoteIndex(new Date(2026, 11, 22), QUOTES.length));
assert.notEqual(quoteIndex(new Date(2026, 11, 22), QUOTES.length), quoteIndex(new Date(2026, 11, 23), QUOTES.length));
assert.equal(quoteIndex(new Date(2026, 11, 22), 0), 0);
for (let o = -3; o <= QUOTES.length + 3; o++) {
  const i = quoteIndex(new Date(2026, 11, 22), QUOTES.length, o);
  assert.ok(i >= 0 && i < QUOTES.length);
}

/* search: custom engine + bangs */
const custom = customEngineOf({ name: 'My Wiki', url: 'https://wiki.example/?q=%s' });
assert.equal(custom.id, 'custom');
assert.equal(custom.url('cats%20dogs'), 'https://wiki.example/?q=cats%20dogs');
assert.equal(customEngineOf({ name: 'Bad', url: 'javascript:alert(%s)' }), null);
assert.equal(customEngineOf({ name: 'NoPlaceholder', url: 'https://x.example/' }), null);
assert.equal(customEngineOf({ name: '', url: 'https://x.example/?q=%s' }), null);
assert.equal(enginesFor(null).length, ENGINES.length);
assert.equal(enginesFor(custom).length, ENGINES.length + 1);
assert.deepEqual(parseBang('!yt lofi beats'), { id: 'youtube', query: 'lofi beats' });
assert.equal(parseBang('!unknown cats'), null);
assert.equal(parseBang('hello'), null);
for (const [bang, id] of Object.entries(BANGS)) {
  assert.ok(ENGINES.some((e) => e.id === id), `bang !${bang} points at a real engine`);
}
for (const e of ENGINES) assert.doesNotThrow(() => new URL(e.url('test')));

/* goals & flashcards */
const gp = goalPace({ now: 50, target: 100, since: 1000, due: 11000 }, 6000);
assert.equal(gp.pct, 0.5);
assert.equal(gp.onTrack, true);
assert.equal(gp.remaining, 50);
assert.equal(goalPace({ now: 50, target: 100, since: 0, due: 10000 }, 5000).onTrack, null);
const cards = [
  { id: '1', q: 'A', a: '1', box: 1, due: 0 },
  { id: '2', q: 'B', a: '2', box: 0, due: 0 },
];
assert.equal(nextCard(cards, 1000).id, '2');
assert.equal(reviewCard(cards[1], true, 1000).box, 1);
assert.equal(reviewCard(cards[0], false, 1000).box, 0);

/* markdown, text tools & units */
assert.ok(markdownToHtml('# Title\n- **Bold**').includes('<h1>Title</h1>'));
assert.ok(markdownToHtml('<script>alert(1)</script>').includes('&lt;script&gt;'));
assert.equal(textTransform('Hello World!', 'slug'), 'hello-world');
assert.equal(textTransform('one two three', 'words'), '3');
assert.equal(convertUnits(0, 'C', 'F'), 32);
assert.equal(convertUnits(1, 'km', 'm'), 1000);
assert.equal(convertUnits(1, 'km', 'kg'), null);

/* quick capture parser */
const qtTask = parseQuickCapture('task call Kabir tomorrow 5pm', new Date(2026, 11, 22, 10, 0));
assert.equal(qtTask.kind, 'task');
assert.equal(qtTask.text, 'call Kabir');
assert.equal(qtTask.due, '2026-12-23');
assert.equal(qtTask.time, '17:00');
assert.deepEqual(parseQuickCapture('note ship BetterTab today'), { kind: 'note', text: 'ship BetterTab today' });
assert.deepEqual(parseQuickCapture('stash research tabs'), { kind: 'stash', name: 'research' });
assert.equal(parseQuickCapture('24 * 7').kind, 'calc');
assert.equal(parseQuickCapture('24 * 7').value, '168');
assert.equal(parseQuickCapture('sound rain').sound, 'rain');
assert.equal(parseQuickCapture('preset student').name, 'student');
assert.equal(parseQuickCapture('goal Subscribers 10000').target, 10000);

/* presets & share codes */
assert.ok(PRESETS.length >= 10);
assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length, 'preset ids must be unique');
const code = encodeShareCode({ wallpaper: 'dusk', widgets: [{ type: 'mission', size: '4x2' }] }, { accent: 'violet', clockFade: 38 });
assert.ok(code.startsWith('PT1:'));
const decoded = decodeShareCode(code, (t) => t === 'mission');
assert.equal(decoded.wallpaper, 'dusk');
assert.equal(decoded.settings.accent, 'violet');
assert.equal(decoded.widgets.length, 1);
// Legacy BT1: codes remain supported
const legacy = decodeShareCode('BT1:' + code.slice(4), (t) => t === 'mission');
assert.equal(legacy.wallpaper, 'dusk');
assert.equal(presetMatches(PRESETS[0], { wallpaper: 'mist' }, PRESETS[0].settings), true);
assert.equal(DEFAULT_STYLE_RESET.clockFade, 32);
assert.throws(() => decodeShareCode('INVALID'), /PT1:/);

/* security regression tests */
// 1. Markdown link attribute-breakout XSS must NOT produce raw quotes or unescaped onclick
const xssLink = markdownToHtml('[click](https://evil.com"onclick="alert(1))');
assert.ok(!xssLink.includes('onclick="alert(1)"'), 'markdownToHtml must block quote breakout XSS');
assert.ok(xssLink.includes('&quot;'), 'markdownToHtml must escape double quotes');
// 2. Malicious share code must reject unknown enums and clamp out-of-range numbers
const evilPayload = Buffer.from(JSON.stringify({
  v: 1,
  wallpaper: 'javascript:alert(1)',
  settings: { accent: 'aqua;background:red', clockScale: 999999, wallDim: -50, customCss: '@import url(https://evil.com)' },
  widgets: [{ type: 'mission', size: '4x2', bg: 'evil-bg' }],
})).toString('base64url');
const sanitized = decodeShareCode('BT1:' + evilPayload, (t) => t === 'mission');
assert.equal(sanitized.wallpaper, 'dusk');
assert.equal(sanitized.settings.accent, undefined);
assert.equal(sanitized.settings.customCss, undefined);
assert.equal(sanitized.settings.clockScale, 150);
assert.equal(sanitized.settings.wallDim, 0);
assert.equal(sanitized.widgets[0].bg, undefined);

console.log('selfcheck: all assertions passed');
