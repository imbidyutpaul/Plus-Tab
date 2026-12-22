// Command palette: Ctrl/Cmd+K opens a fuzzy search over every command.
// The palette only handles focus, filtering and keyboard moves; app.js supplies the commands.
import { fuzzyScore } from './logic.js';
import { genieIn, genie, genieAnchor } from './motion.js';

export function createCommandPalette({ dialog, input, list, getCommands, getQuickActions = () => [] }) {
  let items = [];
  let sel = 0;
  let closing = false;

  const isOpen = () => dialog.open;

  function score(cmd, q) {
    if (!q) return 1;
    const title = fuzzyScore(cmd.title, q);
    const extra = fuzzyScore([cmd.group, cmd.hint].filter(Boolean).join(' '), q);
    return title + (extra ? extra * 0.35 : 0);
  }

  function candidateList(q) {
    const quick = q ? getQuickActions(q) : [];
    const matched = getCommands()
      .map((cmd) => ({ cmd, s: score(cmd, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 42)
      .map((x) => x.cmd);
    return [...quick, ...matched];
  }

  function paint() {
    list.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'pal-empty';
      li.textContent = 'No command matches. Try: task …, note …, stash …, focus …, 24*7';
      list.append(li);
      return;
    }
    sel = Math.max(0, Math.min(sel, items.length - 1));
    items.forEach((cmd, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === sel));
      li.className = 'pal-item' + (i === sel ? ' on' : '') + (cmd.quick ? ' pal-quick' : '');
      if (cmd.icon) {
        const ic = document.createElement('span');
        ic.className = 'pal-ico';
        ic.innerHTML = cmd.icon;
        li.append(ic);
      }
      const text = document.createElement('span');
      text.className = 'pal-text';
      const title = document.createElement('span');
      title.className = 'pal-title';
      title.textContent = cmd.title;
      text.append(title);
      if (cmd.hint) {
        const hint = document.createElement('span');
        hint.className = 'pal-hint';
        hint.textContent = cmd.hint;
        text.append(hint);
      }
      li.append(text);
      if (cmd.group) {
        const g = document.createElement('span');
        g.className = 'pal-group';
        g.textContent = cmd.group;
        li.append(g);
      }
      if (cmd.keys) {
        const k = document.createElement('kbd');
        k.className = 'pal-kbd';
        k.textContent = cmd.keys;
        li.append(k);
      }
      li.addEventListener('pointermove', () => { if (sel !== i) { sel = i; mark(); } });
      li.addEventListener('click', () => run(i));
      list.append(li);
    });
  }

  function mark() {
    [...list.children].forEach((el, i) => {
      const on = i === sel;
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function render(q) {
    items = candidateList(q);
    sel = 0;
    paint();
  }

  function run(i) {
    const cmd = items[i];
    if (!cmd) return;
    close();
    cmd.run?.();
  }

  function open(prefill = '') {
    if (dialog.open) { input.focus(); return; }
    closing = false;
    input.value = prefill;
    render(prefill.trim());
    dialog.showModal();
    requestAnimationFrame(() => {
      dialog.classList.add('in');
      genieIn(dialog, { from: { left: innerWidth / 2, top: 90 }, duration: 340 });
      input.focus();
    });
  }

  async function close() {
    if (!dialog.open || closing) return;
    closing = true;
    dialog.classList.remove('in');
    await genie(dialog, { to: genieAnchor(), duration: 280, ribbon: false });
    dialog.close();
    closing = false;
  }

  input.addEventListener('input', () => render(input.value.trim()));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { sel = (sel + 1) % items.length; mark(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { sel = (sel - 1 + items.length) % items.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  dialog.addEventListener('pointerdown', (e) => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => dialog.classList.remove('in'));

  return {
    open,
    close,
    toggle() { dialog.open ? close() : open(); },
    isOpen,
  };
}
