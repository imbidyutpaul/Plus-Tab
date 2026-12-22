// Motion & Genie Engine: smooth macOS-style curved funnel warp, spring FLIP, and reduced-motion safety.
const SPRING = 'cubic-bezier(.3, 1.25, .45, 1)';
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let animMode = 'genie'; // 'genie' | 'spring' | 'minimal'
export function setAnimMode(mode) {
  animMode = mode === 'spring' || mode === 'minimal' ? mode : 'genie';
  document.body?.classList.toggle('anim-minimal', animMode === 'minimal');
  document.body?.classList.toggle('anim-spring', animMode === 'spring');
  document.body?.classList.toggle('anim-genie', animMode === 'genie');
}
export const getAnimMode = () => animMode;

const rectOf = (el) => {
  if (!el?.isConnected || el.closest('[hidden]')) return null;
  const r = el.getBoundingClientRect();
  return r.width || r.height ? r : null;
};

/**
 * FLIP: remember where elements are, run `mutate`, then animate each element
 * from its old spot to its new one. Elements that weren't there before fade in.
 */
export function measure(els, key = (el) => el) {
  const m = new Map();
  for (const el of els) { const r = rectOf(el); if (r) m.set(key(el), r); }
  return m;
}

export function play(before, els, { key = (el) => el, enter = true, duration = 520 } = {}) {
  if (reducedMotion() || animMode === 'minimal') return;
  for (const el of els) {
    const a = rectOf(el);
    if (!a) continue;
    const b = before.get(key(el));
    if (b) {
      const dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration, easing: SPRING, composite: 'add' });
    } else if (enter) {
      el.animate([{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, easing: SPRING, fill: 'backwards' });
    }
  }
}

export async function flip(getEls, mutate, opts = {}) {
  const before = measure(getEls(), opts.key);
  await mutate();
  play(before, getEls(), opts);
}

