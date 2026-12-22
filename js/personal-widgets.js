// Personalized Plus Tab widgets: Content Studio pipeline, Freelance Client/Revenue Pulse,
// and AI Prompt & Snippet Vault (also searchable via `;name` in Ctrl+K Spotlight).
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  studio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="14" height="14" rx="2.5"/><path d="M17 10l4-2.5v9L17 14"/></svg>',
  clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5.5A2 2 0 0 1 10 3.5h4a2 2 0 0 1 2 2V7M3 13h18"/></svg>',
  snippets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l-5 7 5 7M16 5l5 7-5 7M13.5 4l-3 16"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
};

const STAGES = ['Idea', 'Script', 'Record', 'Edit', 'Live'];

export const STARTER_SNIPPETS = [
  {
    id: 'sn_proposal',
    key: 'proposal',
    title: 'Client Proposal Pitch',
    body: 'Hi {client},\n\nI reviewed your brief for {project}. I can build a fast, mobile-responsive WordPress site with clean Elementor layouts and hand it over in {days} days.\n\nHappy to share a quick mockup direction today — when works for a 10-min chat?',
  },
  {
    id: 'sn_script',
    key: 'script',
    title: 'YouTube Doc Script Outline',
    body: 'HOOK (0:00–0:25): State the surprising problem or breakthrough.\nSETUP (0:25–1:30): Why it matters right now for Indian builders/students.\nCHAPTER 1: The hidden mechanism explained simply.\nCHAPTER 2: Real example / live demo.\nCHAPTER 3: What happens next + practical takeaway.\nCTA: One clear question for comments.',
  },
  {
    id: 'sn_review',
    key: 'review',
    title: 'AI Code Review Prompt',
    body: 'Act as a staff engineer. Review this code for:\n1. Bugs, race conditions & edge cases\n2. Security vulnerabilities (XSS, injection, auth)\n3. Performance bottlenecks\n4. Minimal concrete fixes with explanations.\n\nCode:\n{code}',
  },
  {
    id: 'sn_paper',
    key: 'paper',
    title: 'Research Paper Summary Prompt',
    body: 'Summarize this paper in simple English:\n- Core problem & why prior methods failed\n- Key architectural idea / insight\n- Main benchmark numbers\n- Practical limitations\n- 1 project idea I could build from it.',
  },
  {
    id: 'sn_hook',
    key: 'hook',
    title: 'X Post Hook Formula',
    body: '{discovery}. {sharp_take} 🔥\n\n{question} 👇',
  },
];

