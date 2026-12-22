// Ambient Engine: weather-matched particles, shooting stars, aurora, sunlit dust,
// subtle 3D parallax depth, and zero-dependency Web Audio sound synthesis tied to Pomodoro.
const MODES = ['off', 'auto', 'stars', 'rain', 'snow', 'bubbles', 'fireflies', 'aurora', 'dust'];
const SOUNDS = ['off', 'rain', 'brown', 'wind', 'drone'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function weatherToAmbient(code, isDay = true) {
  if (code == null) return isDay ? 'dust' : 'stars';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code === 45 || code === 48) return 'bubbles';
  if (!isDay) return code <= 2 ? 'stars' : 'fireflies';
  return code <= 1 ? 'dust' : 'off';
}

/* ---------- Procedural Web Audio Engine (no audio files) ---------- */
function createSoundEngine() {
  let ctx = null, master = null, stoppers = [], active = 'off', volume = 0.35, pausedByPomo = false, stopTimer = null;

  function ensure() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function noiseBuffer(type = 'white') {
    const sr = ctx.sampleRate;
    const len = sr * 3;
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        out[i] = (last + 0.02 * w) / 1.02;
        last = out[i];
        out[i] *= 3.2;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else {
      for (let i = 0; i < len; i++) out[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function clearNodes() {
    for (const fn of stoppers) { try { fn(); } catch { /* ignore */ } }
    stoppers = [];
  }

  function rampTo(target, sec = 0.45) {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + sec);
  }

  function startGraph(kind) {
    const c = ensure();
    if (!c) return false;
    clearNodes();
    if (kind === 'rain') {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer('pink');
      src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
      const g = c.createGain(); g.gain.value = 0.85;
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master);
      src.start();
      // Subtle soft droplet shimmer
      const drop = c.createBufferSource(); drop.buffer = noiseBuffer('white'); drop.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 1.6;
      const dg = c.createGain(); dg.gain.value = 0.08;
      drop.connect(bp); bp.connect(dg); dg.connect(master); drop.start();
      stoppers.push(() => { src.stop(); drop.stop(); src.disconnect(); drop.disconnect(); });
    } else if (kind === 'brown') {
      const src = c.createBufferSource(); src.buffer = noiseBuffer('brown'); src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      const g = c.createGain(); g.gain.value = 0.95;
      src.connect(lp); lp.connect(g); g.connect(master); src.start();
      stoppers.push(() => { src.stop(); src.disconnect(); });
    } else if (kind === 'wind') {
      const src = c.createBufferSource(); src.buffer = noiseBuffer('pink'); src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 2.4;
      const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.11;
      const lg = c.createGain(); lg.gain.value = 210;
      lfo.connect(lg); lg.connect(bp.frequency);
      const g = c.createGain(); g.gain.value = 0.9;
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start(); lfo.start();
      stoppers.push(() => { src.stop(); lfo.stop(); src.disconnect(); lfo.disconnect(); });
    } else if (kind === 'drone') {
      const freqs = [110, 164.81, 220, 261.63]; // gentle warm Am7 pad
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      lp.connect(master);
      const oscs = freqs.map((f, i) => {
        const o = c.createOscillator(); o.type = i % 2 === 0 ? 'sine' : 'triangle'; o.frequency.value = f;
        o.detune.value = (i - 1.5) * 4;
        const og = c.createGain(); og.gain.value = 0.065;
        o.connect(og); og.connect(lp); o.start();
        return o;
      });
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
      const lg = c.createGain(); lg.gain.value = 140;
      lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      stoppers.push(() => { oscs.forEach((o) => o.stop()); lfo.stop(); lp.disconnect(); });
    }
    return true;
  }

  function setSound(next, { silent = false } = {}) {
    const want = SOUNDS.includes(next) ? next : 'off';
    clearTimeout(stopTimer);
    active = want;
    if (want === 'off') {
      rampTo(0, 0.35);
      stopTimer = setTimeout(() => { if (active === 'off') clearNodes(); }, 400);
      dispatchEvent(new CustomEvent('bettertab:sound', { detail: { sound: active, volume } }));
      return;
    }
    if (!silent) {
      if (startGraph(want)) rampTo(pausedByPomo ? volume * 0.18 : volume, 0.55);
    }
    dispatchEvent(new CustomEvent('bettertab:sound', { detail: { sound: active, volume } }));
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (active !== 'off' && !pausedByPomo && ctx) rampTo(volume, 0.15);
    dispatchEvent(new CustomEvent('bettertab:sound', { detail: { sound: active, volume } }));
  }

  function setPomoPaused(p) {
    pausedByPomo = !!p;
    if (active !== 'off' && ctx) rampTo(pausedByPomo ? volume * 0.18 : volume, 0.6);
  }

  return {
    setSound, setVolume, setPomoPaused,
    resume() { if (active !== 'off' && !stoppers.length) { if (startGraph(active)) rampTo(pausedByPomo ? volume * 0.18 : volume, 0.5); } },
    get sound() { return active; },
    get volume() { return volume; },
    sounds: SOUNDS,
  };
}

export function createAmbient(canvas) {
  const ctx = canvas.getContext('2d');
  const audio = createSoundEngine();
  let requestedMode = 'off';
  let mode = 'off';
  let weatherHint = null;
  let raf = 0, parts = [], meteors = [], w = 0, h = 0, dpr = 1, last = 0, parallax = true;
  let px = 0, py = 0, tx = 0, ty = 0, pxRaf = 0, fireflySprite = null, lastAurora = 0;

  function ensureFireflySprite() {
    if (fireflySprite) return fireflySprite;
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const gctx = c.getContext('2d');
    const g = gctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(255, 234, 156, 1)');
    g.addColorStop(0.35, 'rgba(255, 224, 130, 0.45)');
    g.addColorStop(1, 'rgba(255, 224, 130, 0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 48, 48);
    fireflySprite = c;
    return c;
  }

  function resolveMode() {
    if (requestedMode === 'auto') {
      return weatherHint ? weatherToAmbient(weatherHint.code, weatherHint.isDay) : 'stars';
    }
    return requestedMode;
  }

  function resize() {
    // Cap DPR at 1.5: razor-sharp on Retina/4K while cutting pixel fill-rate by ~44%.
    dpr = Math.min(1.5, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode !== 'off') seed();
  }

  function seed() {
    const base = Math.round((w * h) / 16000);
    const n = mode === 'aurora' ? 4 : mode === 'dust' ? Math.min(90, base) : Math.min(180, base);
    parts = Array.from({ length: n }, () => spawn(true));
    meteors = [];
  }

  function spawn(anywhere = false) {
    const x = Math.random() * w, y = anywhere ? Math.random() * h : -12;
    switch (mode) {
      case 'rain': return { x, y, v: 640 + Math.random() * 440, s: 9 + Math.random() * 14, o: .18 + Math.random() * .32, z: .5 + Math.random() * .9 };
      case 'snow': return { x, y, v: 18 + Math.random() * 34, s: 1 + Math.random() * 2.5, o: .35 + Math.random() * .5, p: Math.random() * 6.28, w: .4 + Math.random() * 1.1, z: .4 + Math.random() * .9 };
      case 'bubbles': return { x, y: anywhere ? Math.random() * h : h + 12, v: -12 - Math.random() * 26, s: 2 + Math.random() * 7, o: .12 + Math.random() * .22, p: Math.random() * 6.28, z: .5 + Math.random() * .8 };
      case 'fireflies': return { x, y: anywhere ? Math.random() * h : Math.random() * h, vx: (Math.random() - .5) * 16, vy: (Math.random() - .5) * 12, s: 1 + Math.random() * 1.9, p: Math.random() * 6.28, o: .3 + Math.random() * .6, z: .5 + Math.random() * .8 };
      case 'dust': return { x, y: Math.random() * h, vx: 5 + Math.random() * 12, vy: (Math.random() - .5) * 8, s: .7 + Math.random() * 1.8, p: Math.random() * 6.28, o: .18 + Math.random() * .38, z: .4 + Math.random() };
      case 'aurora': return { x: Math.random() * w, y: h * (0.14 + Math.random() * 0.28), p: Math.random() * 6.28, sp: 0.14 + Math.random() * 0.16, r: 220 + Math.random() * 240, hue: [165, 192, 268, 145][Math.floor(Math.random() * 4)] };
      default: return { x, y: Math.random() * h, s: .5 + Math.random() * 1.6, p: Math.random() * 6.28, o: .3 + Math.random() * .7, v: 0, z: .3 + Math.random() };
    }
  }

  function step(dt, t) {
    if (mode !== 'aurora') ctx.clearRect(0, 0, w, h);
    px += (tx - px) * Math.min(1, dt * 4);
    py += (ty - py) * Math.min(1, dt * 4);
    const ox = parallax ? px : 0, oy = parallax ? py : 0;

    if (mode === 'aurora') {
      if (t - lastAurora < 32) return; // ~30fps is silky for wide soft gradients & halves GPU cost
      lastAurora = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.p += dt * p.sp;
        const gx = p.x + Math.sin(p.p) * 120 + ox * 10;
        const gy = p.y + Math.cos(p.p * 0.7) * 40 + oy * 8;
        const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, p.r);
        g.addColorStop(0, `hsla(${p.hue}, 82%, 66%, 0.16)`);
        g.addColorStop(0.5, `hsla(${(p.hue + 26) % 360}, 78%, 58%, 0.08)`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(gx, gy, p.r * 1.7, p.r * 0.65, Math.sin(p.p * 0.5) * 0.25, 0, 6.2832); ctx.fill();
      }
      return;
    }

    if (mode === 'stars') {
      for (const p of parts) {
        const a = p.o * (.42 + .58 * Math.abs(Math.sin(t / 2400 + p.p)));
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x + ox * p.z * 8, p.y + oy * p.z * 6, p.s, 0, 6.2832); ctx.fill();
      }
      // Occasional gentle shooting star
      if (Math.random() < dt * 0.14 && meteors.length < 2) {
        meteors.push({ x: Math.random() * w * 0.8, y: Math.random() * h * 0.35, vx: 420 + Math.random() * 260, vy: 180 + Math.random() * 140, life: 0, max: 0.7 + Math.random() * 0.45 });
      }
      meteors = meteors.filter((m) => m.life < m.max);
      for (const m of meteors) {
        m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
        const a = Math.sin((m.life / m.max) * Math.PI) * 0.75;
        const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.16, m.y - m.vy * 0.16);
        g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.16, m.y - m.vy * 0.16); ctx.stroke();
      }
      return;
    }

    for (const p of parts) {
      if (mode === 'rain') {
        p.y += p.v * dt; p.x += 65 * dt;
        if (p.y > h + 20) Object.assign(p, spawn());
        ctx.strokeStyle = `rgba(200, 228, 255, ${p.o})`;
        ctx.lineWidth = 1.1;
        const dx = p.x + ox * p.z * 8, dy = p.y + oy * p.z * 5;
        ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx - p.s * .35, dy - p.s); ctx.stroke();
      } else if (mode === 'snow') {
        p.p += dt * p.w; p.y += p.v * dt; p.x += Math.sin(p.p) * .6;
        if (p.y > h + 8) Object.assign(p, spawn());
        ctx.fillStyle = `rgba(255,255,255,${p.o})`;
        ctx.beginPath(); ctx.arc(p.x + ox * p.z * 10, p.y + oy * p.z * 6, p.s, 0, 6.2832); ctx.fill();
      } else if (mode === 'bubbles') {
        p.p += dt; p.y += p.v * dt; p.x += Math.sin(p.p) * .3;
        if (p.y < -16) Object.assign(p, spawn());
        ctx.strokeStyle = `rgba(190, 235, 240, ${p.o})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x + ox * p.z * 8, p.y + oy * p.z * 6, p.s, 0, 6.2832); ctx.stroke();
      } else if (mode === 'fireflies') {
        p.p += dt * 1.4; p.x += (p.vx + Math.cos(p.p) * 9) * dt; p.y += (p.vy + Math.sin(p.p * .8) * 7) * dt;
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
        const a = p.o * (.35 + .65 * Math.abs(Math.sin(p.p)));
        const dx = p.x + ox * p.z * 12, dy = p.y + oy * p.z * 8;
        const rad = p.s * 7;
        ctx.globalAlpha = a;
        ctx.drawImage(ensureFireflySprite(), dx - rad, dy - rad, rad * 2, rad * 2);
        ctx.globalAlpha = 1;
      } else if (mode === 'dust') {
        p.p += dt * 0.7; p.x += (p.vx + Math.sin(p.p) * 4) * dt; p.y += (p.vy + Math.cos(p.p * 0.8) * 3) * dt;
        if (p.x > w + 10) p.x = -10; if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
        const a = p.o * (.55 + .45 * Math.sin(p.p));
        ctx.fillStyle = `rgba(255, 245, 220, ${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x + ox * p.z * 12, p.y + oy * p.z * 8, p.s, 0, 6.2832); ctx.fill();
      }
    }
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - last) / 1000 || .016);
    last = t;
    if (!document.hidden) step(dt, t);
  }

  function stop() { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, w, h); }

  function applyResolved() {
    const next = resolveMode();
    if (next === mode && canvas.hidden === (next === 'off')) return;
    mode = next;
    canvas.hidden = mode === 'off';
    stop();
    if (mode === 'off' || reduced()) return;
    resize();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function set(next) {
    requestedMode = MODES.includes(next) ? next : 'off';
    applyResolved();
  }

  function setWeather(info) {
    weatherHint = info;
    if (requestedMode === 'auto') applyResolved();
  }

  function setParallax(on) {
    parallax = !!on;
    document.body?.classList.toggle('parallax-on', parallax && !reduced());
    if (!parallax) {
      tx = ty = 0;
      document.documentElement.style.setProperty('--px', '0px');
      document.documentElement.style.setProperty('--py', '0px');
    }
  }

  // Smooth rAF-batched pointer parallax shared between wallpaper layers, clock, and particles.
  addEventListener('pointermove', (e) => {
    if (!parallax || reduced() || document.hidden) return;
    tx = (e.clientX / innerWidth - 0.5) * 2;
    ty = (e.clientY / innerHeight - 0.5) * 2;
    if (!pxRaf) {
      pxRaf = requestAnimationFrame(() => {
        pxRaf = 0;
        const rs = document.documentElement.style;
        rs.setProperty('--px', `${(tx * 10).toFixed(1)}px`);
        rs.setProperty('--py', `${(ty * 7).toFixed(1)}px`);
      });
    }
  }, { passive: true });

  // Tie ambient sound softly to Pomodoro state events.
  let pomoSync = true;
  addEventListener('bettertab:pomo', (e) => {
    if (!pomoSync) return;
    const { running, phase } = e.detail || {};
    audio.setPomoPaused(!running || phase !== 'focus');
  });

  addEventListener('resize', () => { if (mode !== 'off') resize(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (mode !== 'off' && !reduced()) { last = performance.now(); raf = requestAnimationFrame(loop); }
  });

  canvas.hidden = true;
  return {
    set, setWeather, setParallax,
    setSound: (s, opts) => audio.setSound(s, opts),
    setVolume: (v) => audio.setVolume(v),
    setPomoSync: (on) => { pomoSync = !!on; if (!pomoSync) audio.setPomoPaused(false); },
    resumeAudio: () => audio.resume(),
    modes: MODES, sounds: SOUNDS,
    get mode() { return requestedMode; },
    get activeMode() { return mode; },
    get sound() { return audio.sound; },
    get volume() { return audio.volume; },
  };
}