/** Fade and shrink an element away; resolves when it's gone from view. */
export function exit(el, { duration = 260 } = {}) {
  if (reducedMotion() || animMode === 'minimal' || !el?.isConnected) return Promise.resolve();
  return el.animate([
    { opacity: 1, transform: 'none', filter: 'none' },
    { opacity: 0, transform: 'scale(.9)', filter: 'blur(3px)' },
  ], { duration, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => {});
}

/** Smoothly find the anchor point for an element's Genie suction (dock button, center-bottom, or explicit point). */
export function genieAnchor(fallbackEl = null) {
  if (fallbackEl?.isConnected) {
    const r = fallbackEl.getBoundingClientRect();
    if (r.width || r.height) return { left: r.left + r.width / 2, top: r.top + r.height / 2 };
  }
  const dock = document.getElementById('dock');
  if (dock) {
    const r = dock.getBoundingClientRect();
    if (r.width || r.height) return { left: r.left + r.width / 2, top: r.top + 14 };
  }
  return { left: innerWidth / 2, top: innerHeight - 36 };
}

/**
 * Multi-strip Genie engine: creates curved horizontal glass slices (without needing html2canvas
 * or any external library) so any DOM card, dialog, sheet, or widget sucks smoothly along a
 * Bezier funnel curve toward `to` (on exit) or blossoms out from `from` (on enter).
 * Falls back cleanly to Spring or instant fade when `animMode` or reduced-motion asks for it.
 */
function genieFunnelSlices(r, target, { direction = 'out', duration = 440, color = '' } = {}) {
  const container = document.createElement('div');
  container.className = 'genie-stage';
  Object.assign(container.style, {
    position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '95', overflow: 'hidden',
  });
  const slices = 9;
  const sh = r.height / slices;
  const cx = r.left + r.width / 2;
  const dx = target.left - cx;
  const bg = color || 'rgba(28, 34, 42, 0.72)';
  const animations = [];

  for (let i = 0; i < slices; i++) {
    const t = i / (slices - 1); // 0 = top, 1 = bottom
    const strip = document.createElement('div');
    Object.assign(strip.style, {
      position: 'fixed',
      left: `${r.left}px`,
      top: `${r.top + i * sh}px`,
      width: `${r.width}px`,
      height: `${sh + 1.5}px`,
      background: bg,
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      borderLeft: '1px solid rgba(255,255,255,.16)',
      borderRight: '1px solid rgba(255,255,255,.16)',
      borderTop: i === 0 ? '1px solid rgba(255,255,255,.22)' : '0',
      borderBottom: i === slices - 1 ? '1px solid rgba(255,255,255,.12)' : '0',
      borderTopLeftRadius: i === 0 ? '18px' : '0',
      borderTopRightRadius: i === 0 ? '18px' : '0',
      borderBottomLeftRadius: i === slices - 1 ? '18px' : '0',
      borderBottomRightRadius: i === slices - 1 ? '18px' : '0',
      transformOrigin: 'center center',
      willChange: 'transform, opacity',
    });
    container.append(strip);

    const lag = direction === 'out' ? (1 - t) * 110 : t * 85;
    const midY = (target.top - (r.top + i * sh)) * (0.28 + t * 0.35);
    const endY = target.top - (r.top + i * sh) - sh / 2;
    const curveX = dx * (0.2 + Math.pow(t, 1.35) * 0.65);
    const skew = Math.max(-18, Math.min(18, dx / 22)) * (0.55 + t * 0.45);
    const widthMid = 0.72 - t * 0.44;
    const widthEnd = 0.06;

    const kfOut = [
      { transform: 'translate3d(0,0,0) scale(1,1) skewX(0deg)', opacity: 0.92, offset: 0 },
      { transform: `translate3d(${curveX * 0.55}px, ${midY}px, 0) scale(${widthMid}, 0.85) skewX(${skew * 0.6}deg)`, opacity: 0.82, offset: 0.48 },
      { transform: `translate3d(${dx * 0.92}px, ${endY * 0.88}px, 0) scale(${widthEnd * 2.4}, 0.42) skewX(${skew}deg)`, opacity: 0.46, offset: 0.8 },
      { transform: `translate3d(${dx}px, ${endY}px, 0) scale(${widthEnd}, 0.12) skewX(${skew}deg)`, opacity: 0, offset: 1 },
    ];
    const kfIn = [...kfOut].reverse().map((f, idx, arr) => ({ ...f, offset: idx / (arr.length - 1) }));
    const a = strip.animate(direction === 'out' ? kfOut : kfIn, {
      duration: Math.max(220, duration - lag * 0.4),
      delay: lag * 0.45,
      easing: direction === 'out' ? 'cubic-bezier(.52, 0, .86, .42)' : 'cubic-bezier(.16, 1, .3, 1)',
      fill: 'both',
    });
    animations.push(a.finished.catch(() => {}));
  }
  document.body.append(container);
  return Promise.all(animations).finally(() => container.remove());
}

/**
 * Genie minimize/close: morphs a ghost clone into `to` alongside curved funnel ribbons.
 */
export function genie(el, { to, duration = 440, ribbon = true } = {}) {
  if (!el?.isConnected) return Promise.resolve();
  if (reducedMotion() || animMode === 'minimal' || typeof el.animate !== 'function') {
    return el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }).finished.catch(() => {}) || Promise.resolve();
  }
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return Promise.resolve();
  const target = to || genieAnchor();
  const dx = target.left - (r.left + r.width / 2);
  const dy = target.top - (r.top + r.height / 2);

  if (animMode === 'spring') {
    return el.animate([
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: `translate(${dx * 0.08}px, ${dy * 0.08}px) scale(.92)` },
    ], { duration: 220, easing: 'cubic-bezier(.4, 0, .6, 1)' }).finished.catch(() => {});
  }

  const skew = Math.max(-16, Math.min(16, dx / 20));
  const ghost = el.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  Object.assign(ghost.style, {
    position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    margin: '0', zIndex: '96', pointerEvents: 'none', transformOrigin: 'bottom center', willChange: 'transform, opacity, filter',
  });
  document.body.append(ghost);
  const clip0 = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  const clip1 = 'polygon(4% 0%, 96% 0%, 74% 100%, 26% 100%)';
  const clip2 = 'polygon(18% 0%, 82% 0%, 58% 100%, 42% 100%)';
  const frames = [
    { transform: 'translate3d(0,0,0) scale(1,1) skewX(0deg)', clipPath: clip0, opacity: 1, filter: 'blur(0)', offset: 0 },
    { transform: `translate3d(${dx * .26}px, ${dy * .28}px, 0) scale(.84, .64) skewX(${skew * .45}deg)`, clipPath: clip1, opacity: .94, filter: 'blur(.3px)', offset: .42 },
    { transform: `translate3d(${dx * .7}px, ${dy * .72}px, 0) scale(.34, .18) skewX(${skew * .9}deg)`, clipPath: clip2, opacity: .52, filter: 'blur(1.4px)', offset: .78 },
    { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.04, .02) skewX(${skew}deg)`, clipPath: clip2, opacity: 0, filter: 'blur(3px)', offset: 1 },
  ];
  const jobs = [
    ghost.animate(frames, { duration, easing: 'cubic-bezier(.52, 0, .86, .42)', fill: 'forwards' })
      .finished.catch(() => {}).finally(() => ghost.remove()),
  ];
  if (ribbon) jobs.push(genieFunnelSlices(r, target, { direction: 'out', duration: duration - 20 }));
  return Promise.all(jobs);
}

/**
 * Genie open/restore: blossoms a dialog, sheet, or widget out from `from` with a curved funnel clip-path warp.
 */
export function genieIn(el, { from, duration = 420 } = {}) {
  if (!el?.isConnected) return Promise.resolve();
  if (reducedMotion() || animMode === 'minimal' || typeof el.animate !== 'function') return Promise.resolve();
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return Promise.resolve();
  const source = from || genieAnchor();
  const dx = source.left - (r.left + r.width / 2);
  const dy = source.top - (r.top + r.height / 2);

  if (animMode === 'spring') {
    return el.animate([
      { opacity: 0, transform: 'translateY(12px) scale(.94)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 280, easing: SPRING }).finished.catch(() => {});
  }

  const skew = Math.max(-14, Math.min(14, dx / 24));
  const clip0 = 'polygon(22% 0%, 78% 0%, 58% 100%, 42% 100%)';
  const clip1 = 'polygon(6% 0%, 94% 0%, 76% 100%, 24% 100%)';
  const clip2 = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  return el.animate([
    { transform: `translate3d(${dx * 0.45}px, ${dy * 0.45}px, 0) scale(.18, .14) skewX(${skew * 0.7}deg)`, clipPath: clip0, opacity: 0, filter: 'blur(3px)', offset: 0 },
    { transform: `translate3d(${dx * 0.14}px, ${dy * 0.16}px, 0) scale(.86, .74) skewX(${skew * 0.25}deg)`, clipPath: clip1, opacity: 0.94, filter: 'blur(.4px)', offset: 0.56 },
    { transform: 'translate3d(0, 0, 0) scale(1.01, 1.01) skewX(0deg)', clipPath: clip2, opacity: 1, filter: 'blur(0)', offset: 0.88 },
    { transform: 'translate3d(0, 0, 0) scale(1, 1) skewX(0deg)', clipPath: clip2, opacity: 1, filter: 'blur(0)', offset: 1 },
  ], { duration, easing: 'cubic-bezier(.16, 1, .3, 1)' }).finished.catch(() => {});
}

/**
 * Delegated GPU-only Apple Genie Hover Engine: attaches silky magnetic lift + subtle tilt
 * across interactive controls (buttons, cards, pills, tiles) with zero layout thrash.
 */
const GENIE_HOVER_SEL = '.ios-capsule .round-btn, .profiles button, .preset-card, .pop-card, .wc-card, .mc-tile, .sn-tile, .gl-bump, .wt-btns button, .fl-btn, .dock .tile.util, .sp-reset-btn, .btn.primary, .btn.ghost';
let genieHoverInit = false;
export function initGenieHover() {
  if (genieHoverInit) return;
  genieHoverInit = true;
  let active = null, rect = null, raf = 0, mx = 0, my = 0;

  const reset = (el) => {
    if (!el) return;
    el.style.transform = '';
    el.classList.remove('genie-hovering');
  };

  const apply = () => {
    raf = 0;
    if (!active || !rect || reducedMotion() || animMode === 'minimal') return;
    const rx = Math.max(-1, Math.min(1, ((mx - rect.left) / Math.max(1, rect.width) - 0.5) * 2));
    const ry = Math.max(-1, Math.min(1, ((my - rect.top) / Math.max(1, rect.height) - 0.5) * 2));
    const strength = animMode === 'genie' ? 1 : 0.45;
    const isCard = rect.width > 88 || rect.height > 64;
    const tx = rx * (isCard ? 2.5 : 3.2) * strength;
    const ty = (ry * (isCard ? 2 : 2.6) - (isCard ? 2.5 : 1.6)) * strength;
    const sc = isCard ? 1 + 0.022 * strength : 1 + 0.065 * strength;
    const sk = animMode === 'genie' ? rx * (isCard ? -0.9 : -2.1) : 0;
    active.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)}) skewX(${sk.toFixed(2)}deg)`;
  };

  document.addEventListener('pointerover', (e) => {
    if (reducedMotion() || animMode === 'minimal') return;
    const el = e.target.closest?.(GENIE_HOVER_SEL);
    if (!el || el === active) return;
    reset(active);
    active = el;
    rect = el.getBoundingClientRect();
    el.classList.add('genie-hovering');
  }, { passive: true });

  document.addEventListener('pointermove', (e) => {
    if (!active) return;
    mx = e.clientX; my = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (!active) return;
    if (!e.relatedTarget || !active.contains(e.relatedTarget)) {
      reset(active);
      active = null;
      rect = null;
    }
  }, { passive: true });

  document.addEventListener('pointerdown', () => {
    if (active) active.style.transform = 'scale(0.96)';
  }, { passive: true });
  document.addEventListener('scroll', () => { if (active) rect = active.getBoundingClientRect(); }, { passive: true, capture: true });
}
