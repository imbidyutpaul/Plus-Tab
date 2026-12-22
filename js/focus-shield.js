// Plus Tab Focus Shield — lightweight content script shown only during active Pomodoro focus sessions.
(() => {
  const ID = 'pt-focus-shield';
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  if (!alive()) return;

  function hostMatches(list) {
    const h = location.hostname.replace(/^www\./, '').toLowerCase();
    const full = (h + location.pathname).toLowerCase();
    return list.some((raw) => {
      const p = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
      if (!p) return false;
      return p.includes('/') ? full.startsWith(p) : (h === p || h.endsWith('.' + p));
    });
  }

  function remove() { document.getElementById(ID)?.remove(); }

  function render(info) {
    if (document.getElementById(ID)) {
      const t = document.querySelector(`#${ID} .pt-left`);
      if (t) t.textContent = `${Math.max(1, Math.ceil((info.until - Date.now()) / 60000))} min left`;
      return;
    }
    const el = document.createElement('div');
    el.id = ID;
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(10,14,22,0.86);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;';
    const card = document.createElement('div');
    card.style.cssText = 'max-width:420px;width:90vw;padding:28px 26px;border-radius:26px;text-align:center;background:rgba(255,255,255,0.09);border:1px solid rgba(255,255,255,0.2);box-shadow:0 28px 70px rgba(0,0,0,.55);';
    const badge = document.createElement('div');
    badge.textContent = 'PLUS TAB · FOCUS SHIELD';
    badge.style.cssText = 'font-size:10.5px;letter-spacing:.12em;opacity:.7;font-weight:700;margin-bottom:8px;';
    const title = document.createElement('h2');
    title.textContent = info.task ? `Stay on: ${info.task}` : 'Focus session in progress';
    title.style.cssText = 'margin:0 0 8px;font-size:21px;font-weight:650;line-height:1.3;';
    const left = document.createElement('p');
    left.className = 'pt-left';
    left.textContent = `${Math.max(1, Math.ceil((info.until - Date.now()) / 60000))} min left`;
    left.style.cssText = 'margin:0 0 20px;font-size:14px;opacity:.78;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;';
    const back = document.createElement('button');
    back.textContent = 'Back to focus';
    back.style.cssText = 'border:0;border-radius:999px;padding:10px 18px;font-size:13px;font-weight:600;background:#9fe3e8;color:#0e161a;cursor:pointer;';
    back.addEventListener('click', () => { history.length > 1 ? history.back() : location.replace('about:blank'); });
    const over = document.createElement('button');
    over.textContent = 'Pause 5 min (hold 2s)';
    over.style.cssText = 'border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:10px 16px;font-size:12.5px;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;';
    let holdT = null;
    over.addEventListener('pointerdown', () => {
      over.textContent = 'Keep holding…';
      holdT = setTimeout(() => {
        try { chrome.storage.local.set({ 'focus:snoozeUntil': Date.now() + 5 * 60000 }); } catch { /* ignore */ }
        remove();
      }, 1500);
    });
    const cancelHold = () => { if (holdT) { clearTimeout(holdT); holdT = null; over.textContent = 'Pause 5 min (hold 2s)'; } };
    over.addEventListener('pointerup', cancelHold);
    over.addEventListener('pointerleave', cancelHold);
    row.append(back, over);
    card.append(badge, title, left, row);
    el.append(card);
    (document.body || document.documentElement).append(el);
  }

  async function check() {
    if (!alive()) return;
    try {
      const r = await chrome.storage.local.get(['focus:active', 'focus:snoozeUntil', 'focus:sites', 'focus:enabled']);
      if (r['focus:enabled'] === false) return remove();
      if ((r['focus:snoozeUntil'] || 0) > Date.now()) return remove();
      const active = r['focus:active'];
      if (!active || (active.until || 0) <= Date.now()) return remove();
      const sites = Array.isArray(r['focus:sites']) && r['focus:sites'].length
        ? r['focus:sites']
        : ['instagram.com', 'youtube.com/shorts', 'x.com', 'twitter.com', 'reddit.com', 'facebook.com'];
      if (hostMatches(sites)) render(active);
      else remove();
    } catch { /* extension reloaded */ }
  }

  check();
  setInterval(check, 5000);
  try {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && Object.keys(ch).some((k) => k.startsWith('focus:'))) check();
    });
  } catch { /* ignore */ }
})();
