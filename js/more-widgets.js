// Countdown, Habits, Daily focus, Breathe, Calculator, Daily spark, Progress and Tab stash.
// Same widget contract as js/widgets-more.js; every timer checks body.isConnected and clears itself.
import {
  calcEvaluate, calcFormat, dayKeyOf, countdownTo, habitStreak, progressOf, QUOTES, quoteIndex,
} from './logic.js';

const uid = () => Math.random().toString(36).slice(2, 9);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  countdown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h11M6.5 20.5h11M8 3.5v3.2c0 1.6 4 3 4 5.3 0-2.3 4-3.7 4-5.3V3.5M8 20.5v-3.2c0-1.6 4-3 4-5.3 0 2.3 4 3.7 4 5.3v3.2"/></svg>',
  habits: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.4l2.6 2.6 5-5.4"/></svg>',
  focus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/></svg>',
  breathe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.5h9a2.8 2.8 0 1 0-2.6-3.8M3.5 13.5h13.8a2.6 2.6 0 1 1-2.4 3.5M3.5 17.5h5.5"/></svg>',
  calculator: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01M8.5 19h.01M12 19h.01M15.5 19h.01"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.6 6C6.4 7.5 4.8 10 4.8 13.2V18h5.7v-5.6H7.2c.1-1.8 1.1-3.1 3-4zM19.2 6c-3.2 1.5-4.8 4-4.8 7.2V18h5.7v-5.6h-3.3c.1-1.8 1.1-3.1 3-4z"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19.5V13M9.3 19.5V8.5M14.7 19.5V4.5M20 19.5v-9"/></svg>',
  tabstash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="4.5" rx="1.8"/><path d="M5 8.5v9a2.5 2.5 0 0 0 2.5 2.5h9a2.5 2.5 0 0 0 2.5-2.5v-9M10 12.5h4"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7h3.2c4.8 0 6 10 10.8 10h3M17.5 4l3 3-3 3M3.5 17h3.2c1.4 0 2.4-.9 3.3-2.1M14 8.2c1-.7 2-1.2 3.5-1.2h3M17.5 14l3 3-3 3"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  flame: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M12.6 2.8c.4 2.7-.9 4.5-2.4 6.1-1.4 1.5-2.7 3-2.7 5.4a4.5 4.5 0 0 0 9 0c0-1.6-.8-2.9-1.7-4.1.1 1.4-.3 2.4-1.2 3.1.6-3.5-.4-7.6-1-10.5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
};

