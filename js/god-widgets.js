// God-level widgets: Mission Control, Goals, Flashcards (SRS + Python/AI/ML deck),
// Markdown Scratchpad, Quick Tools/Converter, Water Tracker, Ambient Mixer & Tech Feed.
import {
  dayKeyOf, countdownTo, habitStreak, goalPace, CARD_DAYS, nextCard, reviewCard,
  markdownToHtml, textTransform, convertUnits,
} from './logic.js';

const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  mission: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/></svg>',
  goals: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V5l8 3 8-3v9l-8 3-8-3"/></svg>',
  flashcards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="14" height="12" rx="2.5"/><path d="M8 6V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-1"/></svg>',
  scratchpad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 11h16M4 16h10"/><circle cx="18" cy="17" r="2.2"/></svg>',
  quicktools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-2.4 2.6-2.6z"/></svg>',
  water: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 1 1-13 0C5.5 10 12 3 12 3z"/></svg>',
  sounds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/></svg>',
  feed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/><circle cx="5.5" cy="18.5" r="1.5" fill="currentColor"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
};

// Built-in Python / AI / ML starter deck for spaced-repetition learning.
const STARTER_CARDS = [
  { deck: 'AI / ML', q: 'What is the bias–variance tradeoff?', a: 'High bias underfits (too simple); high variance overfits (too sensitive to noise). Good models balance both.' },
  { deck: 'AI / ML', q: 'L1 vs L2 regularization?', a: 'L1 (Lasso) adds |w| penalty and pushes weights to exact 0 (feature selection). L2 (Ridge) adds w² and shrinks weights smoothly.' },
  { deck: 'AI / ML', q: 'What does Precision vs Recall measure?', a: 'Precision = TP/(TP+FP) (how accurate positives are). Recall = TP/(TP+FN) (how many real positives you caught).' },
  { deck: 'AI / ML', q: 'Why divide by √d_k in Scaled Dot-Product Attention?', a: 'Prevents large dot products from pushing softmax into flat regions with tiny vanishing gradients.' },
  { deck: 'AI / ML', q: 'What problem does LoRA solve?', a: 'Freezes base LLM weights and trains tiny low-rank adapter matrices (A·B), cutting VRAM and fine-tuning cost massively.' },
  { deck: 'AI / ML', q: 'What is Cosine Similarity?', a: 'cos(θ) = (A·B) / (‖A‖‖B‖). Measures direction similarity (-1 to 1) independent of vector magnitude.' },
  { deck: 'AI / ML', q: 'Why use Cross-Entropy loss for classification?', a: 'Penalizes confident wrong predictions logarithmically and pairs cleanly with softmax gradients.' },
  { deck: 'AI / ML', q: 'BatchNorm vs LayerNorm?', a: 'BatchNorm normalizes across the batch (CNNs); LayerNorm normalizes across features per token (Transformers, independent of batch size).' },
  { deck: 'AI / ML', q: 'What causes gradient vanishing in deep nets?', a: 'Repeated multiplication by small derivatives (<1), e.g., sigmoid saturation. Fix with ReLU/GELU, residual skips, or LayerNorm.' },
  { deck: 'AI / ML', q: 'Train / Validation / Test split purpose?', a: 'Train fits weights, Validation tunes hyperparameters & early stopping, Test gives one unbiased final score.' },
  { deck: 'Python', q: 'List vs Tuple in Python?', a: 'Lists are mutable (slightly more memory); Tuples are immutable, faster, and hashable when containing immutable items.' },
  { deck: 'Python', q: 'What is the average time complexity of dict lookup?', a: 'O(1) via hash table indexing. Worst case O(n) only under heavy hash collisions.' },
  { deck: 'Python', q: 'What does a Python generator (`yield`) do?', a: 'Produces items lazily one at a time, preserving state between steps with O(1) memory instead of building a full list.' },
  { deck: 'Python', q: 'What is the Python GIL?', a: 'Global Interpreter Lock: only one thread executes Python bytecode at once per process. Use multiprocessing for CPU-bound work.' },
  { deck: 'Python', q: 'Shallow copy vs Deep copy?', a: 'Shallow copies only the outer container (nested objects share refs). Deep copy recursively clones everything.' },
  { deck: 'Python', q: 'What is a decorator in Python?', a: 'A function taking another function and returning a wrapped version to add behavior (logging, caching, auth) without editing it.' },
  { deck: 'Python', q: 'What is NumPy broadcasting?', a: 'Automatically expanding compatible array dimensions (size 1 or missing) for vectorized math without copying data.' },
  { deck: 'Python', q: 'Why avoid mutable default args like `def f(x=[])`?', a: 'Default args are evaluated once at definition time, so every call shares the same list. Use `None` instead.' },
  // Math for ML
  { deck: 'Math for ML', q: 'What do Eigenvalues & Eigenvectors mean geometrically?', a: 'Directions that stay on the same line under a matrix transform; the eigenvalue is the stretch factor (core to PCA).' },
  { deck: 'Math for ML', q: 'What is Bayes’ Theorem?', a: 'P(A|B) = P(B|A)·P(A) / P(B). Updates prior belief P(A) into posterior belief after observing evidence B.' },
  { deck: 'Math for ML', q: 'Why is Gradient Descent sensitive to feature scaling?', a: 'Unscaled features stretch loss contours into narrow valleys, causing slow zig-zag convergence.' },
  { deck: 'Math for ML', q: 'What does KL Divergence measure?', a: 'How much one probability distribution diverges from a reference distribution (always ≥ 0, asymmetric).' },
  // Deep Learning
  { deck: 'Deep Learning', q: 'Why do Transformers need Positional Encoding?', a: 'Self-attention is permutation-invariant; without positional info, word order is completely invisible.' },
  { deck: 'Deep Learning', q: 'What does Dropout do at train vs inference time?', a: 'Randomly zeroes activations during training to prevent co-adaptation; disabled at inference (outputs scaled).' },
  { deck: 'Deep Learning', q: 'Encoder-only vs Decoder-only vs Encoder-Decoder?', a: 'Encoder (BERT): understanding/embeddings. Decoder (GPT/Gemini): autoregressive generation. Both (T5): translation/seq2seq.' },
  { deck: 'Deep Learning', q: 'What is KV Caching in LLM inference?', a: 'Stores past tokens’ Key and Value tensors so generating each new token skips recomputing the entire prompt.' },
  // DSA
  { deck: 'DSA', q: 'When to use a Sliding Window vs Two Pointers?', a: 'Sliding Window tracks contiguous subarrays/substrings dynamically. Two Pointers walks sorted arrays or opposite ends.' },
  { deck: 'DSA', q: 'BFS vs DFS — which finds shortest path?', a: 'BFS guarantees shortest path in unweighted graphs using a queue. DFS explores deep first (stack/recursion).' },
  { deck: 'DSA', q: 'Time complexity of Merge Sort vs Quick Sort?', a: 'Merge Sort: always O(n log n), O(n) space. Quick Sort: avg O(n log n), worst O(n²), O(log n) stack space.' },
  { deck: 'DSA', q: 'What is Memoization vs Tabulation in DP?', a: 'Memoization is top-down recursion with caching; Tabulation is bottom-up iterative filling of a DP table.' },
];