export const personalWidgets = {
  /* ---------------- 1. CONTENT STUDIO ---------------- */
  studio: {
    name: 'Content studio',
    description: 'Creator pipeline (Idea → Live) plus quick X/Hook draft composer with live char counter.',
    icon: I.studio,
    hideName: true,
    size: '4x2',
    sizes: ['2x4', '4x2', '4x4'],
    create: () => ({
      tab: 'pipe',
      draft: '',
      items: [
        { id: uid(), title: 'AI Agents explained in Hinglish', stage: 1, platform: 'YT' },
        { id: uid(), title: 'Build a Chrome Extension in 15m', stage: 0, platform: 'Reel' },
      ],
    }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.items)) d.items = [];
      body.innerHTML = `
        <div class="cs">
          <div class="cs-head">
            <span class="cs-title">Content Studio</span>
            <div class="cs-tabs">
              <button type="button" data-t="pipe" class="cs-tab">Pipeline</button>
              <button type="button" data-t="hook" class="cs-tab">Hook</button>
            </div>
          </div>
          <div class="cs-pane" data-p="pipe">
            <ul class="cs-list"></ul>
            <form class="cs-add" autocomplete="off">
              <input type="text" maxlength="60" placeholder="New video / post idea…" aria-label="New content idea">
              <select aria-label="Platform"><option value="YT">YT</option><option value="Reel">Reel</option><option value="X">X</option></select>
              <button type="submit" aria-label="Add idea">${I.plus}</button>
            </form>
          </div>
          <div class="cs-pane" data-p="hook" hidden>
            <textarea class="cs-ta" maxlength="400" placeholder="[Discovery]. [Sharp take]. 🔥 [Question] 👇" spellcheck="false"></textarea>
            <div class="cs-hfoot">
              <span class="cs-count">0 / 280</span>
              <button type="button" class="cs-copy">Copy draft</button>
            </div>
          </div>
        </div>`;
      const list = body.querySelector('.cs-list');
      const ta = body.querySelector('.cs-ta');
      const count = body.querySelector('.cs-count');
      const form = body.querySelector('.cs-add');

      const setTab = (t) => {
        d.tab = t; api.save();
        body.querySelectorAll('.cs-tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
        body.querySelectorAll('.cs-pane').forEach((p) => { p.hidden = p.dataset.p !== t; });
      };
      body.querySelectorAll('.cs-tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.t)));

      function draw() {
        list.innerHTML = '';
        if (!d.items.length) {
          list.innerHTML = '<li class="cs-empty">No ideas queued yet. Add your next video or post below.</li>';
          return;
        }
        for (const it of d.items) {
          const stage = Math.min(STAGES.length - 1, Math.max(0, Number(it.stage) || 0));
          const li = document.createElement('li');
          li.className = 'cs-item';
          li.innerHTML = `<span class="cs-plat">${esc(it.platform || 'YT')}</span><span class="cs-text">${esc(it.title)}</span><button type="button" class="cs-stage s${stage}" title="Click to advance stage">${STAGES[stage]}</button><button type="button" class="cs-del" aria-label="Remove">${I.x}</button>`;
          li.querySelector('.cs-stage').addEventListener('click', () => {
            it.stage = (stage + 1) % STAGES.length;
            api.save(); draw();
          });
          li.querySelector('.cs-del').addEventListener('click', () => {
            d.items = d.items.filter((x) => x !== it);
            api.save(); draw();
          });
          list.append(li);
        }
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = form.querySelector('input');
        const sel = form.querySelector('select');
        const title = inp.value.trim().slice(0, 60);
        if (!title) return;
        d.items.unshift({ id: uid(), title, stage: 0, platform: sel.value });
        inp.value = ''; api.save(); draw();
      });

      ta.value = d.draft || '';
      const paintCount = () => {
        const len = ta.value.length;
        count.textContent = `${len} / 280`;
        count.classList.toggle('over', len > 280);
      };
      let saveT = null;
      ta.addEventListener('input', () => {
        d.draft = ta.value; paintCount();
        clearTimeout(saveT); saveT = setTimeout(() => api.save(), 300);
      });
      body.querySelector('.cs-copy').addEventListener('click', async (e) => {
        const b = e.currentTarget;
        try { await navigator.clipboard.writeText(ta.value); b.textContent = 'Copied'; setTimeout(() => { if (body.isConnected) b.textContent = 'Copy draft'; }, 1200); } catch { /* ignore */ }
      });

      setTab(d.tab || 'pipe'); draw(); paintCount();
    },
  },

  /* ---------------- 2. FREELANCE CLIENT & REVENUE PULSE ---------------- */
  clients: {
    name: 'Client pulse',
    description: 'Private tracker for active clients, deliverables, invoices and monthly revenue goal.',
    icon: I.clients,
    hideName: true,
    size: '4x2',
    sizes: ['2x4', '4x2', '4x4'],
    create: () => ({ currency: '₹', goal: 100000, items: [] }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.items)) d.items = [];
      const sym = d.currency || '₹';
      body.innerHTML = `
        <div class="cl">
          <div class="cl-head">
            <span class="cl-title">Client Pulse</span>
            <span class="cl-rev"></span>
            <button type="button" class="cl-add-btn" aria-label="Add client">${I.plus}</button>
          </div>
          <div class="cl-bar"><span></span></div>
          <ul class="cl-list"></ul>
          <form class="cl-form" hidden autocomplete="off">
            <input type="text" name="name" placeholder="Client / Project" maxlength="32" required>
            <div class="cl-frow">
              <input type="number" name="amount" placeholder="Amount" min="0" step="any" required>
              <input type="text" name="due" placeholder="Due (e.g. Fri)" maxlength="14">
            </div>
            <div class="cl-frow">
              <button type="submit" class="cl-save">Add</button>
              <button type="button" class="cl-cancel">Cancel</button>
            </div>
          </form>
        </div>`;
      const list = body.querySelector('.cl-list'), form = body.querySelector('.cl-form');
      const rev = body.querySelector('.cl-rev'), fill = body.querySelector('.cl-bar span');
      const fmt = (n) => `${sym}${Number(n || 0).toLocaleString()}`;
      const STATES = ['Active', 'Invoice', 'Paid'];

      body.querySelector('.cl-add-btn').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.name.focus(); });
      form.querySelector('.cl-cancel').addEventListener('click', () => { form.hidden = true; });

      function draw() {
        const paid = d.items.filter((x) => x.status === 'Paid').reduce((s, x) => s + (Number(x.amount) || 0), 0);
        const goal = Math.max(1, Number(d.goal) || 100000);
        rev.textContent = `${fmt(paid)} / ${fmt(goal)}`;
        fill.style.width = `${Math.min(100, (paid / goal) * 100).toFixed(1)}%`;
        list.innerHTML = '';
        if (!d.items.length) {
          list.innerHTML = '<li class="cl-empty">No active clients yet. Track deliverables &amp; monthly revenue privately here.</li>';
          return;
        }
        for (const it of d.items) {
          const li = document.createElement('li');
          li.className = 'cl-item';
          li.innerHTML = `<div class="cl-info"><b>${esc(it.name)}</b><small>${fmt(it.amount)}${it.due ? ' · ' + esc(it.due) : ''}</small></div>
            <button type="button" class="cl-st st-${esc(String(it.status || 'Active').toLowerCase())}" title="Click to cycle status">${esc(it.status || 'Active')}</button>
            <button type="button" class="cl-del" aria-label="Remove">${I.x}</button>`;
          li.querySelector('.cl-st').addEventListener('click', () => {
            const idx = STATES.indexOf(it.status || 'Active');
            it.status = STATES[(idx + 1) % STATES.length];
            api.save(); draw();
          });
          li.querySelector('.cl-del').addEventListener('click', () => {
            d.items = d.items.filter((x) => x !== it); api.save(); draw();
          });
          list.append(li);
        }
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.name.value.trim().slice(0, 32);
        const amount = Number(form.amount.value);
        if (!name || !Number.isFinite(amount) || amount < 0) return;
        d.items.unshift({ id: uid(), name, amount, due: form.due.value.trim().slice(0, 14), status: 'Active' });
        form.reset(); form.hidden = true; api.save(); draw();
      });
      draw();
    },
    settings: (w) => [
      { label: 'Currency', choice: [['₹', '₹ INR'], ['$', '$ USD'], ['€', '€ EUR']], get: () => w.data.currency || '₹', set: (v) => { w.data.currency = v; } },
      { label: 'Monthly goal', stepper: { min: 1000, max: 1000000, step: 5000, unit: '' }, get: () => w.data.goal || 100000, set: (v) => { w.data.goal = v; } },
    ],
  },

  /* ---------------- 3. AI PROMPT & SNIPPET VAULT ---------------- */
  snippets: {
    name: 'Snippets & prompts',
    description: 'Reusable AI prompts, proposals & templates. Trigger via ;name in Ctrl+K Spotlight.',
    icon: I.snippets,
    hideName: true,
    size: '4x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ items: STARTER_SNIPPETS.map((s) => ({ ...s })) }),
    mount(body, w, api) {
      const d = w.data;
      if (!Array.isArray(d.items) || !d.items.length) d.items = STARTER_SNIPPETS.map((s) => ({ ...s }));
      body.innerHTML = `
        <div class="snv">
          <div class="snv-head">
            <span class="snv-title">Snippets</span>
            <span class="snv-hint">Type <code>;key</code> in Ctrl+K</span>
            <button type="button" class="snv-add-btn" aria-label="Add snippet">${I.plus}</button>
          </div>
          <ul class="snv-list"></ul>
          <form class="snv-form" hidden autocomplete="off">
            <div class="snv-frow">
              <input type="text" name="key" placeholder="trigger (e.g. email)" maxlength="16" required>
              <input type="text" name="title" placeholder="Short title" maxlength="32" required>
            </div>
            <textarea name="body" placeholder="Snippet text or prompt…" maxlength="1200" required></textarea>
            <div class="snv-frow">
              <button type="submit" class="snv-save">Save</button>
              <button type="button" class="snv-cancel">Cancel</button>
            </div>
          </form>
        </div>`;
      const list = body.querySelector('.snv-list'), form = body.querySelector('.snv-form');
      body.querySelector('.snv-add-btn').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.key.focus(); });
      form.querySelector('.snv-cancel').addEventListener('click', () => { form.hidden = true; });

      function draw() {
        list.innerHTML = '';
        for (const it of d.items) {
          const li = document.createElement('li');
          li.className = 'snv-item';
          li.innerHTML = `<button type="button" class="snv-copy" title="Click to copy"><span class="snv-key">;${esc(it.key)}</span><b>${esc(it.title)}</b></button><button type="button" class="snv-del" aria-label="Delete">${I.x}</button>`;
          li.querySelector('.snv-copy').addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(it.body); api.notify?.(`Copied “${it.title}”`); } catch { api.notify?.('Clipboard blocked'); }
          });
          li.querySelector('.snv-del').addEventListener('click', () => {
            d.items = d.items.filter((x) => x !== it); api.save(); draw();
          });
          list.append(li);
        }
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const key = form.key.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16);
        const title = form.title.value.trim().slice(0, 32);
        const text = form.body.value.trim();
        if (!key || !title || !text) return;
        d.items.unshift({ id: uid(), key, title, body: text });
        form.reset(); form.hidden = true; api.save(); draw();
      });
      draw();
    },
  },
};