const localInput = (ms) => {
  const d = new Date(ms), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const moreWidgets = {
  /* ---------- countdown ---------- */
  countdown: {
    name: 'Countdown',
    description: 'Live days, hours and minutes until a date you pick.',
    icon: I.countdown,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ title: '', target: 0 }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="cd">
          <div class="cd-in">
            <div class="cd-top"><div class="cd-title"></div><div class="cd-date"></div></div>
            <div class="cd-grid" hidden>
              <div class="cd-cell"><b class="cd-num" data-u="days">0</b><span>days</span></div>
              <div class="cd-cell"><b class="cd-num" data-u="hours">00</b><span>hours</span></div>
              <div class="cd-cell"><b class="cd-num" data-u="minutes">00</b><span>min</span></div>
              <div class="cd-cell cd-cell-sec"><b class="cd-num" data-u="seconds">00</b><span>sec</span></div>
            </div>
            <div class="cd-done" hidden></div>
            <div class="cd-setup">
              <p>Pick a date and time to count down to.</p>
              <input type="datetime-local" aria-label="Target date and time">
              <button type="button" class="cd-set">Start</button>
            </div>
          </div>
        </div>`;
      const $ = (s) => body.querySelector(s);
      const grid = $('.cd-grid'), setup = $('.cd-setup'), doneEl = $('.cd-done'), input = $('.cd-setup input');
      const nums = { days: $('[data-u="days"]'), hours: $('[data-u="hours"]'), minutes: $('[data-u="minutes"]'), seconds: $('[data-u="seconds"]') };
      const paintHead = () => {
        $('.cd-title').textContent = d.title || 'Countdown';
        $('.cd-date').textContent = d.target ? new Date(d.target).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      };
      function paint() {
        paintHead();
        const has = Number(d.target) > 0;
        setup.hidden = has;
        if (!has) { grid.hidden = true; doneEl.hidden = true; return; }
        const c = countdownTo(d.target);
        doneEl.hidden = !c.done;
        grid.hidden = c.done;
        if (c.done) { doneEl.textContent = `Time’s up · ${d.title || 'Countdown'}`; return; }
        nums.days.textContent = String(c.days);
        nums.hours.textContent = String(c.hours).padStart(2, '0');
        nums.minutes.textContent = String(c.minutes).padStart(2, '0');
        nums.seconds.textContent = String(c.seconds).padStart(2, '0');
        grid.classList.toggle('long', c.days === 0);
      }
      const setFrom = (v) => {
        const ms = new Date(v).getTime();
        if (!Number.isFinite(ms)) return;
        d.target = ms; api.save(); paint();
      };
      $('.cd-set').addEventListener('click', () => { if (input.value) setFrom(input.value); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (input.value) setFrom(input.value); } });
      paint();
      input.value = d.target > Date.now() ? localInput(d.target) : '';
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (d.target > 0) paint();
      }, 1000);
    },
    settings: (w) => {
      const d = w.data;
      return [
        { label: 'Title', text: true, placeholder: 'Countdown', get: () => d.title || '', set: (v) => { d.title = v.slice(0, 32); } },
        {
          label: 'Target date', custom: (box, changed) => {
            box.innerHTML = `<input type="datetime-local" class="cd-input" aria-label="Target date and time"><div class="cd-row"><button type="button" class="btn sm primary" data-k="set">Set</button><button type="button" class="btn sm ghost" data-k="clear">Clear</button></div>`;
            const inp = box.querySelector('input');
            inp.value = d.target > 0 ? localInput(d.target) : '';
            box.querySelector('[data-k="set"]').addEventListener('click', () => {
              const ms = new Date(inp.value).getTime();
              if (!Number.isFinite(ms)) return;
              d.target = ms; changed();
            });
            box.querySelector('[data-k="clear"]').addEventListener('click', () => { d.target = 0; changed(); });
          },
        },
      ];
    },
  },

  /* ---------- habits ---------- */
  habits: {
    name: 'Habits',
    description: 'Tick a habit each day and keep the streak going.',
    icon: I.habits,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    editFocus: '.hb-add input',
    create: () => ({ items: [] }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.items)) d.items = [];
      body.innerHTML = `
        <div class="hb">
          <div class="hb-in">
            <div class="hb-head"><span class="hb-name">Habits</span><span class="hb-count"></span></div>
            <ul class="hb-list"></ul>
            <div class="hb-empty">No habits yet. Add one below.</div>
            <form class="hb-add" autocomplete="off">
              <input type="text" maxlength="32" placeholder="Add a habit…" aria-label="New habit">
              <button type="submit" aria-label="Add habit">${I.plus}</button>
            </form>
          </div>
        </div>`;
      const list = body.querySelector('.hb-list'), empty = body.querySelector('.hb-empty');
      const count = body.querySelector('.hb-count'), form = body.querySelector('.hb-add'), input = form.querySelector('input');
      const today = () => dayKeyOf(new Date());
      function draw() {
        const key = today();
        list.innerHTML = '';
        empty.hidden = d.items.length > 0;
        const doneToday = d.items.filter((it) => it.days?.[key]).length;
        count.textContent = d.items.length ? `${doneToday}/${d.items.length} today` : '';
        for (const it of d.items) {
          it.days = it.days || {};
          const li = document.createElement('li');
          li.className = 'hb-item';
          const tick = document.createElement('button');
          tick.type = 'button';
          tick.className = 'hb-tick';
          const on = !!it.days[key];
          tick.setAttribute('aria-pressed', String(on));
          tick.setAttribute('aria-label', `${on ? 'Untick' : 'Tick'} ${it.name} for today`);
          const name = document.createElement('span');
          name.className = 'hb-text';
          name.textContent = it.name;
          const streak = habitStreak(it.days);
          const st = document.createElement('span');
          st.className = 'hb-streak' + (streak ? ' on' : '');
          st.title = `${streak} day streak`;
          st.innerHTML = `${I.flame}<b>${streak}</b>`;
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'hb-del';
          del.setAttribute('aria-label', `Remove ${it.name}`);
          del.innerHTML = I.x;
          tick.addEventListener('click', () => {
            if (it.days[key]) delete it.days[key]; else it.days[key] = true;
            api.save(); draw();
          });
          del.addEventListener('click', () => { d.items = d.items.filter((x) => x !== it); api.save(); draw(); });
          li.append(tick, name, st, del);
          list.append(li);
        }
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = input.value.trim().slice(0, 32);
        if (!name) return;
        d.items.push({ id: uid(), name, days: {} });
        input.value = '';
        api.save(); draw();
      });
      draw();
      // A tab left open past midnight rolls over to the new day.
      let lastDay = today();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (today() !== lastDay) { lastDay = today(); draw(); }
      }, 30000);
    },
    settings: (w) => {
      const d = w.data;
      return [
        { note: 'Tick the circle to mark a habit done today. Streaks count consecutive days.' },
        {
          actions: [
            { label: 'Clear today’s ticks', disabled: () => !(d.items || []).some((it) => it.days?.[dayKeyOf(new Date())]), run: () => { for (const it of d.items || []) delete it.days?.[dayKeyOf(new Date())]; } },
            { label: 'Remove all habits', danger: true, disabled: () => !(d.items || []).length, run: () => { d.items = []; } },
          ],
        },
      ];
    },
  },

  /* ---------- daily focus ---------- */
  focus: {
    name: 'Daily focus',
    description: 'One intention for today. It clears itself each morning.',
    icon: I.focus,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    editFocus: '.fc-text',
    create: () => ({ text: '', day: '' }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="fc">
          <div class="fc-in">
            <div class="fc-eyebrow"><span>Today’s focus</span><span class="fc-day"></span></div>
            <textarea class="fc-text" maxlength="180" placeholder="What matters most today?" aria-label="Today's focus" spellcheck="false"></textarea>
            <div class="fc-rule"></div>
          </div>
        </div>`;
      const text = body.querySelector('.fc-text'), dayEl = body.querySelector('.fc-day');
      const today = () => dayKeyOf(new Date());
      function roll() {
        const now = today();
        if (d.day !== now) { d.day = now; d.text = ''; saveSoon(); }
        text.value = d.text || '';
        dayEl.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
      }
      let saveT = null;
      const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => api.save(), 400); };
      text.addEventListener('input', () => { d.text = text.value.slice(0, 180); saveSoon(); });
      // Keep height snug on wide sizes; let it scroll on small ones.
      const fit = () => {
        text.style.height = 'auto';
        text.style.height = Math.min(text.scrollHeight, 160) + 'px';
      };
      text.addEventListener('input', fit);
      roll(); fit();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (d.day !== today()) { roll(); fit(); }
      }, 30000);
    },
    settings: (w) => [
      { note: 'Whatever you write here clears itself when the date changes.' },
      { actions: [{ label: 'Clear today’s focus', disabled: () => !(w.data.text || '').trim(), run: () => { w.data.text = ''; } }] },
    ],
  },

  /* ---------- breathe ---------- */
  breathe: {
    name: 'Breathe',
    description: 'A paced breathing guide: follow the circle in and out.',
    icon: I.breathe,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ pattern: 'calm' }),
    mount(body, w, api) {
      const d = w.data;
      const PATTERNS = {
        calm: { label: 'Calm', phases: [['Breathe in', 4, 1], ['Hold', 4, 1], ['Breathe out', 6, .58]] },
        box: { label: 'Box', phases: [['Breathe in', 4, 1], ['Hold', 4, 1], ['Breathe out', 4, .58], ['Hold', 4, .58]] },
        relax: { label: 'Relax', phases: [['Breathe in', 4, 1], ['Hold', 7, 1], ['Breathe out', 8, .58]] },
      };
      const pat = PATTERNS[d.pattern] || PATTERNS.calm;
      const phases = pat.phases;
      body.innerHTML = `
        <div class="br" data-phase="in">
          <div class="br-in">
            <div class="br-stage" aria-hidden="true">
              <span class="br-ring"></span>
              <span class="br-ring r2"></span>
              <span class="br-dot"></span>
            </div>
            <div class="br-label">Breathe in</div>
            <div class="br-count"></div>
            <div class="br-foot"><span class="br-pat"></span><button type="button" class="br-toggle">Pause</button></div>
          </div>
        </div>`;
      const rootEl = body.querySelector('.br'), label = body.querySelector('.br-label'), countEl = body.querySelector('.br-count');
      const dot = body.querySelector('.br-dot'), toggle = body.querySelector('.br-toggle'), patEl = body.querySelector('.br-pat');
      patEl.textContent = `${pat.label} · ${phases.map((p) => p[1]).join('–')}`;
      let running = true, idx = 0, msLeft = phases[0][1] * 1000, last = performance.now();
      function applyPhase() {
        const [name, secs, scale] = phases[idx];
        label.textContent = name;
        countEl.textContent = String(Math.ceil(msLeft / 1000));
        const prev = dot.style.transform;
        // Lock the current scale before switching so each phase eases from where it actually is.
        if (prev) {
          dot.style.transition = 'none';
          dot.style.transform = prev;
          void dot.offsetWidth;
        }
        dot.style.transitionDuration = `${running ? Math.max(400, Math.round(secs * 1000 * .82)) : 300}ms`;
        dot.style.transitionTimingFunction = phases[idx][2] > (phases[idx - 1]?.[2] ?? .58) ? 'cubic-bezier(.4, 0, .3, 1)' : 'cubic-bezier(.4, 0, .25, 1)';
        dot.style.transform = `scale(${scale})`;
        rootEl.dataset.phase = name.toLowerCase().replace(/\s+/g, '-');
      }
      toggle.addEventListener('click', () => {
        running = !running;
        toggle.textContent = running ? 'Pause' : 'Resume';
        rootEl.classList.toggle('paused', !running);
        last = performance.now();
        if (running) applyPhase();
      });
      applyPhase();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        const now = performance.now();
        const dt = now - last; last = now;
        if (!running) return;
        msLeft -= dt;
        if (msLeft <= 0) {
          idx = (idx + 1) % phases.length;
          msLeft += phases[idx][1] * 1000;
          applyPhase();
        } else {
          const secs = String(Math.ceil(msLeft / 1000));
          if (countEl.textContent !== secs) countEl.textContent = secs;
        }
      }, 200);
    },
    settings: (w) => {
      const d = w.data;
      return [
        {
          label: 'Pattern', redraw: true, choice: [['calm', 'Calm 4-4-6'], ['box', 'Box 4-4-4-4'], ['relax', 'Relax 4-7-8']],
          get: () => (['calm', 'box', 'relax'].includes(d.pattern) ? d.pattern : 'calm'), set: (v) => { d.pattern = v; },
        },
        { note: 'In 4–4–6: in for 4, hold for 4, out for 6. Follow the circle at your own pace.' },
      ];
    },
  },

  /* ---------- calculator ---------- */
  calculator: {
    name: 'Calculator',
    description: 'Quick sums with a keypad, or type right on it.',
    icon: I.calculator,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    editFocus: '.calc',
    create: () => ({}),
    mount(body, w) {
      const KEYS = [
        ['C', '⌫', '%', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['(', ')', '0', '.'], ['='],
      ];
      // Map what's shown to what calcEvaluate understands (it also accepts × ÷ − directly).
      body.innerHTML = `
        <div class="calc" tabindex="0" role="group" aria-label="Calculator" data-keys>
          <div class="calc-in">
            <div class="calc-screen">
              <div class="calc-sub"></div>
              <div class="calc-main">0</div>
            </div>
            <div class="calc-keys">
              ${KEYS.map((row) => row.map((k) => `<button type="button" class="calc-k${k === '=' ? ' eq' : ''}${'÷×−+'.includes(k) ? ' op' : ''}${k === 'C' || k === '⌫' || k === '%' ? ' fn' : ''}" data-k="${esc(k)}" aria-label="${k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : k === '=' ? 'Equals' : esc(k)}">${k}</button>`).join('')).join('')}
            </div>
          </div>
        </div>`;
      const calc = body.querySelector('.calc'), main = body.querySelector('.calc-main'), sub = body.querySelector('.calc-sub');
      let expr = '', result = null, err = '';
      const pretty = (s) => s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
      function paint() {
        if (err) { main.textContent = pretty(expr) || '0'; sub.textContent = err; sub.classList.add('err'); return; }
        sub.classList.remove('err');
        if (result != null) { main.textContent = result; sub.textContent = `${pretty(expr)} =`; }
        else { main.textContent = pretty(expr) || '0'; sub.textContent = ''; }
        // Long expressions shrink a little so the last digit stays visible.
        const len = main.textContent.length;
        main.classList.toggle('sm', len > 11);
        main.classList.toggle('xs', len > 16);
      }
      function press(k) {
        if (k === 'C') { expr = ''; result = null; err = ''; }
        else if (k === '⌫') { err = ''; result = null; expr = expr.slice(0, -1); }
        else if (k === '=') {
          if (!expr.trim()) return;
          try { result = calcFormat(calcEvaluate(expr)); err = ''; }
          catch (e) { err = e.message || 'Check the sum'; result = null; }
        } else if ('÷×−+'.includes(k) || k === '^') {
          const op = { '÷': '/', '×': '*', '−': '-' }[k] || k;
          if (result != null) { expr = result + op; result = null; }
          else { err = ''; expr = (expr || '0') + op; }
        } else if (k === '%') {
          if (result != null) { expr = result; result = null; }
          err = ''; expr += '%';
        } else { // digit, dot, parenthesis
          if (result != null || err) { expr = ''; result = null; err = ''; }
          expr += k;
        }
        paint();
      }
      calc.addEventListener('click', (e) => { const b = e.target.closest('.calc-k'); if (b) press(b.dataset.k); });
      calc.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) calc.focus({ preventScroll: true }); });
      calc.addEventListener('keydown', (e) => {
        if (e.target !== calc) return; // let focused buttons handle Enter/Space themselves
        const k = e.key;
        let mapped = null;
        if (/^[0-9.()]$/.test(k)) mapped = k;
        else if ('+-*/^%'.includes(k)) mapped = { '/': '÷', '*': '×', '-': '−' }[k] || k;
        else if (k === 'Enter' || k === '=') mapped = '=';
        else if (k === 'Backspace') mapped = '⌫';
        else if (k === 'Escape' || k === 'Delete') mapped = 'C';
        if (!mapped) return;
        e.preventDefault(); e.stopPropagation();
        press(mapped);
      });
      paint();
    },
  },

  /* ---------- daily spark ---------- */
  spark: {
    name: 'Daily spark',
    description: 'One short line for the day. Shuffle for another.',
    icon: I.spark,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ offset: 0 }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="sk">
          <div class="sk-in">
            <div class="sk-mark" aria-hidden="true">“</div>
            <p class="sk-quote"></p>
            <div class="sk-foot"><span class="sk-day"></span><button type="button" class="sk-shuffle" title="Another line" aria-label="Another line">${I.shuffle}</button></div>
          </div>
        </div>`;
      const quote = body.querySelector('.sk-quote'), dayEl = body.querySelector('.sk-day'), btn = body.querySelector('.sk-shuffle');
      let lastDay = '';
      function draw() {
        const now = new Date();
        quote.textContent = QUOTES[quoteIndex(now, QUOTES.length, d.offset || 0)];
        dayEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
        lastDay = dayKeyOf(now);
      }
      btn.addEventListener('click', () => {
        d.offset = ((d.offset || 0) + 1) % QUOTES.length;
        api.save(); draw();
        btn.animate?.([{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' });
      });
      draw();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (dayKeyOf(new Date()) !== lastDay) draw();
      }, 60000);
    },
    settings: (w) => [
      { note: 'A new line arrives each day. Shuffle to browse the rest.' },
      { actions: [{ label: 'Another line', run: () => { w.data.offset = ((w.data.offset || 0) + 1) % QUOTES.length; } }] },
    ],
  },

  /* ---------- progress ---------- */
  progress: {
    name: 'Progress',
    description: 'How far through today, this week, this month and this year you are.',
    icon: I.progress,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({}),
    mount(body) {
      body.innerHTML = `
        <div class="pg">
          <div class="pg-in">
            <div class="pg-eyebrow">Progress</div>
            <div class="pg-rows">
              ${['year', 'month', 'week', 'day'].map((k) => `
                <div class="pg-row" data-k="${k}">
                  <div class="pg-top"><span class="pg-label">${k === 'day' ? 'Today' : k[0].toUpperCase() + k.slice(1)}</span><b class="pg-pct">0%</b></div>
                  <div class="pg-bar"><span></span></div>
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      const rows = [...body.querySelectorAll('.pg-row')];
      function paint() {
        const p = progressOf(new Date());
        for (const row of rows) {
          const v = Math.min(1, Math.max(0, p[row.dataset.k] || 0));
          row.querySelector('.pg-bar span').style.width = (v * 100).toFixed(1) + '%';
          row.querySelector('.pg-pct').textContent = Math.round(v * 100) + '%';
        }
      }
      paint();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        paint();
      }, 30000);
    },
  },

  /* ---------- tab workspaces (upgraded tab stash) ---------- */
  tabstash: {
    name: 'Tab workspaces',
    description: 'Save named snapshots of your open window tabs. Search, restore or close them anytime.',
    icon: I.tabstash,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ workspaces: [], saved: [], closeOnStash: false }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.workspaces)) d.workspaces = [];
      // Migrate legacy flat stash once
      if (Array.isArray(d.saved) && d.saved.length) {
        d.workspaces.unshift({ id: uid(), name: 'Quick stash', at: Date.now(), tabs: d.saved });
        d.saved = [];
        api.save();
      }
      body.innerHTML = `
        <div class="ts">
          <div class="ts-in">
            <div class="ts-head">
              <span class="ts-name">Workspaces</span>
              <span class="ts-count"></span>
            </div>
            <div class="ts-search-row">
              <input type="search" class="ts-filter" placeholder="Search saved tabs…" aria-label="Search workspaces">
            </div>
            <div class="ts-ws-list"></div>
            <div class="ts-empty">No workspaces yet. Name &amp; snapshot your open tabs to return anytime.</div>
            <div class="ts-note" role="status" hidden></div>
            <form class="ts-foot ts-save-form" autocomplete="off">
              <input type="text" class="ts-ws-in" placeholder="Snapshot name…" maxlength="28" aria-label="Workspace name">
              <button type="submit" class="ts-btn ts-stash primary">Save</button>
            </form>
          </div>
        </div>`;
      const wsList = body.querySelector('.ts-ws-list'), empty = body.querySelector('.ts-empty'), count = body.querySelector('.ts-count');
      const note = body.querySelector('.ts-note'), filter = body.querySelector('.ts-filter'), form = body.querySelector('.ts-save-form'), wsIn = body.querySelector('.ts-ws-in');
      const tabsApi = () => (globalThis.chrome?.tabs?.query ? globalThis.chrome.tabs : null);
      let noteT = null, query = '';
      const say = (text) => {
        note.textContent = text; note.hidden = !text;
        clearTimeout(noteT);
        if (text) noteT = setTimeout(() => { if (body.isConnected) note.hidden = true; }, 4000);
      };
      const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '') || url; } catch { return url; } };
      async function openUrl(url) {
        if (!url || !/^(https?:|file:)/i.test(url)) return;
        const t = tabsApi();
        if (t?.create) await t.create({ url });
        else window.open(url, '_blank', 'noopener');
      }
      async function otherTabs() {
        const t = tabsApi();
        if (!t) return null;
        const all = await t.query({ currentWindow: true });
        const [cur] = await t.query({ active: true, currentWindow: true });
        return all.filter((tab) => tab.id !== cur?.id && tab.url && /^(https?:|file:)/.test(tab.url));
      }
      function draw() {
        const q = query.trim().toLowerCase();
        const totalTabs = d.workspaces.reduce((n, ws) => n + (ws.tabs?.length || 0), 0);
        count.textContent = d.workspaces.length ? `${d.workspaces.length} ws · ${totalTabs}` : '';
        const shown = d.workspaces.filter((ws) => {
          if (!q) return true;
          return ws.name.toLowerCase().includes(q) || (ws.tabs || []).some((t) => (t.title + ' ' + t.url).toLowerCase().includes(q));
        });
        wsList.innerHTML = '';
        empty.hidden = shown.length > 0;
        if (!shown.length && q) empty.textContent = 'No workspace matches that search.';
        else if (!shown.length) empty.textContent = 'No workspaces yet. Name & snapshot your open tabs to return anytime.';
        for (const ws of shown) {
          const card = document.createElement('div');
          card.className = 'ts-ws';
          const head = document.createElement('div');
          head.className = 'ts-ws-head';
          const label = document.createElement('span');
          label.className = 'ts-ws-name';
          label.textContent = ws.name;
          const badge = document.createElement('span');
          badge.className = 'ts-ws-n';
          badge.textContent = `${(ws.tabs || []).length}`;
          const rest = document.createElement('button');
          rest.type = 'button'; rest.className = 'ts-mini-btn'; rest.textContent = 'Open';
          rest.title = `Restore all ${ws.tabs.length} tabs`;
          rest.addEventListener('click', async () => {
            let opened = 0;
            for (const it of ws.tabs || []) {
              try { await openUrl(it.url); opened++; } catch { /* skip broken URL */ }
            }
            say(`Opened ${opened} tab${opened === 1 ? '' : 's'} from ${ws.name}.`);
          });
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'ts-del'; del.setAttribute('aria-label', `Delete ${ws.name}`); del.innerHTML = I.x;
          del.addEventListener('click', () => { d.workspaces = d.workspaces.filter((x) => x !== ws); api.save(); draw(); });
          head.append(label, badge, rest, del);
          card.append(head);

          const ul = document.createElement('ul');
          ul.className = 'ts-list';
          const tabs = (ws.tabs || []).filter((t) => !q || (ws.name + ' ' + t.title + ' ' + t.url).toLowerCase().includes(q));
          for (const it of tabs.slice(0, 6)) {
            const li = document.createElement('li');
            li.className = 'ts-item';
            const go = document.createElement('button');
            go.type = 'button'; go.className = 'ts-open'; go.title = it.url;
            const fav = document.createElement('span'); fav.className = 'ts-fav';
            fav.textContent = (hostOf(it.url)[0] || '?').toUpperCase();
            if (it.favIconUrl && /^(https?:|data:)/.test(it.favIconUrl)) {
              const img = document.createElement('img');
              img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = it.favIconUrl;
              img.addEventListener('error', () => img.remove());
              fav.append(img);
            }
            const txt = document.createElement('span'); txt.className = 'ts-title';
            txt.textContent = it.title || hostOf(it.url);
            go.append(fav, txt);
            go.addEventListener('click', async () => {
              try { await openUrl(it.url); } catch { say('Couldn’t open that tab.'); }
            });
            const rx = document.createElement('button');
            rx.type = 'button'; rx.className = 'ts-del'; rx.setAttribute('aria-label', `Remove ${it.title || hostOf(it.url)}`); rx.innerHTML = I.x;
            rx.addEventListener('click', () => { ws.tabs = ws.tabs.filter((x) => x !== it); api.save(); draw(); });
            li.append(go, rx);
            ul.append(li);
          }
          if (tabs.length > 6) {
            const more = document.createElement('li');
            more.className = 'ts-more';
            more.textContent = `+${tabs.length - 6} more tabs`;
            ul.append(more);
          }
          card.append(ul);
          wsList.append(card);
        }
      }
      async function saveWorkspace(rawName) {
        const others = await otherTabs();
        if (others == null) { say('Tab workspaces need the BetterTab extension.'); return false; }
        if (!others.length) { say('No other tabs open to save.'); return false; }
        const name = (rawName || '').trim().slice(0, 28) || `Session ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        const tabs = others.map((t) => ({ id: uid(), title: t.title || hostOf(t.url), url: t.url, favIconUrl: t.favIconUrl || '' }));
        const existing = d.workspaces.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (existing) {
          const seen = new Set(existing.tabs.map((x) => x.url));
          for (const t of tabs) if (!seen.has(t.url)) existing.tabs.push(t);
          existing.at = Date.now();
        } else {
          d.workspaces.unshift({ id: uid(), name, at: Date.now(), tabs });
        }
        if (d.workspaces.length > 25) d.workspaces.length = 25;
        if (d.closeOnStash && others.length) {
          const ids = others.map((t) => t.id).filter((id) => typeof id === 'number');
          try { if (ids.length) await tabsApi().remove(ids); } catch { /* skip closed tabs */ }
        }
        api.save(); draw();
        say(`Saved ${tabs.length} tab${tabs.length === 1 ? '' : 's'} to “${name}”.`);
        return true;
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        saveWorkspace(wsIn.value);
        wsIn.value = '';
      });
      filter.addEventListener('input', () => { query = filter.value; draw(); });
      draw();
    },
    settings: (w) => {
      const d = w.data;
      if (!Array.isArray(d.workspaces)) d.workspaces = [];
      return [
        { label: 'Close tabs after saving', hint: 'Clears the window after taking a snapshot', get: () => !!d.closeOnStash, set: (v) => { d.closeOnStash = v; } },
        {
          actions: [
            { label: 'Clear all workspaces', danger: true, disabled: () => !d.workspaces.length, run: () => { d.workspaces = []; d.saved = []; } },
          ],
        },
      ];
    },
  },
};