const seedCards = () => STARTER_CARDS.map((c) => ({ id: uid(), ...c, box: 0, due: 0 }));

function fmtShortLeft(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const godWidgets = {
  /* ---------------- 1. MISSION CONTROL ---------------- */
  mission: {
    name: 'Mission Control',
    description: 'One command card pulling next event, tasks, focus, habits, Pomodoro, countdown, goals & flashcards.',
    icon: I.mission,
    hideName: true,
    size: '4x2',
    sizes: ['2x2', '4x2', '4x4'],
    create: () => ({ showEmpty: true }),
    mount(body, _w, api) {
      body.innerHTML = `
        <div class="mc">
          <div class="mc-head">
            <span class="mc-title">Mission Control</span>
            <span class="mc-pill" id="mcClockPill">Live</span>
          </div>
          <div class="mc-grid"></div>
        </div>`;
      const grid = body.querySelector('.mc-grid');
      const pill = body.querySelector('.mc-pill');

      function focusWidgetById(id) {
        if (!id) return;
        const el = document.querySelector(`.widget[data-id="${id}"]`);
        if (!el) return;
        el.animate([
          { boxShadow: '0 0 0 0 rgba(var(--accent-rgb), .7)' },
          { boxShadow: '0 0 0 6px rgba(var(--accent-rgb), 0)' },
        ], { duration: 750, easing: 'ease-out' });
        el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      }

      function readSnapshot() {
        const list = api.getWidgets?.() || [];
        const today = dayKeyOf(new Date());

        // Tasks across all To-do widgets
        const todos = list.filter((x) => x.type === 'todo');
        let tasksLeft = 0, tasksTotal = 0;
        for (const t of todos) {
          for (const it of t.data?.items || []) { tasksTotal++; if (!it.done) tasksLeft++; }
        }

        // Daily focus
        const focusW = list.find((x) => x.type === 'focus');
        const focusText = focusW?.data?.day === today ? (focusW.data.text || '').trim() : '';

        // Habits
        const habitWs = list.filter((x) => x.type === 'habits');
        let hDone = 0, hTotal = 0, bestStreak = 0;
        for (const hw of habitWs) {
          for (const it of hw.data?.items || []) {
            hTotal++;
            if (it.days?.[today]) hDone++;
            bestStreak = Math.max(bestStreak, habitStreak(it.days));
          }
        }

        // Pomodoro
        const pomoW = list.find((x) => x.type === 'pomodoro');
        let pomoVal = 'No timer', pomoSub = 'Add Pomodoro', pomoLive = false;
        if (pomoW?.data?.run) {
          const r = pomoW.data.run;
          const left = r.running ? Math.max(0, Math.round((r.endsAt - Date.now()) / 1000)) : (r.left ?? (pomoW.data.focus || 25) * 60);
          pomoVal = fmtShortLeft(left);
          pomoSub = (r.phase === 'focus' ? 'Focus' : 'Break') + (r.running ? ' · running' : ' · paused');
          pomoLive = !!r.running;
        }

        // Nearest countdown
        const cds = list.filter((x) => x.type === 'countdown' && Number(x.data?.target) > Date.now())
          .sort((a, b) => a.data.target - b.data.target);
        const nearCd = cds[0];
        let cdVal = 'None', cdSub = 'Add countdown';
        if (nearCd) {
          const c = countdownTo(nearCd.data.target);
          cdVal = c.days > 0 ? `${c.days}d ${c.hours}h` : `${c.hours}h ${c.minutes}m`;
          cdSub = nearCd.data.title || 'Countdown';
        }

        // Goals
        const goalW = list.find((x) => x.type === 'goals');
        const gItems = goalW?.data?.items || [];
        let goalVal = 'No goals', goalSub = 'Track pace';
        if (gItems.length) {
          const top = gItems[0];
          const p = goalPace(top);
          goalVal = `${Math.round(p.pct * 100)}%`;
          goalSub = `${top.title || 'Goal'}${p.onTrack === false ? ' · behind' : p.onTrack === true ? ' · on track' : ''}`;
        }

        // Flashcards due
        const fcW = list.find((x) => x.type === 'flashcards');
        const fcDue = fcW ? (fcW.data?.cards || []).filter((c) => (c.due || 0) <= Date.now()).length : null;

        // Next calendar event cached by Agenda widget
        const cachedEvents = (globalThis.__btAgendaEvents || []).filter((e) => new Date(e.start).getTime() >= Date.now() - 1800000)
          .sort((a, b) => new Date(a.start) - new Date(b.start));
        const ev = cachedEvents[0];
        let evVal = 'Clear', evSub = 'No upcoming event';
        if (ev) {
          const dt = new Date(ev.start);
          evVal = ev.allDay ? 'All day' : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          evSub = ev.title;
        }

        return [
          { key: 'focus', label: "Today's focus", value: focusText || 'Not set yet', sub: focusW ? 'Click to focus' : 'Add Daily focus', wide: true, id: focusW?.id },
          { key: 'pomo', label: 'Pomodoro', value: pomoVal, sub: pomoSub, live: pomoLive, id: pomoW?.id },
          { key: 'tasks', label: 'Tasks due', value: tasksTotal ? `${tasksLeft} left` : '0 tasks', sub: tasksTotal ? `${tasksTotal - tasksLeft}/${tasksTotal} done` : 'Add To-do', id: todos[0]?.id },
          { key: 'habits', label: 'Habits', value: hTotal ? `${hDone}/${hTotal}` : '—', sub: bestStreak ? `🔥 ${bestStreak}d best` : 'Add Habits', id: habitWs[0]?.id },
          { key: 'event', label: 'Next event', value: evVal, sub: evSub, id: list.find((x) => x.type === 'agenda')?.id },
          { key: 'cd', label: 'Countdown', value: cdVal, sub: cdSub, id: nearCd?.id },
          { key: 'goal', label: 'Top goal', value: goalVal, sub: goalSub, id: goalW?.id },
          ...(fcDue != null ? [{ key: 'cards', label: 'Flashcards', value: `${fcDue} due`, sub: 'Review now', id: fcW?.id }] : []),
        ];
      }

      let lastSig = '';
      function paint() {
        const tiles = readSnapshot();
        const sig = JSON.stringify(tiles);
        if (sig === lastSig) return;
        lastSig = sig;
        const activePomo = tiles.find((t) => t.key === 'pomo' && t.live);
        pill.textContent = activePomo ? `Focus ${activePomo.value}` : 'Synced';
        pill.classList.toggle('live', !!activePomo);
        grid.innerHTML = '';
        for (const t of tiles) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mc-tile' + (t.wide ? ' wide' : '') + (t.live ? ' live' : '');
          btn.innerHTML = `<span class="mc-k">${esc(t.label)}</span><b class="mc-v">${esc(t.value)}</b><span class="mc-s">${esc(t.sub)}</span>`;
          btn.addEventListener('click', () => {
            if (t.id) focusWidgetById(t.id);
            else api.notify?.(`Add the ${t.label} widget from + → Widgets`);
          });
          grid.append(btn);
        }
      }

      paint();
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (!document.hidden) paint();
      }, 1000);
    },
  },

  /* ---------------- 2. GOALS ---------------- */
  goals: {
    name: 'Goals',
    description: 'Track targets, deadlines, milestones and the daily pace needed to stay on track.',
    icon: I.goals,
    hideName: true,
    size: '4x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({
      items: [
        { id: uid(), title: 'YouTube Subscribers', category: 'Creator', now: 1200, target: 10000, unit: 'subs', since: Date.now() - 30 * 86400000, due: Date.now() + 270 * 86400000, milestones: [25, 50, 75, 100] },
        { id: uid(), title: 'AI/ML Portfolio Projects', category: 'Learning', now: 2, target: 7, unit: 'proj', since: Date.now() - 20 * 86400000, due: Date.now() + 160 * 86400000, milestones: [25, 50, 75, 100] },
      ],
    }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.items)) d.items = [];
      body.innerHTML = `
        <div class="gl">
          <div class="gl-head">
            <span class="gl-title">Goals</span>
            <button type="button" class="gl-add-btn" aria-label="Add goal">${I.plus}<span>New</span></button>
          </div>
          <ul class="gl-list"></ul>
          <form class="gl-form" hidden autocomplete="off">
            <input type="text" name="title" placeholder="Goal title (e.g. Monthly Income)" maxlength="38" required>
            <div class="gl-frow">
              <input type="number" name="now" placeholder="Current" step="any" min="0" value="0">
              <input type="number" name="target" placeholder="Target" step="any" min="1" required>
              <input type="text" name="unit" placeholder="Unit" maxlength="10">
            </div>
            <div class="gl-frow">
              <input type="date" name="due" aria-label="Deadline">
              <button type="submit" class="gl-save">Save</button>
              <button type="button" class="gl-cancel">Cancel</button>
            </div>
          </form>
          <div class="gl-empty" hidden>No goals yet. Track exams, subscribers, income, or fitness.</div>
        </div>`;
      const list = body.querySelector('.gl-list'), form = body.querySelector('.gl-form'), empty = body.querySelector('.gl-empty');
      body.querySelector('.gl-add-btn').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.title.focus(); });
      form.querySelector('.gl-cancel').addEventListener('click', () => { form.hidden = true; });

      function fmtPace(g, pace) {
        if (pace.pct >= 1) return 'Goal hit! 🎉';
        if (pace.daysLeft === 0) return 'Deadline today';
        if (!pace.perDay) return `${Math.round(pace.remaining)}${g.unit ? ' ' + g.unit : ''} left`;
        const step = pace.perDay >= 10 ? Math.ceil(pace.perDay) : pace.perDay.toFixed(1);
        return `Pace: +${step}${g.unit ? ' ' + g.unit : ''}/day · ${pace.daysLeft}d left`;
      }

      function draw() {
        list.innerHTML = '';
        empty.hidden = d.items.length > 0;
        for (const g of d.items) {
          const pace = goalPace(g);
          const pct = Math.round(pace.pct * 100);
          const bump = g.target >= 1000 ? 100 : g.target >= 100 ? 10 : 1;
          const li = document.createElement('li');
          li.className = 'gl-item';
          const statusCls = pace.onTrack === true ? 'ok' : pace.onTrack === false ? 'behind' : '';
          li.innerHTML = `
            <div class="gl-top">
              <span class="gl-name">${esc(g.title)}</span>
              <span class="gl-badge ${statusCls}">${pct}%</span>
              <button type="button" class="gl-del" aria-label="Delete ${esc(g.title)}">${I.x}</button>
            </div>
            <div class="gl-bar">
              <span class="gl-fill" style="width:${pct}%"></span>
              ${pace.expected != null ? `<i class="gl-mark" style="left:${Math.round(pace.expected * 100)}%" title="Expected pace today"></i>` : ''}
            </div>
            <div class="gl-meta">
              <span>${g.now} / ${g.target} ${esc(g.unit || '')}</span>
              <span class="gl-pace ${statusCls}">${esc(fmtPace(g, pace))}</span>
            </div>
            <div class="gl-actions">
              <button type="button" class="gl-bump" data-d="-${bump}">−${bump}</button>
              <button type="button" class="gl-bump" data-d="${bump}">+${bump}</button>
              <div class="gl-miles">${(g.milestones || [25, 50, 75, 100]).map((m) => `<i class="${pct >= m ? 'on' : ''}" title="${m}% milestone"></i>`).join('')}</div>
            </div>`;
          li.querySelectorAll('.gl-bump').forEach((b) => b.addEventListener('click', () => {
            g.now = Math.max(0, Math.round((Number(g.now) + Number(b.dataset.d)) * 100) / 100);
            api.save(); draw();
          }));
          li.querySelector('.gl-del').addEventListener('click', () => {
            d.items = d.items.filter((x) => x !== g);
            api.save(); draw();
          });
          list.append(li);
        }
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = form.title.value.trim().slice(0, 38);
        const target = Number(form.target.value);
        if (!title || !Number.isFinite(target) || target <= 0) return;
        const rawDue = form.due.value ? new Date(form.due.value + 'T23:59:59').getTime() : 0;
        const due = Number.isFinite(rawDue) ? rawDue : 0;
        const rawNow = Number(form.now.value);
        const now = Number.isFinite(rawNow) && rawNow >= 0 ? rawNow : 0;
        d.items.unshift({
          id: uid(), title, category: 'Custom', now,
          target, unit: form.unit.value.trim().slice(0, 10), since: Date.now(), due, milestones: [25, 50, 75, 100],
        });
        form.reset(); form.hidden = true;
        api.save(); draw();
      });
      draw();
    },
  },

  /* ---------------- 3. FLASHCARDS / LEARN (SRS) ---------------- */
  flashcards: {
    name: 'Flashcards',
    description: 'Spaced-repetition study deck with built-in Python/AI/ML cards plus your own.',
    icon: I.flashcards,
    hideName: true,
    size: '4x2',
    sizes: ['2x2', '4x2', '4x4'],
    create: () => ({ cards: seedCards(), deck: 'All', reviewed: 0, day: dayKeyOf(new Date()) }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.cards) || !d.cards.length) d.cards = seedCards();
      let flipped = false, current = null;

      body.innerHTML = `
        <div class="fl">
          <div class="fl-head">
            <span class="fl-title">Flashcards</span>
            <select class="fl-deck" aria-label="Choose deck"></select>
            <span class="fl-due"></span>
            <button type="button" class="fl-add-btn" title="Add custom card" aria-label="Add card">${I.plus}</button>
          </div>
          <div class="fl-stage">
            <button type="button" class="fl-card" aria-label="Flip card">
              <div class="fl-face fl-front"><span class="fl-tag"></span><p class="fl-q"></p><span class="fl-tap">Click to flip</span></div>
              <div class="fl-face fl-back"><span class="fl-tag">Answer</span><p class="fl-a"></p></div>
            </button>
            <div class="fl-done" hidden>
              <b>All caught up!</b>
              <span>Come back later or add a new card.</span>
              <button type="button" class="fl-reset">Review again</button>
            </div>
          </div>
          <div class="fl-rate" hidden>
            <button type="button" class="fl-btn again">Again <small>now</small></button>
            <button type="button" class="fl-btn good">Good <small class="fl-next"></small></button>
          </div>
          <form class="fl-form" hidden autocomplete="off">
            <input type="text" name="q" placeholder="Question / prompt" maxlength="160" required>
            <input type="text" name="a" placeholder="Short answer" maxlength="280" required>
            <div class="fl-frow">
              <input type="text" name="deck" placeholder="Deck (e.g. Custom)" maxlength="20">
              <button type="submit" class="fl-save">Add</button>
              <button type="button" class="fl-cancel">Cancel</button>
            </div>
          </form>
        </div>`;
      const $ = (s) => body.querySelector(s);
      const cardEl = $('.fl-card'), rateEl = $('.fl-rate'), doneEl = $('.fl-done'), form = $('.fl-form'), deckSel = $('.fl-deck');

      function pool() {
        return d.deck && d.deck !== 'All' ? d.cards.filter((c) => c.deck === d.deck) : d.cards;
      }
      function fillDecks() {
        const names = ['All', ...new Set(d.cards.map((c) => c.deck || 'Custom'))];
        if (!names.includes(d.deck)) d.deck = 'All';
        deckSel.innerHTML = '';
        for (const n of names) deckSel.add(new Option(n, n));
        deckSel.value = d.deck;
      }
      function showNext() {
        if (d.day !== dayKeyOf(new Date())) { d.day = dayKeyOf(new Date()); d.reviewed = 0; }
        fillDecks();
        const p = pool();
        const dueCount = p.filter((c) => (c.due || 0) <= Date.now()).length;
        $('.fl-due').textContent = `${dueCount} due · ${p.filter((c) => (c.box || 0) >= 3).length}/${p.length} mastered`;
        current = nextCard(p);
        flipped = false;
        cardEl.classList.remove('flipped');
        if (!current) {
          cardEl.hidden = true; rateEl.hidden = true; doneEl.hidden = false;
          return;
        }
        doneEl.hidden = true; cardEl.hidden = false; rateEl.hidden = true;
        $('.fl-tag').textContent = `${current.deck || 'Card'} · Box ${(current.box || 0) + 1}`;
        $('.fl-q').textContent = current.q;
        $('.fl-a').textContent = current.a;
        const nextBox = Math.min(CARD_DAYS.length - 1, (current.box || 0) + 1);
        $('.fl-next').textContent = `${CARD_DAYS[nextBox]}d`;
      }

      cardEl.addEventListener('click', () => {
        if (!current) return;
        flipped = !flipped;
        cardEl.classList.toggle('flipped', flipped);
        rateEl.hidden = !flipped;
      });
      function grade(good) {
        if (!current) return;
        const updated = reviewCard(current, good);
        Object.assign(current, updated);
        d.reviewed = (d.reviewed || 0) + 1;
        api.save();
        showNext();
      }
      $('.fl-btn.again').addEventListener('click', () => grade(false));
      $('.fl-btn.good').addEventListener('click', () => grade(true));
      deckSel.addEventListener('change', () => { d.deck = deckSel.value; api.save(); showNext(); });
      $('.fl-reset').addEventListener('click', () => { for (const c of pool()) c.due = 0; api.save(); showNext(); });
      $('.fl-add-btn').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.q.focus(); });
      $('.fl-cancel').addEventListener('click', () => { form.hidden = true; });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = form.q.value.trim(), a = form.a.value.trim();
        if (!q || !a) return;
        d.cards.unshift({ id: uid(), deck: form.deck.value.trim() || 'Custom', q, a, box: 0, due: 0 });
        form.reset(); form.hidden = true;
        api.save(); showNext();
      });
      showNext();
    },
    settings: (w) => [
      {
        label: 'Starter study decks',
        hint: 'Adds Math for ML, Deep Learning, DSA, Python & AI/ML cards you don’t have yet',
        run: () => {
          const d = w.data;
          d.cards = Array.isArray(d.cards) ? d.cards : [];
          const have = new Set(d.cards.map((c) => c.q));
          for (const c of STARTER_CARDS) {
            if (!have.has(c.q)) d.cards.push({ id: uid(), ...c, box: 0, due: 0 });
          }
        },
      },
    ],
  },

  /* ---------------- 4. MARKDOWN SCRATCHPAD ---------------- */
  scratchpad: {
    name: 'Scratchpad',
    description: 'Markdown note pad with live preview, copy button and instant autosave.',
    icon: I.scratchpad,
    hideName: true,
    size: '4x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ text: '# Quick ideas\n- Customize Plus Tab\n- Review `AI / ML` flashcards', preview: false }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="spad">
          <div class="spad-head">
            <span class="spad-title">Markdown</span>
            <div class="spad-btns">
              <button type="button" class="spad-btn" data-k="mode">${d.preview ? 'Edit' : 'Preview'}</button>
              <button type="button" class="spad-btn" data-k="copy">Copy</button>
              <button type="button" class="spad-btn" data-k="clear">Clear</button>
            </div>
          </div>
          <textarea class="spad-ta" placeholder="Write Markdown here… (**bold**, *italic*, \`code\`, - list)" spellcheck="false"></textarea>
          <div class="spad-md" hidden></div>
        </div>`;
      const ta = body.querySelector('.spad-ta'), md = body.querySelector('.spad-md'), modeBtn = body.querySelector('[data-k="mode"]');
      ta.value = d.text || '';
      const sync = () => {
        ta.hidden = !!d.preview;
        md.hidden = !d.preview;
        modeBtn.textContent = d.preview ? 'Edit' : 'Preview';
        if (d.preview) md.innerHTML = markdownToHtml(d.text || '*Nothing yet.*');
      };
      let saveT = null;
      const flushSave = () => { if (saveT) { clearTimeout(saveT); saveT = null; api.save(); } };
      ta.addEventListener('input', () => { d.text = ta.value; clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; api.save(); }, 350); });
      const onHide = () => { if (!body.isConnected) removeEventListener('pagehide', onHide); else flushSave(); };
      addEventListener('pagehide', onHide);
      modeBtn.addEventListener('click', () => { flushSave(); d.preview = !d.preview; api.save(); sync(); });
      body.querySelector('[data-k="copy"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try {
          await navigator.clipboard.writeText(d.text || '');
          btn.textContent = 'Copied';
          setTimeout(() => { if (body.isConnected) btn.textContent = 'Copy'; }, 1200);
        } catch { /* ignore */ }
      });
      body.querySelector('[data-k="clear"]').addEventListener('click', () => { d.text = ''; ta.value = ''; api.save(); sync(); });
      sync();
    },
  },

  /* ---------------- 5. QUICK TOOLS & UNIT CONVERTER ---------------- */
  quicktools: {
    name: 'Quick tools',
    description: 'Instant text transforms (slug, camelCase, word count) and unit converter.',
    icon: I.quicktools,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '4x2'],
    create: () => ({ tab: 'convert', text: '', val: '1', from: 'km', to: 'mi' }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="qt">
          <div class="qt-head">
            <button type="button" data-tab="convert" class="qt-tab">Convert</button>
            <button type="button" data-tab="text" class="qt-tab">Text</button>
          </div>
          <div class="qt-pane" data-pane="convert">
            <input class="qt-in" type="number" step="any" value="${esc(d.val || '1')}" aria-label="Value">
            <div class="qt-row">
              <select class="qt-from" aria-label="From unit"></select>
              <span>→</span>
              <select class="qt-to" aria-label="To unit"></select>
            </div>
            <div class="qt-out"></div>
          </div>
          <div class="qt-pane" data-pane="text" hidden>
            <textarea class="qt-ta" placeholder="Paste text to transform…" spellcheck="false">${esc(d.text || '')}</textarea>
            <div class="qt-chips">
              <button type="button" data-k="upper">UPPER</button>
              <button type="button" data-k="title">Title</button>
              <button type="button" data-k="slug">slug</button>
              <button type="button" data-k="camel">camel</button>
              <button type="button" data-k="words">words</button>
            </div>
          </div>
        </div>`;
      const units = ['km', 'm', 'cm', 'mi', 'ft', 'in', 'kg', 'g', 'lb', 'oz', 'GB', 'MB', 'KB', 'GiB', 'MiB', 'C', 'F', 'K', 'h', 'min', 's', 'day'];
      const fSel = body.querySelector('.qt-from'), tSel = body.querySelector('.qt-to'), inp = body.querySelector('.qt-in'), out = body.querySelector('.qt-out');
      for (const u of units) { fSel.add(new Option(u, u)); tSel.add(new Option(u, u)); }
      fSel.value = d.from || 'km'; tSel.value = d.to || 'mi';
      const calc = () => {
        const res = convertUnits(inp.value, fSel.value, tSel.value);
        out.textContent = res == null ? 'Incompatible units' : `${Number(res.toPrecision(6))} ${tSel.value}`;
        d.val = inp.value; d.from = fSel.value; d.to = tSel.value;
      };
      [inp, fSel, tSel].forEach((el) => el.addEventListener('input', () => { calc(); api.save(); }));
      const setTab = (t) => {
        d.tab = t; api.save();
        body.querySelectorAll('.qt-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
        body.querySelectorAll('.qt-pane').forEach((p) => { p.hidden = p.dataset.pane !== t; });
      };
      body.querySelectorAll('.qt-tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
      const ta = body.querySelector('.qt-ta');
      body.querySelectorAll('.qt-chips button').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.k;
        const res = textTransform(ta.value, k);
        if (k === 'words') { ta.placeholder = `${res} words`; api.notify?.(`${res} words · ${textTransform(ta.value, 'chars')} chars`); return; }
        ta.value = res; d.text = res; api.save();
      }));
      ta.addEventListener('input', () => { d.text = ta.value; api.save(); });
      setTab(d.tab || 'convert'); calc();
    },
  },

  /* ---------------- 6. WATER & HYDRATION TRACKER ---------------- */
  water: {
    name: 'Hydration',
    description: 'Daily water glass tracker with goal ring and automatic midnight reset.',
    icon: I.water,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '4x2'],
    create: () => ({ count: 0, goal: 8, day: dayKeyOf(new Date()) }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="wt">
          <div class="wt-ring">
            <svg viewBox="0 0 100 100"><circle class="wt-bg" cx="50" cy="50" r="42"/><circle class="wt-fg" cx="50" cy="50" r="42" pathLength="100"/></svg>
            <div class="wt-center"><b class="wt-num">0</b><span>/ 8</span></div>
          </div>
          <div class="wt-label">Hydration</div>
          <div class="wt-btns">
            <button type="button" data-d="-1">−</button>
            <button type="button" class="primary" data-d="1">+1 cup</button>
            <button type="button" data-d="2">+2</button>
          </div>
        </div>`;
      const fg = body.querySelector('.wt-fg'), num = body.querySelector('.wt-num'), sub = body.querySelector('.wt-center span');
      function paint() {
        const today = dayKeyOf(new Date());
        if (d.day !== today) { d.day = today; d.count = 0; api.save(); }
        const goal = Math.max(1, d.goal || 8);
        const pct = Math.min(100, (d.count / goal) * 100);
        fg.style.strokeDashoffset = String(100 - pct);
        num.textContent = String(d.count || 0);
        sub.textContent = `/ ${goal}`;
      }
      body.querySelectorAll('.wt-btns button').forEach((b) => b.addEventListener('click', () => {
        d.count = Math.max(0, (d.count || 0) + Number(b.dataset.d));
        api.save(); paint();
      }));
      paint();
    },
    settings: (w) => [
      { label: 'Daily goal', stepper: { min: 2, max: 20, step: 1, unit: 'cups' }, get: () => w.data.goal || 8, set: (v) => { w.data.goal = v; } },
      { actions: [{ label: 'Reset today', run: () => { w.data.count = 0; } }] },
    ],
  },

  /* ---------------- 7. AMBIENT SOUND MIXER ---------------- */
  sounds: {
    name: 'Ambient sound',
    description: 'Generated rain, brown noise, wind and warm drone. Zero audio files, tied to Pomodoro.',
    icon: I.sounds,
    hideName: true,
    size: '2x2',
    sizes: ['2x2', '4x2'],
    create: () => ({}),
    mount(body, _w, api) {
      const sounds = [
        { id: 'rain', label: 'Rain', icon: '🌧' },
        { id: 'brown', label: 'Brown', icon: '〰' },
        { id: 'wind', label: 'Wind', icon: '🍃' },
        { id: 'drone', label: 'Drone', icon: '✨' },
      ];
      body.innerHTML = `
        <div class="sn">
          <div class="sn-head"><span>Ambient audio</span><button type="button" class="sn-off">Mute</button></div>
          <div class="sn-grid">${sounds.map((s) => `<button type="button" class="sn-tile" data-s="${s.id}"><span>${s.icon}</span><b>${s.label}</b></button>`).join('')}</div>
          <input type="range" class="sn-vol" min="0" max="100" value="${Math.round((api.getAmbient?.()?.volume ?? 0.35) * 100)}" aria-label="Ambient volume">
        </div>`;
      const vol = body.querySelector('.sn-vol');
      const paint = () => {
        const cur = api.getAmbient?.()?.sound || 'off';
        body.querySelectorAll('.sn-tile').forEach((b) => b.classList.toggle('on', b.dataset.s === cur));
        body.querySelector('.sn-off').disabled = cur === 'off';
      };
      body.querySelectorAll('.sn-tile').forEach((b) => b.addEventListener('click', () => {
        const cur = api.getAmbient?.()?.sound;
        api.setAmbientSound?.(cur === b.dataset.s ? 'off' : b.dataset.s);
        paint();
      }));
      body.querySelector('.sn-off').addEventListener('click', () => { api.setAmbientSound?.('off'); paint(); });
      let volT = null;
      vol.addEventListener('input', () => {
        const v = Number(vol.value) / 100;
        clearTimeout(volT);
        volT = setTimeout(() => api.setAmbientVolume?.(v), 60);
      });
      vol.addEventListener('change', () => { clearTimeout(volT); api.setAmbientVolume?.(Number(vol.value) / 100); });
      const onEv = () => { if (body.isConnected) paint(); else removeEventListener('bettertab:sound', onEv); };
      addEventListener('bettertab:sound', onEv);
      paint();
    },
  },

  /* ---------------- 8. TECH / AI NEWS FEED ---------------- */
  feed: {
    name: 'Tech feed',
    description: 'Live top stories from Hacker News or any RSS/Atom URL.',
    icon: I.feed,
    hideName: true,
    size: '4x2',
    sizes: ['2x4', '4x2', '4x4'],
    create: () => ({ source: 'hn', url: '' }),
    mount(body, w) {
      const d = w.data;
      body.innerHTML = `
        <div class="fd">
          <div class="fd-head">
            <span class="fd-title">${d.source === 'rss' && d.url ? 'Custom Feed' : 'Hacker News'}</span>
            <button type="button" class="fd-ref" aria-label="Refresh feed">↻</button>
          </div>
          <ul class="fd-list"><li class="fd-msg">Loading stories…</li></ul>
        </div>`;
      const list = body.querySelector('.fd-list');
      const fetchTimed = async (url) => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        try {
          const r = await fetch(url, { credentials: 'omit', signal: ctrl.signal });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r;
        } finally { clearTimeout(t); }
      };
      async function load() {
        list.innerHTML = '<li class="fd-msg">Loading…</li>';
        try {
          if (d.source === 'rss' && d.url) {
            if (!/^https?:\/\//i.test(d.url.trim())) throw new Error('Invalid URL');
            const r = await fetchTimed(d.url.trim());
            const xml = await r.text();
            const doc = new DOMParser().parseFromString(xml, 'text/xml');
            const items = [...doc.querySelectorAll('item, entry')].slice(0, 6).map((el) => ({
              title: el.querySelector('title')?.textContent?.trim() || 'Untitled',
              url: el.querySelector('link')?.textContent?.trim() || el.querySelector('link')?.getAttribute('href') || '#',
            }));
            if (!items.length) throw new Error('Empty feed');
            renderItems(items);
          } else {
            const ids = await (await fetchTimed('https://hacker-news.firebaseio.com/v0/topstories.json')).json();
            if (!Array.isArray(ids)) throw new Error('Bad response');
            const top = await Promise.all(ids.slice(0, 6).map((id) => fetchTimed(`https://hacker-news.firebaseio.com/v0/item/${encodeURIComponent(id)}.json`).then((r) => r.json()).catch(() => null)));
            renderItems(top.filter(Boolean).map((x) => ({ title: String(x.title || 'Untitled'), url: x.url || `https://news.ycombinator.com/item?id=${encodeURIComponent(x.id)}`, meta: `${Number(x.score) || 0} pts` })));
          }
        } catch {
          list.innerHTML = '<li class="fd-msg">Offline or feed unavailable.</li>';
        }
      }
      function renderItems(items) {
        list.innerHTML = '';
        for (const it of items) {
          const li = document.createElement('li');
          li.className = 'fd-item';
          const a = document.createElement('a');
          a.href = /^https?:/.test(it.url) ? it.url : '#';
          a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.textContent = it.title;
          li.append(a);
          if (it.meta) { const s = document.createElement('span'); s.textContent = it.meta; li.append(s); }
          list.append(li);
        }
      }
      body.querySelector('.fd-ref').addEventListener('click', load);
      load();
    },
    settings: (w) => [
      { label: 'Source', choice: [['hn', 'Hacker News'], ['rss', 'RSS URL']], get: () => w.data.source || 'hn', set: (v) => { w.data.source = v; } },
      { label: 'RSS URL', text: true, max: 200, placeholder: 'https://...', get: () => w.data.url || '', set: (v) => { w.data.url = v; } },
    ],
  },
};
