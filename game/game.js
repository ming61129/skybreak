/* Skybreak — Booth Aim Challenge
 * Original HTML5 canvas game. All art and sound are generated in code.
 * Bundled fonts: Orbitron and Chakra Petch (SIL Open Font License).
 */
(() => {
  "use strict";

  const W = 1280, H = 720;
  const ROUND = 75;
  const GOAL = 24000;
  const RESULTS_IDLE = 22;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const COL = {
    cyan: "#5ce1ff",
    gold: "#ffd166",
    mine: "#ff4d6d",
    white: "#f4fbff",
    dim: "#9fb6d4",
    good: "#7dffb3",
  };

  const mem = {};
  const store = {
    get(k, fallback) {
      try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); }
      catch (e) { return k in mem ? mem[k] : fallback; }
    },
    set(k, v) {
      mem[k] = v;
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* memory only */ }
    },
  };
  const LB_KEY = "skybreak.leaderboard.v1";
  const MUTE_KEY = "skybreak.muted.v1";

  function loadBoard() {
    const b = store.get(LB_KEY, []);
    return Array.isArray(b) ? b.filter(r => r && typeof r.score === "number").slice(0, 8) : [];
  }
  function saveBoard(b) { store.set(LB_KEY, b.slice(0, 8)); }

  const AudioFX = (() => {
    let ac = null, master = null, musicGain = null, musicTimer = null, step = 0;
    let muted = !!store.get(MUTE_KEY, false);
    function ensure() {
      if (ac) { if (ac.state === "suspended") ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ac.destination);
      musicGain = ac.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      startMusic();
    }
    function tone(freq, dur, type, vol, slideTo, delay) {
      if (!ac) return;
      const t0 = ac.currentTime + (delay || 0);
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    function noise(dur, vol, freq) {
      if (!ac) return;
      const t0 = ac.currentTime;
      const n = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, n, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const f = ac.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = freq || 1200;
      const g = ac.createGain(); g.gain.value = vol || 0.2;
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0);
    }
    function startMusic() {
      if (musicTimer || !ac) return;
      const bass = [55, 55, 65.41, 49];
      const arp = [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 349.23];
      musicTimer = setInterval(() => {
        if (!ac || muted) { step++; return; }
        const t0 = ac.currentTime;
        if (step % 4 === 0) {
          const o = ac.createOscillator(); const g = ac.createGain();
          o.type = "triangle";
          o.frequency.value = bass[Math.floor(step / 8) % bass.length];
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
          o.connect(g); g.connect(musicGain); o.start(t0); o.stop(t0 + 0.45);
        }
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = "sine";
        o.frequency.value = arp[step % arp.length] * (step % 16 >= 8 ? 1.5 : 1);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        o.connect(g); g.connect(musicGain); o.start(t0); o.stop(t0 + 0.2);
        step++;
      }, 150);
    }
    return {
      getContext: () => ac,
      getMaster: () => master,
      unlock: ensure,
      get muted() { return muted; },
      toggle() {
        muted = !muted;
        store.set(MUTE_KEY, muted);
        if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ac.currentTime, 0.02);
        return muted;
      },
      hit(combo) {
        const base = 520 * Math.pow(2, Math.min(combo, 20) / 24);
        tone(base, 0.12, "triangle", 0.22, base * 1.5);
        tone(base * 2, 0.08, "sine", 0.08);
      },
      gold() { tone(880, 0.16, "square", 0.08, 1320); tone(1320, 0.18, "sine", 0.12, 1760, 0.04); },
      miss() { tone(180, 0.12, "sawtooth", 0.08, 90); },
      mine() { noise(0.28, 0.35, 500); tone(140, 0.3, "sawtooth", 0.16, 50); },
      expire() { tone(300, 0.08, "sine", 0.04, 200); },
      count(last) { tone(last ? 880 : 520, last ? 0.35 : 0.14, "square", 0.1); },
      ui() { tone(640, 0.07, "triangle", 0.1, 820); },
      win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, "triangle", 0.16, null, i * 0.11)); },
      lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.4, "triangle", 0.14, null, i * 0.16)); },
    };
  })();

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function panel(x, y, w, h, r, fill, stroke) {
    roundRect(x, y, w, h, r);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = 1.5; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function text(str, x, y, size, color, align, font, weight) {
    ctx.font = (weight || 700) + " " + size + "px " + (font || '"Chakra Petch", sans-serif');
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(str, x, y);
  }
  function glowText(str, x, y, size, color, glow, align, font) {
    ctx.save();
    ctx.shadowColor = glow; ctx.shadowBlur = 24;
    text(str, x, y, size, color, align, font || '"Orbitron", sans-serif', 800);
    ctx.restore();
  }

  const stars = Array.from({ length: 90 }, () => ({
    x: Math.random() * W, y: Math.random() * H * 0.72, r: rand(0.4, 1.6), p: rand(0, Math.PI * 2), s: rand(0.6, 2.2),
  }));
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: rand(-100, W), y: rand(430, 640), s: rand(0.7, 1.5), v: rand(6, 16) * (i % 2 ? 1 : -1), a: rand(0.05, 0.12),
  }));
  const shards = Array.from({ length: 10 }, () => ({
    x: rand(0, W), y: rand(80, 640), s: rand(6, 16), v: rand(8, 22), rot: rand(0, 6), vr: rand(-0.6, 0.6),
  }));

  function drawBackground(dt, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#050b1c");
    g.addColorStop(0.45, "#0a2344");
    g.addColorStop(0.78, "#123a62");
    g.addColorStop(1, "#07182c");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    const hg = ctx.createRadialGradient(W * 0.5, H * 0.78, 20, W * 0.5, H * 0.78, 520);
    hg.addColorStop(0, "rgba(80, 190, 255, 0.22)");
    hg.addColorStop(1, "rgba(80, 190, 255, 0)");
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
      ctx.globalAlpha = a;
      ctx.fillStyle = "#d7f3ff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(4, 12, 28, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, H);
    const skyline = [560, 520, 545, 470, 500, 430, 490, 510, 455, 540, 500, 575];
    for (let i = 0; i <= skyline.length; i++) {
      const x = (i / skyline.length) * W;
      const y = skyline[i % skyline.length];
      ctx.lineTo(x, y);
      ctx.lineTo(x + W / skyline.length * 0.55, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.rect(0, 600, W, 120); ctx.clip();
    const fg = ctx.createLinearGradient(0, 600, 0, H);
    fg.addColorStop(0, "rgba(10, 40, 70, 0.0)");
    fg.addColorStop(1, "rgba(6, 20, 40, 0.85)");
    ctx.fillStyle = fg; ctx.fillRect(0, 600, W, 120);
    ctx.strokeStyle = "rgba(92, 225, 255, 0.16)";
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * 40, 600);
      ctx.lineTo(W / 2 + i * 150, H);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const y = 612 + i * i * 5.2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x > W + 220) c.x = -220;
      if (c.x < -220) c.x = W + 220;
      ctx.fillStyle = "rgba(180, 220, 255, " + c.a + ")";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 120 * c.s, 28 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 50 * c.s, c.y - 12 * c.s, 70 * c.s, 26 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 55 * c.s, c.y - 6 * c.s, 60 * c.s, 22 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const sh of shards) {
      sh.y -= sh.v * dt; sh.rot += sh.vr * dt;
      if (sh.y < -30) { sh.y = H + 20; sh.x = rand(0, W); }
      ctx.save();
      ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
      ctx.strokeStyle = "rgba(140, 220, 255, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -sh.s); ctx.lineTo(sh.s * 0.7, 0); ctx.lineTo(0, sh.s); ctx.lineTo(-sh.s * 0.7, 0);
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
  }

  const S = {
    mode: "title",
    time: 0,
    modeT: 0,
    idle: 0,
    elapsed: 0,
    left: ROUND,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    misses: 0,
    mineHits: 0,
    expired: 0,
    goldHits: 0,
    reactSum: 0,
    reactN: 0,
    spawnT: 0,
    targets: [],
    particles: [],
    floats: [],
    rings: [],
    shake: 0,
    flash: 0,
    flashColor: "255,80,110",
    won: false,
    goalHit: false,
    pendingRank: -1,
    initials: ["A", "A", "A"],
    slot: 0,
    board: loadBoard(),
    newBest: false,
    banner: "",
    bannerT: 0,
    attract: [],
    attractT: 0,
  };

  const mouse = { x: W / 2, y: H / 2, down: false, inside: false };
  const buttons = [];

  function mult() { return Math.min(5, 1 + Math.floor(S.combo / 5)); }
  function accuracy() {
    const shots = S.hits + S.misses + S.mineHits;
    if (!shots) return 100;
    return Math.round((S.hits / shots) * 100);
  }
  function avgReact() {
    if (!S.reactN) return 0;
    return Math.round((S.reactSum / S.reactN) * 1000);
  }

  function resetRun() {
    S.elapsed = 0; S.left = ROUND; S.score = 0; S.combo = 0; S.bestCombo = 0;
    S.hits = 0; S.misses = 0; S.mineHits = 0; S.expired = 0; S.goldHits = 0;
    S.reactSum = 0; S.reactN = 0; S.spawnT = 0.15;
    S.targets = []; S.particles = []; S.floats = []; S.rings = [];
    S.shake = 0; S.flash = 0; S.won = false; S.goalHit = false;
    S.pendingRank = -1; S.newBest = false; S.banner = ""; S.bannerT = 0;
    S.initials = ["A", "A", "A"]; S.slot = 0;
  }

  function go(mode) { S.mode = mode; S.modeT = 0; S.idle = 0; }

  function beginCountdown() {
    resetRun();
    go("count");
    AudioFX.count(false);
  }

  function startPlay() {
    go("play");
    S.elapsed = 0; S.left = ROUND;
  }

  function qualifies(score) {
    if (score <= 0) return false;
    if (S.board.length < 8) return true;
    return score > S.board[S.board.length - 1].score;
  }

  function insertScore(initials) {
    const entry = {
      initials: initials || "FAN",
      score: S.score,
      acc: accuracy(),
      won: S.won,
      at: Date.now(),
    };
    S.board.push(entry);
    S.board.sort((a, b) => b.score - a.score || a.at - b.at);
    S.board = S.board.slice(0, 8);
    saveBoard(S.board);
    S.pendingRank = S.board.indexOf(entry);
    S.newBest = S.pendingRank === 0;
  }

  function finishRun() {
    S.won = S.score >= GOAL;
    S.targets = [];
    if (S.won) AudioFX.win(); else AudioFX.lose();
    if (qualifies(S.score)) go("initials");
    else { S.pendingRank = -1; go("results"); }
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(speed * 0.3, speed);
      S.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.35, 0.7), max: 0.7, r: rand(2, 4.5), color,
      });
    }
  }
  function floatText(x, y, str, color, size) {
    S.floats.push({ x, y, str, color, size: size || 26, life: 0.9, max: 0.9 });
  }

  function difficulty() { return clamp(S.elapsed / ROUND, 0, 1); }

  function spawnTarget(list, attract) {
    const d = attract ? 0.2 : difficulty();
    const roll = Math.random();
    let kind = "core";
    const mineChance = attract ? 0.12 : (S.elapsed < 10 ? 0 : lerp(0.10, 0.24, d));
    const goldChance = attract ? 0.2 : lerp(0.16, 0.28, d);
    if (roll < mineChance) kind = "mine";
    else if (roll < mineChance + goldChance) kind = "gold";

    const r = kind === "gold" ? lerp(26, 20, d) : kind === "mine" ? 30 : lerp(36, 26, d);
    const life = kind === "gold" ? lerp(2.1, 1.45, d) : kind === "mine" ? lerp(2.6, 1.9, d) : lerp(2.3, 1.5, d);
    let x = 0, y = 0, ok = false;
    for (let tries = 0; tries < 24 && !ok; tries++) {
      x = rand(80 + r, W - 80 - r);
      y = rand(160 + r, H - 70 - r);
      ok = list.every(t => Math.hypot(t.x - x, t.y - y) > t.r + r + 26);
    }
    const ang = rand(0, Math.PI * 2);
    const spd = kind === "gold" ? lerp(70, 150, d) : kind === "core" && d > 0.55 ? lerp(0, 55, (d - 0.55) / 0.45) : 0;
    list.push({
      kind, x, y, r, life, age: 0,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      spin: rand(0, Math.PI * 2),
      born: S.elapsed,
    });
  }

  function updateTargets(dt) {
    const d = difficulty();
    S.spawnT -= dt;
    const maxT = 4 + Math.floor(d * 4);
    if (S.spawnT <= 0 && S.targets.length < maxT) {
      spawnTarget(S.targets, false);
      S.spawnT = lerp(0.40, 0.22, d) * rand(0.85, 1.15);
    }
    for (let i = S.targets.length - 1; i >= 0; i--) {
      const t = S.targets[i];
      t.age += dt;
      t.spin += dt * (t.kind === "mine" ? 1.6 : 0.8);
      t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < 60 + t.r || t.x > W - 60 - t.r) { t.vx *= -1; t.x = clamp(t.x, 60 + t.r, W - 60 - t.r); }
      if (t.y < 150 + t.r || t.y > H - 56 - t.r) { t.vy *= -1; t.y = clamp(t.y, 150 + t.r, H - 56 - t.r); }
      if (t.age >= t.life) {
        S.targets.splice(i, 1);
        if (t.kind !== "mine") {
          S.expired++;
          if (S.combo > 0) S.combo = 0;
          AudioFX.expire();
        }
      }
    }
  }

  function hitTest(x, y) {
    let best = null, bestD = Infinity;
    for (const t of S.targets) {
      const dist = Math.hypot(t.x - x, t.y - y);
      const pad = t.kind === "mine" ? 2 : 8;
      if (dist <= t.r + pad && dist < bestD) { best = t; bestD = dist; }
    }
    return best;
  }

  function shoot(x, y) {
    if (S.mode !== "play") return;
    const t = hitTest(x, y);
    S.rings.push({ x, y, life: 0.28, max: 0.28, color: t ? (t.kind === "mine" ? COL.mine : COL.white) : "rgba(255,255,255,0.7)" });
    if (!t) {
      S.misses++;
      if (S.combo >= 5) floatText(x, y - 10, "COMBO LOST", COL.dim, 18);
      S.combo = 0;
      AudioFX.miss();
      return;
    }
    const idx = S.targets.indexOf(t);
    if (idx >= 0) S.targets.splice(idx, 1);
    if (t.kind === "mine") {
      S.mineHits++;
      S.combo = 0;
      S.score = Math.max(0, S.score - 150);
      S.shake = 10; S.flash = 0.35; S.flashColor = "255,70,100";
      burst(t.x, t.y, COL.mine, 18, 260);
      floatText(t.x, t.y - 20, "-150", COL.mine, 30);
      AudioFX.mine();
      return;
    }
    S.hits++;
    S.combo++;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    const react = Math.max(0, S.elapsed - t.born);
    S.reactSum += react; S.reactN++;
    const m = mult();
    const base = t.kind === "gold" ? 250 : 100;
    const quick = react < 0.45 ? 25 : 0;
    const gained = base * m + quick * m;
    S.score += gained;
    if (t.kind === "gold") { S.goldHits++; AudioFX.gold(); }
    else AudioFX.hit(S.combo);
    burst(t.x, t.y, t.kind === "gold" ? COL.gold : COL.cyan, t.kind === "gold" ? 22 : 14, 240);
    floatText(t.x, t.y - t.r - 6, "+" + gained + (m > 1 ? "  x" + m : ""), t.kind === "gold" ? COL.gold : COL.white, t.kind === "gold" ? 30 : 24);
    if (!S.goalHit && S.score >= GOAL) {
      S.goalHit = true;
      S.banner = "BOOTH TARGET CLEARED";
      S.bannerT = 1.8;
      AudioFX.win();
    }
  }

  function drawTarget(t) {
    const lifeLeft = 1 - t.age / t.life;
    const pop = t.age < 0.16 ? easeOut(t.age / 0.16) : 1;
    const fade = lifeLeft < 0.18 ? lifeLeft / 0.18 : 1;
    const scale = pop * (0.92 + 0.08 * fade);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.35 + 0.65 * fade;

    if (t.kind === "core") {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, t.r * 1.8);
      glow.addColorStop(0, "rgba(92,225,255,0.55)");
      glow.addColorStop(1, "rgba(92,225,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, t.r * 1.8, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = "rgba(180, 240, 255, 0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, t.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = COL.cyan;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, t.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeLeft); ctx.stroke();

      const body = ctx.createRadialGradient(-t.r * 0.3, -t.r * 0.3, 2, 0, 0, t.r);
      body.addColorStop(0, "#e9fbff");
      body.addColorStop(0.45, "#5ce1ff");
      body.addColorStop(1, "#1278a8");
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(0, 0, t.r * 0.78, 0, Math.PI * 2); ctx.fill();

      ctx.save(); ctx.rotate(t.spin);
      ctx.strokeStyle = "rgba(6, 30, 50, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -t.r * 0.42); ctx.lineTo(t.r * 0.32, 0); ctx.lineTo(0, t.r * 0.42); ctx.lineTo(-t.r * 0.32, 0);
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    } else if (t.kind === "gold") {
      const sp = Math.hypot(t.vx, t.vy) || 1;
      const tx = -t.vx / sp, ty = -t.vy / sp;
      const trail = ctx.createLinearGradient(0, 0, tx * t.r * 3.2, ty * t.r * 3.2);
      trail.addColorStop(0, "rgba(255, 209, 102, 0.55)");
      trail.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.strokeStyle = trail;
      ctx.lineWidth = t.r * 0.9;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx * t.r * 3.2, ty * t.r * 3.2); ctx.stroke();

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, t.r * 2);
      glow.addColorStop(0, "rgba(255, 209, 102, 0.6)");
      glow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, t.r * 2, 0, Math.PI * 2); ctx.fill();

      ctx.save(); ctx.rotate(t.spin * 0.6);
      ctx.strokeStyle = "#fff6dc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 === 0 ? t.r : t.r * 0.55;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, t.r);
      bg.addColorStop(0, "#fff8e0");
      bg.addColorStop(0.5, "#ffd166");
      bg.addColorStop(1, "#e08a00");
      ctx.fillStyle = bg;
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = "rgba(255, 230, 160, 0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, t.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeLeft); ctx.stroke();
    } else {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, t.r * 1.9);
      glow.addColorStop(0, "rgba(255, 77, 109, 0.5)");
      glow.addColorStop(1, "rgba(255, 77, 109, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, t.r * 1.9, 0, Math.PI * 2); ctx.fill();

      ctx.save(); ctx.rotate(t.spin);
      ctx.fillStyle = "#3a0a18";
      ctx.strokeStyle = "#ff8aa0";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 10;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? t.r * 1.18 : t.r * 0.78;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath(); ctx.arc(0, 0, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff0f3";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      const k = t.r * 0.26;
      ctx.beginPath();
      ctx.moveTo(-k, -k); ctx.lineTo(k, k);
      ctx.moveTo(k, -k); ctx.lineTo(-k, k);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParticles(dt) {
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life -= dt;
      if (p.life <= 0) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.96; p.vy *= 0.96;
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = S.floats.length - 1; i >= 0; i--) {
      const f = S.floats[i];
      f.life -= dt; f.y -= 42 * dt;
      if (f.life <= 0) { S.floats.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 6;
      text(f.str, f.x, f.y, f.size, f.color, "center", '"Chakra Petch", sans-serif', 700);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (let i = S.rings.length - 1; i >= 0; i--) {
      const r = S.rings[i];
      r.life -= dt;
      if (r.life <= 0) { S.rings.splice(i, 1); continue; }
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, 8 + k * 22, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    panel(24, 16, W - 48, 92, 16, "rgba(4, 12, 26, 0.72)", "rgba(120, 200, 255, 0.28)");

    text("SCORE", 48, 46, 16, COL.dim, "left", '"Chakra Petch", sans-serif', 600);
    text(String(S.score), 48, 88, 44, COL.white, "left", '"Chakra Petch", sans-serif', 700);

    text("TIME", W / 2, 44, 16, COL.dim, "center", '"Chakra Petch", sans-serif', 600);
    const urgent = S.left <= 10;
    text(S.left.toFixed(1), W / 2, 88, 44, urgent ? COL.mine : COL.white, "center", '"Chakra Petch", sans-serif', 700);

    const m = mult();
    text("COMBO", W - 268, 46, 16, COL.dim, "right", '"Chakra Petch", sans-serif', 600);
    text(String(S.combo), W - 268, 88, 40, m > 1 ? COL.gold : COL.white, "right", '"Chakra Petch", sans-serif', 700);
    panel(W - 250, 40, 78, 50, 10, m > 1 ? "rgba(255, 209, 102, 0.16)" : "rgba(255,255,255,0.06)", m > 1 ? "rgba(255,209,102,0.7)" : "rgba(255,255,255,0.18)");
    text("x" + m, W - 211, 76, 30, m > 1 ? COL.gold : COL.dim, "center", '"Chakra Petch", sans-serif', 700);

    text("ACC", W - 48, 46, 16, COL.dim, "right", '"Chakra Petch", sans-serif', 600);
    text(accuracy() + "%", W - 48, 86, 32, COL.cyan, "right", '"Chakra Petch", sans-serif', 700);

    const bx = 48, by = 116, bw = W - 96, bh = 8;
    roundRect(bx, by, bw, bh, 4);
    ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fill();
    const p = clamp(S.score / GOAL, 0, 1);
    if (p > 0) {
      roundRect(bx, by, Math.max(8, bw * p), bh, 4);
      ctx.fillStyle = S.score >= GOAL ? COL.good : COL.cyan;
      ctx.fill();
    }
    text("BOOTH TARGET  " + GOAL, bx, 144, 14, COL.dim, "left", '"Chakra Petch", sans-serif', 600);
    text(S.score >= GOAL ? "CLEARED" : Math.max(0, GOAL - S.score) + " TO GO", bx + bw, 144, 14, S.score >= GOAL ? COL.good : COL.dim, "right", '"Chakra Petch", sans-serif', 600);

    if (S.bannerT > 0) {
      ctx.globalAlpha = clamp(S.bannerT / 0.4, 0, 1);
      glowText(S.banner, W / 2, 196, 34, COL.good, "rgba(125,255,179,0.8)", "center");
      ctx.globalAlpha = 1;
    }
  }

  function addButton(id, x, y, w, h) { buttons.push({ id, x, y, w, h }); }
  function buttonAt(x, y) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }
  function drawArrow(cx, cy, up) {
    ctx.beginPath();
    if (up) { ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 11, cy + 7); ctx.lineTo(cx - 11, cy + 7); }
    else { ctx.moveTo(cx, cy + 8); ctx.lineTo(cx + 11, cy - 7); ctx.lineTo(cx - 11, cy - 7); }
    ctx.closePath();
    ctx.fillStyle = COL.white;
    ctx.fill();
  }
  function drawButton(id, label, x, y, w, h, primary) {
    addButton(id, x, y, w, h);
    const hover = mouse.inside && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    ctx.save();
    if (primary) {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, hover ? "#8aecff" : "#5ce1ff");
      g.addColorStop(1, hover ? "#3cb8e6" : "#1f8fc4");
      ctx.shadowColor = "rgba(92,225,255,0.55)";
      ctx.shadowBlur = hover ? 28 : 16;
      roundRect(x, y, w, h, 14);
      ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0;
      text(label, x + w / 2, y + h / 2 + 11, 30, "#042033", "center", '"Orbitron", sans-serif', 800);
    } else {
      roundRect(x, y, w, h, 12);
      ctx.fillStyle = hover ? "rgba(92,225,255,0.18)" : "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = hover ? "rgba(92,225,255,0.9)" : "rgba(180,220,255,0.35)";
      ctx.stroke();
      text(label, x + w / 2, y + h / 2 + 8, 22, COL.white, "center", '"Chakra Petch", sans-serif', 700);
    }
    ctx.restore();
  }

  function drawLeaderboard(x, y, w, h, highlight) {
    panel(x, y, w, h, 18, "rgba(4, 12, 26, 0.70)", "rgba(120, 200, 255, 0.28)");
    text("LOCAL LEADERBOARD", x + 24, y + 40, 20, COL.cyan, "left", '"Orbitron", sans-serif', 700);
    text("Saved on this machine. No Wi-Fi needed.", x + 24, y + 64, 15, COL.dim, "left", '"Chakra Petch", sans-serif', 500);
    if (!S.board.length) {
      text("No scores yet.", x + w / 2, y + h / 2, 22, COL.dim, "center", '"Chakra Petch", sans-serif', 600);
      text("Be the first on the board.", x + w / 2, y + h / 2 + 32, 18, COL.dim, "center", '"Chakra Petch", sans-serif', 500);
      return;
    }
    const rows = Math.min(8, S.board.length);
    for (let i = 0; i < rows; i++) {
      const r = S.board[i];
      const ry = y + 100 + i * 46;
      const hot = highlight === i;
      if (hot) {
        roundRect(x + 14, ry - 28, w - 28, 40, 8);
        ctx.fillStyle = "rgba(255, 209, 102, 0.16)"; ctx.fill();
      }
      const rankCol = i === 0 ? COL.gold : COL.dim;
      text(String(i + 1).padStart(2, "0"), x + 26, ry, 22, rankCol, "left", '"Chakra Petch", sans-serif', 700);
      text(r.initials || "FAN", x + 78, ry, 22, hot ? COL.gold : COL.white, "left", '"Chakra Petch", sans-serif', 700);
      text(String(r.score), x + w - 26, ry, 24, hot ? COL.gold : COL.white, "right", '"Chakra Petch", sans-serif', 700);
    }
  }

  function drawLegend(x, y) {
    const items = [
      { kind: "core", label: "SKY CORE", sub: "+100   click it", vx: 0 },
      { kind: "gold", label: "GOLD COMET", sub: "+250   moves fast", vx: 40 },
      { kind: "mine", label: "STORM MINE", sub: "-150   do not click", vx: 0 },
    ];
    items.forEach((it, i) => {
      const cx = x + i * 230;
      drawTarget({ kind: it.kind, x: cx, y: y, r: 20, age: 1, life: 4, vx: it.vx, vy: 0, spin: S.time * 0.8 });
      text(it.label, cx + 36, y - 4, 17, it.kind === "mine" ? "#ffb3c0" : COL.white, "left", '"Chakra Petch", sans-serif', 700);
      text(it.sub, cx + 36, y + 18, 15, COL.dim, "left", '"Chakra Petch", sans-serif', 500);
    });
  }

  function drawTitle() {
    text("FAN BOOTH   ·   AIM & REACTION", 72, 108, 18, COL.cyan, "left", '"Chakra Petch", sans-serif', 700);
    glowText("SKYBREAK", 68, 204, 92, COL.white, "rgba(92,225,255,0.55)", "left");
    text("75 seconds. One mouse. Beat the booth target.", 74, 252, 26, "#d5e8ff", "left", '"Chakra Petch", sans-serif', 600);

    panel(72, 280, 700, 168, 16, "rgba(4, 12, 26, 0.55)", "rgba(120, 200, 255, 0.22)");
    text("HOW TO PLAY", 96, 314, 16, COL.cyan, "left", '"Chakra Petch", sans-serif', 700);
    text("Click the glowing cores before they fade.", 96, 344, 20, COL.white, "left", '"Chakra Petch", sans-serif', 500);
    text("Chain hits to raise your multiplier, up to x5.", 96, 372, 20, COL.white, "left", '"Chakra Petch", sans-serif', 500);
    text("Skip the red storm mines. Reach " + GOAL.toLocaleString("en-US") + " to win.", 96, 400, 20, COL.white, "left", '"Chakra Petch", sans-serif', 500);
    text("Mouse to aim and shoot    ·    Enter / Space to start", 96, 430, 18, COL.dim, "left", '"Chakra Petch", sans-serif', 500);

    drawButton("play", "PLAY", 72, 474, 250, 74, true);
    drawButton("mute", AudioFX.muted ? "SOUND OFF" : "SOUND ON", 340, 486, 160, 52, false);
    drawButton("full", "FULLSCREEN", 516, 486, 180, 52, false);

    drawLegend(100, 632);

    drawLeaderboard(820, 88, 400, 520, -1);

    text("Original fan booth game    ·    Esc returns here    ·    M mutes", W - 40, 700, 15, "rgba(180,210,240,0.75)", "right", '"Chakra Petch", sans-serif', 500);
  }

  function drawCount() {
    for (const t of S.targets) drawTarget(t);
    drawHud();
    ctx.fillStyle = "rgba(3, 8, 18, 0.45)";
    ctx.fillRect(0, 0, W, H);
    const n = Math.ceil(3 - S.modeT);
    const label = S.modeT >= 3 ? "GO" : String(Math.max(1, n));
    const frac = S.modeT >= 3 ? (S.modeT - 3) : (S.modeT % 1);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    const sc = 1 + (1 - clamp(frac, 0, 1)) * 0.15;
    ctx.scale(sc, sc);
    glowText(label, 0, 36, 140, label === "GO" ? COL.gold : COL.white, "rgba(92,225,255,0.7)", "center");
    ctx.restore();
    text("Get ready", W / 2, H / 2 + 110, 26, COL.dim, "center", '"Chakra Petch", sans-serif', 600);
  }

  function drawResults() {
    ctx.fillStyle = "rgba(3, 8, 18, 0.55)";
    ctx.fillRect(0, 0, W, H);

    const won = S.won;
    glowText(won ? "VICTORY" : "TIME'S UP", 72, 130, 72, won ? COL.good : "#ffd0d8", won ? "rgba(125,255,179,0.6)" : "rgba(255,107,129,0.55)", "left");
    text(won ? "You beat the booth target." : "The booth target was " + GOAL.toLocaleString("en-US") + ". Run it back.", 76, 172, 24, "#d5e8ff", "left", '"Chakra Petch", sans-serif', 600);

    panel(72, 200, 690, 300, 18, "rgba(4, 12, 26, 0.72)", "rgba(120, 200, 255, 0.28)");
    text("FINAL SCORE", 100, 240, 16, COL.dim, "left", '"Chakra Petch", sans-serif', 600);
    glowText(String(S.score), 98, 312, 72, COL.white, "rgba(92,225,255,0.45)", "left", '"Chakra Petch", sans-serif');
    if (S.newBest) {
      panel(430, 250, 160, 36, 8, "rgba(255,209,102,0.18)", "rgba(255,209,102,0.8)");
      text("NEW BEST", 510, 275, 18, COL.gold, "center", '"Orbitron", sans-serif', 700);
    } else if (S.pendingRank >= 0) {
      text("RANK #" + (S.pendingRank + 1), 440, 276, 24, COL.gold, "left", '"Chakra Petch", sans-serif', 700);
    }

    const stats = [
      ["ACCURACY", accuracy() + "%"],
      ["BEST COMBO", String(S.bestCombo)],
      ["AVG REACTION", avgReact() ? avgReact() + " ms" : "-"],
      ["TARGETS HIT", String(S.hits)],
      ["MINES HIT", String(S.mineHits)],
      ["FADED", String(S.expired)],
    ];
    stats.forEach((st, i) => {
      const cx = 100 + (i % 3) * 220;
      const cy = 360 + Math.floor(i / 3) * 70;
      text(st[0], cx, cy, 15, COL.dim, "left", '"Chakra Petch", sans-serif', 600);
      text(st[1], cx, cy + 32, 30, COL.white, "left", '"Chakra Petch", sans-serif', 700);
    });

    drawButton("again", "PLAY AGAIN", 72, 528, 280, 72, true);
    drawButton("title", "TITLE", 372, 538, 160, 54, false);

    const leftIdle = Math.max(0, Math.ceil(RESULTS_IDLE - S.idle));
    text("Returning to title in " + leftIdle + "s if nobody plays", 76, 640, 16, COL.dim, "left", '"Chakra Petch", sans-serif', 500);

    drawLeaderboard(820, 88, 400, 520, S.pendingRank);
  }

  function drawInitials() {
    ctx.fillStyle = "rgba(3, 8, 18, 0.62)";
    ctx.fillRect(0, 0, W, H);
    glowText(S.won ? "VICTORY" : "TIME'S UP", W / 2, 120, 56, S.won ? COL.good : "#ffd0d8", "rgba(92,225,255,0.4)", "center");
    text("Score " + S.score + "   ·   you made the local leaderboard", W / 2, 164, 24, "#d5e8ff", "center", '"Chakra Petch", sans-serif', 600);
    text("ENTER YOUR INITIALS", W / 2, 220, 20, COL.cyan, "center", '"Orbitron", sans-serif', 700);

    for (let i = 0; i < 3; i++) {
      const x = W / 2 - 210 + i * 150;
      const active = S.slot === i;
      drawButton("up" + i, "", x, 244, 110, 48, false); drawArrow(x + 55, 268, true);
      panel(x, 304, 110, 110, 16, active ? "rgba(92,225,255,0.16)" : "rgba(4,12,26,0.75)", active ? COL.cyan : "rgba(180,220,255,0.35)");
      text(S.initials[i], x + 55, 382, 64, COL.white, "center", '"Orbitron", sans-serif', 800);
      drawButton("down" + i, "", x, 426, 110, 48, false); drawArrow(x + 55, 450, false);
      addButton("slot" + i, x, 304, 110, 110);
    }
    drawButton("save", "SAVE SCORE", W / 2 - 150, 510, 300, 70, true);
    text("Click a letter, use the arrows, or type.   Enter saves.", W / 2, 616, 18, COL.dim, "center", '"Chakra Petch", sans-serif', 500);
  }

  function drawCrosshair() {
    if (!mouse.inside) return;
    if (S.mode !== "play" && S.mode !== "count") return;
    const x = mouse.x, y = mouse.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = COL.cyan;
    ctx.beginPath();
    ctx.moveTo(-18, 0); ctx.lineTo(-6, 0);
    ctx.moveTo(18, 0); ctx.lineTo(6, 0);
    ctx.moveTo(0, -18); ctx.lineTo(0, -6);
    ctx.moveTo(0, 18); ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.fillStyle = COL.white;
    ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (W / rect.width),
      y: (ev.clientY - rect.top) * (H / rect.height),
    };
  }

  function cycleLetter(i, dir) {
    const code = S.initials[i].charCodeAt(0) - 65;
    S.initials[i] = String.fromCharCode(65 + (code + dir + 26) % 26);
    S.slot = i;
    AudioFX.ui();
  }

  function activate(id) {
    AudioFX.unlock();
    if (id === "play" || id === "again") { beginCountdown(); return; }
    if (id === "title") { go("title"); return; }
    if (id === "mute") { AudioFX.toggle(); return; }
    if (id === "full") { toggleFull(); return; }
    if (id === "save") { insertScore(S.initials.join("")); go("results"); return; }
    if (id && id.startsWith("up")) { cycleLetter(+id.slice(2), 1); return; }
    if (id && id.startsWith("down")) { cycleLetter(+id.slice(4), -1); return; }
    if (id && id.startsWith("slot")) { S.slot = +id.slice(4); AudioFX.ui(); return; }
  }

  function toggleFull() {
    const el = document.documentElement;
    if (!document.fullscreenElement) { if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); }
    else if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }

  canvas.addEventListener("pointermove", ev => {
    const p = canvasPoint(ev);
    mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
    S.idle = 0;
  });
  canvas.addEventListener("pointerleave", () => { mouse.inside = false; });
  canvas.addEventListener("pointerdown", ev => {
    ev.preventDefault();
    AudioFX.unlock();
    const p = canvasPoint(ev);
    mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
    S.idle = 0;
    const b = buttonAt(p.x, p.y);
    if (b) { activate(b.id); return; }
    if (S.mode === "title") { beginCountdown(); return; }
    if (S.mode === "results") { beginCountdown(); return; }
    if (S.mode === "play") shoot(p.x, p.y);
  });
  window.addEventListener("keydown", ev => {
    AudioFX.unlock();
    S.idle = 0;
    const k = ev.key;
    if (k === "m" || k === "M") { AudioFX.toggle(); return; }
    if (k === "f" || k === "F") { toggleFull(); return; }
    if (k === "Escape") {
      if (S.mode === "initials") { insertScore("FAN"); go("results"); return; }
      if (S.mode !== "title") { go("title"); S.targets = []; }
      return;
    }
    if (S.mode === "title" && (k === "Enter" || k === " ")) { ev.preventDefault(); beginCountdown(); return; }
    if (S.mode === "results" && (k === "Enter" || k === " ")) { ev.preventDefault(); beginCountdown(); return; }
    if (S.mode === "initials") {
      if (k === "Enter") { insertScore(S.initials.join("")); go("results"); return; }
      if (k === "ArrowRight" || k === "Tab") { ev.preventDefault(); S.slot = (S.slot + 1) % 3; return; }
      if (k === "ArrowLeft") { S.slot = (S.slot + 2) % 3; return; }
      if (k === "ArrowUp") { cycleLetter(S.slot, 1); return; }
      if (k === "ArrowDown") { cycleLetter(S.slot, -1); return; }
      if (/^[a-zA-Z]$/.test(k)) {
        S.initials[S.slot] = k.toUpperCase();
        S.slot = Math.min(2, S.slot + 1);
        AudioFX.ui();
      }
    }
    if (S.mode === "title" && ev.shiftKey && (k === "C" || k === "c")) {
      S.board = []; saveBoard(S.board);
    }
  });

  function updateAttract(dt) {
    S.attractT -= dt;
    if (S.attractT <= 0 && S.attract.length < 4) {
      spawnTarget(S.attract, true);
      const t = S.attract[S.attract.length - 1];
      // keep attract targets on the right side, behind the leaderboard area is ok but avoid covering title text
      if (t) { t.x = rand(860, 1180); t.y = rand(180, 560); t.life = 3.2; }
      S.attractT = 0.9;
    }
    for (let i = S.attract.length - 1; i >= 0; i--) {
      const t = S.attract[i];
      t.age += dt; t.spin += dt;
      if (t.age >= t.life) S.attract.splice(i, 1);
    }
  }

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);
    S.time += dt;
    S.modeT += dt;
    S.idle += dt;
    buttons.length = 0;

    if (S.mode === "count") {
      const prev = Math.ceil(3 - (S.modeT - dt));
      const cur = Math.ceil(3 - S.modeT);
      if (S.modeT < 3 && cur < prev && cur >= 1) AudioFX.count(false);
      if (S.modeT >= 3 && S.modeT - dt < 3) AudioFX.count(true);
      if (S.modeT >= 3.45) startPlay();
    }

    if (S.mode === "play") {
      S.elapsed += dt;
      S.left = Math.max(0, ROUND - S.elapsed);
      updateTargets(dt);
      if (S.bannerT > 0) S.bannerT -= dt;
      if (S.elapsed >= ROUND) finishRun();
    }

    if (S.mode === "title") updateAttract(dt);
    if (S.mode === "results" && S.idle >= RESULTS_IDLE) go("title");
    if (S.mode === "initials" && S.idle >= RESULTS_IDLE) { insertScore("FAN"); go("results"); }

    let sx = 0, sy = 0;
    if (S.shake > 0) {
      S.shake = Math.max(0, S.shake - dt * 28);
      sx = rand(-S.shake, S.shake); sy = rand(-S.shake, S.shake);
    }
    ctx.save();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.translate(sx, sy);
    drawBackground(dt, S.time);

    if (S.mode === "title") {
      drawTitle();
    } else if (S.mode === "count") {
      drawCount();
    } else if (S.mode === "play") {
      for (const t of S.targets) drawTarget(t);
      drawParticles(dt);
      drawHud();
    } else if (S.mode === "results") {
      drawParticles(dt);
      drawResults();
    } else if (S.mode === "initials") {
      drawInitials();
    }
    ctx.restore();

    if (S.flash > 0) {
      S.flash = Math.max(0, S.flash - dt);
      ctx.save();
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.fillStyle = "rgba(" + S.flashColor + ", " + (S.flash * 0.45) + ")";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    canvas.style.cursor = (S.mode === "play" || S.mode === "count") ? "none" : "default";
    ctx.save();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    drawCrosshair();
    ctx.restore();
    requestAnimationFrame(frame);
  }

  function fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.round(W * scale) + "px";
    canvas.style.height = Math.round(H * scale) + "px";
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
  }
  window.addEventListener("resize", fit);
  fit();

  window.SKYBREAK_AUDIO = AudioFX;
  window.SKYBREAK = {
    state: () => ({
      mode: S.mode, score: S.score, left: +S.left.toFixed(2), combo: S.combo, won: S.won,
      hits: S.hits, misses: S.misses, mineHits: S.mineHits, expired: S.expired, accuracy: accuracy(),
      bestCombo: S.bestCombo, goal: GOAL, round: ROUND,
    }),
    targets: () => S.targets.map(t => ({ kind: t.kind, x: t.x, y: t.y, r: t.r })),
    buttons: () => buttons.map(b => ({ ...b })),
    start: () => beginCountdown(),
    board: () => S.board.slice(),
  };

  requestAnimationFrame(frame);
})();
