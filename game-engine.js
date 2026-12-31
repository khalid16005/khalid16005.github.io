/* Kestrel Game Engine. Runs inside the game window, with three.js (THREE) loaded first.
   K = helpers for any game (Code mode uses these).  KestrelGame.start(spec) = ready-made games (Quick mode). */
(function () {
  "use strict";
  const CFG = window.KCFG || {};
  const ALONE = window.parent === window;
  if (ALONE) { const m = location.hash.match(/level=(\d+)/), b = (() => { try { return Number(localStorage.getItem("kestrel-best:" + document.title)) || 0; } catch (e) { return 0; } })(); if (m) { CFG.level = Number(m[1]); CFG.autostart = true; } CFG.best = Math.max(CFG.best || 0, b); }
  const post = m => {
    if (ALONE) {
      if (m.type === "result") { try { localStorage.setItem("kestrel-best:" + document.title, Math.max(CFG.best || 0, m.score)); } catch (e) {} }
      if (m.type === "restart" || m.type === "next") { location.hash = "level=" + ((CFG.level || 1) + (m.type === "next" ? 1 : 0)); location.reload(); }
      return;
    } try { parent.postMessage(Object.assign({ kg: 1, run: CFG.run }, m), "*"); } catch (e) {} };
  const touch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;

  /* ---------- page, renderer, camera ---------- */
  const css = document.createElement("style");
  css.textContent = `
  html,body{margin:0;height:100%;overflow:hidden;background:#000;touch-action:none;-webkit-user-select:none;user-select:none;font:15px/1.4 system-ui,-apple-system,sans-serif;color:#fff}
  canvas{display:block}
  .k-hud{position:fixed;top:10px;left:10px;right:10px;display:flex;gap:8px;flex-wrap:wrap;pointer-events:none;z-index:5}
  .k-hud span{background:rgba(8,12,30,.6);padding:5px 11px;border-radius:10px;border:1px solid rgba(150,180,255,.22);font-weight:600;font-size:14px}
  .k-card{position:fixed;inset:0;display:grid;place-items:center;z-index:9;background:rgba(5,8,22,.62)}
  .k-card>div{background:rgba(14,20,48,.92);border:1px solid rgba(140,170,255,.35);border-radius:20px;padding:24px 22px;max-width:min(380px,86vw);text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4)}
  .k-card h1{margin:0 0 8px;font-size:26px;line-height:1.1}
  .k-card p{margin:0 0 14px;color:#c9d4ff}
  .k-card small{display:block;color:#93a3d8;margin-top:12px;font-size:12px}
  .k-card button{background:#1d4ed8;color:#fff;border:0;border-radius:12px;font:600 16px system-ui;padding:12px 26px;cursor:pointer}
  .k-joy{position:fixed;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;background:rgba(10,16,40,.28);border:2px solid rgba(255,255,255,.55);box-shadow:0 2px 12px rgba(0,0,0,.25);z-index:6;touch-action:none}
  .k-knob{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.8);box-shadow:0 2px 8px rgba(0,0,0,.3)}
  .k-btn{position:fixed;right:28px;bottom:40px;width:78px;height:78px;border-radius:50%;background:rgba(29,78,216,.75);border:2px solid rgba(255,255,255,.45);color:#fff;font:700 24px system-ui;z-index:6;touch-action:none}
  .k-btn.on{background:rgba(29,78,216,1);transform:scale(.94)}`;
  document.head.appendChild(css);

  // Phones: fewer pixels and no smoothing, so the game uses far less graphics memory.
  const R = new THREE.WebGLRenderer({ antialias: !touch, powerPreference: touch ? "default" : "high-performance" });
  // V42: colours are mixed in linear light and tone-mapped, so bright scenes keep their detail.
  THREE.ColorManagement.legacyMode = false; THREE.ColorManagement.enabled = true; R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.98;
  R.setPixelRatio(CFG.lowGfx ? 0.85 : touch ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2));
  R.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); post({ type: "lost" }); });
  R.setSize(innerWidth, innerHeight);
  document.body.appendChild(R.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1500);
  camera.position.set(0, 10, 15); camera.lookAt(0, 0, 0);
  addEventListener("resize", () => { R.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  const RU = CFG.lang === "ru" ? { "You win!": "Победа!", "Game over": "Игра окончена", "Play": "Играть", "Play again": "Ещё раз", "Next level": "Следующий уровень", "Ready?": "Готов?",
    "Move with the joystick. Press A for action.": "Двигайся джойстиком. Кнопка A — действие.", "Move with arrows or WASD. Space for action.": "Стрелки или WASD — движение. Пробел — действие.",
    "Score": "Очки", "Lives": "Жизни", "Goal": "Цель", "Survive": "Продержись", "Time": "Время", "Find the exit": "Найди выход", "Best": "Рекорд", "Level": "Уровень", "Length": "Длина", "Climb to the flag": "Доберись до флага", "Height": "Высота",
    "Coins": "Монеты", "Gems": "Кристаллы", "Stars": "Звёзды", "Left": "Осталось", "Blue": "Синий", "Red": "Красный", "New record!": "Новый рекорд!",
    "Collect everything and stay away from the enemies.": "Собери всё и держись подальше от врагов.", "Find your way through the maze.": "Найди выход из лабиринта.", "Fly, dodge and blast everything in your way.": "Лети, уворачивайся и сбивай всё на пути.", "Run, switch lanes and jump over obstacles.": "Беги, меняй полосы и прыгай через препятствия.",
    "Steer through traffic. Push forward to speed up.": "Лавируй в потоке. Толкай джойстик вперёд, чтобы ускориться.", "Jump from platform to platform and reach the flag.": "Прыгай по платформам и доберись до флага.", "Eat to grow longer. Don't hit the walls or yourself.": "Ешь и расти. Не врезайся в стены и в себя.",
    "Great job!": "Отлично!", "Try again!": "Попробуй ещё раз!", "You ran out of lives.": "Жизни закончились.", "You crashed!": "Авария!", "You collected them all!": "Ты собрал всё!", "You survived!": "Ты выжил!", "Time's up!": "Время вышло!", "You reached the top!": "Ты на вершине!", "You fell too many times.": "Слишком много падений.", "The enemies got you.": "Враги победили.", "The snake crashed.": "Змейка врезалась.", "You reached the finish line!": "Финиш!", "You crossed the finish line!": "Финиш!", "You found the exit!": "Ты нашёл выход!" } : null;
  const tr = t => { if (!RU || t == null) return t; t = String(t); if (RU[t]) return RU[t]; t = t.replace(/^(Time|Survive) (\d+)s$/, "$1 $2 с"); return t.replace(/^(Score|Lives|Goal|Survive|Time|Best|Level|Length|Height|Coins|Gems|Stars|Left)\b/, m => RU[m] || m).replace(/^(Blue|Red):/, m => (RU[m.slice(0, -1)] || m.slice(0, -1)) + ":"); };
  const K = window.K = { THREE, scene, camera, renderer: R, frames: 0, state: "ready", score: 0, touch };

  /* ---------- HUD and cards ---------- */
  const hud = document.createElement("div"); hud.className = "k-hud"; document.body.appendChild(hud);
  K.hud = (...parts) => { hud.innerHTML = ""; for (const p of parts.flat()) { if (p === "" || p == null) continue; const s = document.createElement("span"); s.textContent = tr(String(p)); hud.appendChild(s); } };
  function card(title, text, btn, onClick, small, onClick2) {
    if (typeof small === "string" && typeof onClick2 === "function") { const c = card(title, text, btn, onClick); const b2 = document.createElement("button"); b2.textContent = tr(small); b2.style.cssText = "background:transparent;border:1px solid rgba(160,190,255,.5);margin-left:8px"; b2.addEventListener("click", e => { e.preventDefault(); c.remove(); onClick2(); }); c.querySelector("button").after(b2); return c; }
    const c = document.createElement("div"); c.className = "k-card";
    const box = document.createElement("div");
    const h = document.createElement("h1"); h.textContent = tr(title); box.appendChild(h);
    if (text) { const p = document.createElement("p"); p.textContent = String(text).split("  ").map(tr).join("  "); box.appendChild(p); }
    const b = document.createElement("button"); b.textContent = tr(btn); box.appendChild(b);
    if (small) { const s = document.createElement("small"); s.textContent = tr(small); box.appendChild(s); }
    c.appendChild(box); document.body.appendChild(c);
    const go = e => { if (e) e.preventDefault(); if (!c.isConnected) return; c.remove(); removeEventListener("keydown", key); cardGo = null; onClick(); };
    cardGo = () => go();
    const key = e => { if (e.key === " " || e.key === "Enter") go(e); };
    b.addEventListener("click", go); addEventListener("keydown", key);
    return c;
  }

  /* ---------- input: keys, joystick, action button ---------- */
  const keys = new Set();
  const inp = K.input = { x: 0, y: 0, action: false, actionPressed: false };
  const TWO = CFG.players === 2;
  const inp2 = K.input2 = { x: 0, y: 0 };
  let joy2 = { x: 0, y: 0 };
  let joy = { x: 0, y: 0 }, btnDown = false, prevAction = false;
  addEventListener("keydown", e => { keys.add(e.key.toLowerCase()); if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) e.preventDefault(); });
  addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  if (touch) {
    const base = document.createElement("div"); base.className = "k-joy";
    const knob = document.createElement("div"); knob.className = "k-knob"; base.appendChild(knob);
    const btn = document.createElement("button"); btn.className = "k-btn"; btn.textContent = "A";
    document.body.append(base, btn);
    if (TWO) {
      btn.style.display = "none";
      const b2 = document.createElement("div"); b2.className = "k-joy"; b2.style.left = "auto"; b2.style.right = "24px"; b2.style.borderColor = "rgba(255,120,120,.7)";
      const k2 = document.createElement("div"); k2.className = "k-knob"; b2.appendChild(k2); document.body.appendChild(b2);
      let id2 = null;
      const set2 = e => { const r = b2.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const d = Math.hypot(dx, dy), m = 48; if (d > m) { dx = dx / d * m; dy = dy / d * m; } k2.style.transform = `translate(${dx}px,${dy}px)`; joy2 = { x: dx / m, y: -dy / m }; };
      b2.addEventListener("pointerdown", e => { id2 = e.pointerId; b2.setPointerCapture(id2); set2(e); e.preventDefault(); });
      b2.addEventListener("pointermove", e => { if (e.pointerId === id2) set2(e); });
      const end2 = e => { if (e.pointerId === id2) { id2 = null; joy2 = { x: 0, y: 0 }; k2.style.transform = ""; } };
      b2.addEventListener("pointerup", end2); b2.addEventListener("pointercancel", end2);
    }
    let jid = null;
    const setJoy = (e) => {
      const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy), m = 48;
      if (d > m) { dx = dx / d * m; dy = dy / d * m; }
      knob.style.transform = `translate(${dx}px,${dy}px)`; joy = { x: dx / m, y: -dy / m };
    };
    base.addEventListener("pointerdown", e => { jid = e.pointerId; base.setPointerCapture(jid); setJoy(e); e.preventDefault(); });
    base.addEventListener("pointermove", e => { if (e.pointerId === jid) setJoy(e); });
    const endJoy = e => { if (e.pointerId === jid) { jid = null; joy = { x: 0, y: 0 }; knob.style.transform = ""; } };
    base.addEventListener("pointerup", endJoy); base.addEventListener("pointercancel", endJoy);
    btn.addEventListener("pointerdown", e => { btnDown = true; btn.classList.add("on"); btn.setPointerCapture(e.pointerId); e.preventDefault(); });
    const upB = () => { btnDown = false; btn.classList.remove("on"); };
    btn.addEventListener("pointerup", upB); btn.addEventListener("pointercancel", upB);
  }
  // hand control: the Kestrel page sends hand position and pinch/fist from the camera
  let hand = null, cardGo = null;
  addEventListener("message", e => {
    const d = e.data; if (!d || d.kg !== "hand") return;
    const wasAct = hand && hand.action;
    hand = d; hand.t = performance.now();
    if (cardGo && d.action && !wasAct) cardGo();
  });
  function readInput() {
    let x = joy.x, y = joy.y;
    if (hand && hand.seen && performance.now() - hand.t < 400) { x = hand.x; y = hand.y; }
    if ((!TWO && keys.has("arrowleft")) || keys.has("a")) x = -1;
    if ((!TWO && keys.has("arrowright")) || keys.has("d")) x = 1;
    if ((!TWO && keys.has("arrowup")) || keys.has("w")) y = 1;
    if ((!TWO && keys.has("arrowdown")) || keys.has("s")) y = -1;
    if (TWO) {
      let x2 = joy2.x, y2 = joy2.y;
      if (keys.has("arrowleft")) x2 = -1; if (keys.has("arrowright")) x2 = 1; if (keys.has("arrowup")) y2 = 1; if (keys.has("arrowdown")) y2 = -1;
      if (CFG.autotest) { x2 = Math.cos(K.time * 2); y2 = Math.sin(K.time * 2); }
      inp2.x = Math.max(-1, Math.min(1, x2)); inp2.y = Math.max(-1, Math.min(1, y2));
    }
    let action = btnDown || keys.has(" ") || keys.has("j") || keys.has("enter") || !!(hand && hand.seen && hand.action && performance.now() - hand.t < 400);
    if (CFG.autotest) { const t = Math.floor(K.time * 3); x = Math.sin(t * 1.7); y = Math.cos(t * 1.3); action = t % 2 === 0; }
    inp.x = Math.max(-1, Math.min(1, x)); inp.y = Math.max(-1, Math.min(1, y));
    inp.actionPressed = action && !prevAction; inp.action = action; prevAction = action;
  }

  /* ---------- sound ---------- */
  let AC = null;
  const tone = (f1, f2, dur, type, vol, delay) => {
    if (!AC) return; const t = AC.currentTime + (delay || 0);
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  K.sound = name => {
    try {
      if (name === "coin") { tone(880, 1320, 0.09, "square", 0.06); tone(1320, 1760, 0.1, "square", 0.05, 0.08); }
      else if (name === "hit") tone(220, 60, 0.3, "sawtooth", 0.1);
      else if (name === "boom") tone(160, 40, 0.25, "triangle", 0.12);
      else if (name === "shoot") tone(900, 300, 0.07, "square", 0.03);
      else if (name === "jump") tone(300, 700, 0.15, "sine", 0.08);
      else if (name === "win") [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, "square", 0.07, i * 0.13));
      else if (name === "lose") [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.98, 0.22, "triangle", 0.09, i * 0.16));
    } catch (e) {}
  };
  let musicT = null, beat = 0;
  const SCALES = { happy: [261.6, 293.7, 329.6, 392, 440], dark: [220, 261.6, 293.7, 329.6, 392] };
  function startMusic() {
    if (CFG.music === false || !AC || musicT || CFG.autotest) return;
    const sc = SCALES[["night", "space", "lava", "neon"].includes(CFG.theme) ? "dark" : "happy"];
    let t0 = AC.currentTime + 0.1; const bpm = 112, q = 60 / bpm / 2;
    musicT = setInterval(() => {
      while (t0 < AC.currentTime + 0.4) {
        const step = beat % 16, root = sc[[0, 0, 3, 4][Math.floor(beat / 16) % 4]] / 2;
        if (step % 4 === 0) tone(root / 2, root / 2, q * 1.8, "triangle", 0.035, t0 - AC.currentTime);
        if (step % 2 === 0) tone(sc[(beat * 3 + Math.floor(beat / 8)) % sc.length] * 2, sc[(beat * 3) % sc.length] * 2, q * 0.8, "square", 0.012, t0 - AC.currentTime);
        t0 += q; beat++;
      }
    }, 120);
  }
  function stopMusic() { clearInterval(musicT); musicT = null; }
  const unlockAudio = () => { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) {} };

  /* ---------- helpers ---------- */
  K.rand = (a, b) => a + Math.random() * (b - a);
  K.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  K.light = (sky, strength) => {
    const s = strength == null ? 1 : strength;
    const h = new THREE.HemisphereLight(0xffffff, new THREE.Color(sky || 0x445566).lerp(new THREE.Color(0x6a5a48), 0.45), 0.82 * s); scene.add(h);
    const d = new THREE.DirectionalLight(0xfff0d6, 1.75 * s); d.position.set(8, 20, 10); scene.add(d, d.target);
    const rim = new THREE.DirectionalLight(new THREE.Color(sky || 0x88aaff), 0.4 * s); rim.position.set(-9, 8, -12); scene.add(rim);
    if (!CFG.lowGfx) { d.castShadow = true; d.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(d.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 }); d.shadow.bias = -0.002; R.shadowMap.enabled = true; R.shadowMap.type = touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; d.shadow.normalBias = 0.03; K.sun = d; }
    return d;
  };
  K.ground = (color, size) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(size || 60, 1, size || 60), new THREE.MeshStandardMaterial({ color: color == null ? 0x55aa55 : color, roughness: 0.95, map: K.grain((size || 60) / 7) }));
    g.receiveShadow = true; g.position.y = -0.5; scene.add(g); return g;
  };
  // soft natural variation instead of one flat colour (a small tiling texture made on the device)
  K.grain = repeat => { const n = 128, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), im = x.createImageData(n, n), G = Array.from({ length: 5 }, (_, o) => { const m = 4 << o; return { m, v: Float32Array.from({ length: m * m }, Math.random) }; }); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, w = 0.5; for (const { m, v } of G) { const u = i / n * m, t = j / n * m, a = u | 0, b = t | 0, f = u - a, q = t - b, k = (p, r) => v[(r % m) * m + p % m], fx = f * f * (3 - 2 * f), fy = q * q * (3 - 2 * q); s += w * ((k(a, b) * (1 - fx) + k(a + 1, b) * fx) * (1 - fy) + (k(a, b + 1) * (1 - fx) + k(a + 1, b + 1) * fx) * fy); w *= 0.6; } const l = 206 + (s / 1.15 - 0.5) * 92; im.data.set([l, l, l, 255], (j * n + i) * 4); } x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; return t; };
  const parts = [];
  K.burst = (pos, color, n) => {
    for (let i = 0; i < (n || 12); i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: color || 0xffd23f, transparent: true }));
      m.position.copy(pos); scene.add(m);
      parts.push({ m, v: new THREE.Vector3(K.rand(-4, 4), K.rand(2, 7), K.rand(-4, 4)), life: 0.7 });
    }
  };

  /* ---------- game loop ---------- */
  const frameFns = [];
  K.onFrame = fn => { frameFns.push(fn); };
  K.time = 0;
  let ended = false;
  function end(win, msg) {
    if (ended || K.state !== "play") return; ended = true; K.state = "over";
    K.sound(win ? "win" : "lose"); stopMusic();
    post({ type: "result", win, score: K.score, level: CFG.level || 1 });
    const best = Math.max(CFG.best || 0, K.score), rec = K.score > (CFG.best || 0) && K.score > 0;
    setTimeout(() => {
      if (win) card("You win!", (msg || "") + (K.score ? "  Score: " + K.score : "") + (rec ? "  New record!" : ""), "Next level", () => post({ type: "next" }), "Play again", () => post({ type: "restart" }));
      else card("Game over", (msg || "") + (K.score ? "  Score: " + K.score : "") + (rec ? "  New record!" : best ? "  Best: " + best : ""), "Play again", () => post({ type: "restart" }));
    }, 500);
  }
  K.win = msg => end(true, msg || "Great job!");
  K.lose = msg => end(false, msg || "Try again!");
  function start() {
    unlockAudio(); K.state = "play"; startMusic();
    if (CFG.autotest) setTimeout(() => post({ type: "ok", frames: K.frames, objects: scene.children.length }), 2500);
  }
  K.begin = (title, intro) => {
    if (K._begun) return; K._begun = true;
    if (CFG.autotest || CFG.autostart) { start(); return; }
    card(title || "Ready?", intro || "", "Play", start, K.help || (touch ? "Move with the joystick. Press A for action." : "Move with arrows or WASD. Space for action."));
  };
  let last = performance.now(), badFn = new Set();
  function tickGame(dt) {
    if (K.state === "play") {
      K.time += dt; readInput();
      for (const fn of frameFns) {
        if (badFn.has(fn)) continue;
        try { fn(dt); } catch (e) { badFn.add(fn); post({ type: "error", msg: String(e && e.message || e), stack: String(e && e.stack || "").slice(0, 600) }); }
      }
    }
  }
  K.sim = (seconds, step) => { for (let t = 0; t < seconds && K.state === "play"; t += step || 1 / 30) tickGame(step || 1 / 30); }; // runs the rules without drawing, for tests
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    K.frames++;
    if (K.sun && K.focus) { // the shadow area follows the player, in whole steps so edges do not shimmer
      const f = K.focus, q = 52 / K.sun.shadow.mapSize.x, x = Math.round(f.x / q) * q, z = Math.round(f.z / q) * q; K.sun.target.position.set(x, 0, z); K.sun.position.set(x + 8, 20, z + 10);
    }
    if (K.sun && K.frames % 20 === 1) scene.traverse(o => { if (o.isMesh && !o.userData.sh) { o.userData.sh = 1; const b = o.material && (o.material.isMeshBasicMaterial || o.material.transparent); o.castShadow = !b; o.receiveShadow = !b; } });
    tickGame(dt);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt);
      p.m.material.opacity = Math.max(0, p.life / 0.7);
      if (p.life <= 0) { scene.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); parts.splice(i, 1); }
    }
    R.render(scene, camera);
  }
  requestAnimationFrame(loop);
  window.addEventListener("error", e => post({ type: "error", msg: String(e.message || e), line: e.lineno || 0 }));

  /* =================== Quick mode: ready-made games =================== */
  const THEMES = {
    sunny: { sky: 0x8fd3ff, ground: 0x6cc26c, wall: 0x3f8f4a, obst: 0x8a6a4a, fog: null, light: 1 },
    night: { sky: 0x0b1030, ground: 0x1d2b4f, wall: 0x2a3d6e, obst: 0x3a4c80, fog: 0x0b1030, light: 0.6, glow: true },
    space: { sky: 0x05060f, ground: 0x1a1c2e, wall: 0x2b2f4d, obst: 0x50557a, fog: null, light: 0.85, stars: true, glow: true },
    ocean: { sky: 0x6ec6ff, ground: 0x2a86c9, wall: 0x1c5d8e, obst: 0xe9d7a8, fog: 0x9fd8ff, light: 1 },
    lava: { sky: 0x2a0a05, ground: 0x3b1d14, wall: 0x5a2414, obst: 0x241010, fog: 0x2a0a05, light: 0.8, glow: true, lava: true },
    candy: { sky: 0xffd6ec, ground: 0xff9fd0, wall: 0xb46cff, obst: 0x7fd8ff, fog: 0xffe3f2, light: 1.05 },
    forest: { sky: 0xa8e6a1, ground: 0x2f7a3a, wall: 0x1f5a2a, obst: 0x6b4a2a, fog: 0xa8e6a1, light: 0.95, trees: true },
    desert: { sky: 0xffe1a8, ground: 0xe0b46a, wall: 0xb88a48, obst: 0x9c6b3a, fog: 0xffe9c2, light: 1.05 },
    snow: { sky: 0xdff3ff, ground: 0xf4fbff, wall: 0xb9d7ee, obst: 0x9fc3e0, fog: 0xdff3ff, light: 1 },
    neon: { sky: 0x0a0018, ground: 0x12002e, wall: 0xff2bd6, obst: 0x00e5ff, fog: 0x0a0018, light: 0.7, glow: true, grid: true }
  };
  const COL = { player: 0x2f6bff, enemy: 0xff3b4a, item: 0xffc61a, exit: 0x3cff9e };

  function mat(color, glow, extra) {
    return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.45, metalness: 0.1, emissive: glow ? color : 0x000000, emissiveIntensity: glow ? 0.45 : 0 }, extra || {}));
  }
  /* V37: enemies and items can be Kestrel's own 3D models. A model is baked into one mesh, so 30 of them stay fast on a phone. */
  const MODEL = { enemy: null, item: null }, baked = {};
  function bake(spec, size, facing) {
    const key = JSON.stringify([spec, size, facing]); if (baked[key]) return new THREE.Mesh(baked[key].geo, baked[key].mat);
    const sp2 = Object.assign({}, spec, { scene: true, low: true, details: Math.min(3, spec.details || 3), features: Object.assign({}, spec.features, { outline: false }) }), g = KestrelModels.build(sp2); for (const f of g.userData.anims || []) f(0.6, 0.016);
    const front = g.userData.front, turn = new THREE.Group(); turn.add(g); if (front === "x") g.rotation.y = -Math.PI / 2; turn.rotation.y = facing || 0; turn.updateMatrixWorld(true);
    const P = [], N = [], C = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), hot = new THREE.Color();
    turn.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position || (o.material.transparent && o.material.opacity < 0.5)) return; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = geo.attributes.position, n = geo.attributes.normal; nm.getNormalMatrix(o.matrixWorld); hot.copy(o.material.color); if (o.material.emissive && o.material.emissiveIntensity) hot.lerp(new THREE.Color(1, 1, 1), 0).add(o.material.emissive.clone().multiplyScalar(0.35 * o.material.emissiveIntensity));
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); const vc = o.material.vertexColors && geo.attributes.color; vc ? C.push(hot.r * vc.getX(i), hot.g * vc.getY(i), hot.b * vc.getZ(i)) : C.push(hot.r, hot.g, hot.b); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); geo.computeBoundingBox(); const b = geo.boundingBox, s = (size || 1.5) / Math.max(b.max.y - b.min.y, (b.max.x - b.min.x) * 0.8, (b.max.z - b.min.z) * 0.8); geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(s, s, s);
    baked[key] = { geo, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }) }; return new THREE.Mesh(baked[key].geo, baked[key].mat);
  }
  function modelShape(spec, size) { const g = new THREE.Group(), m = bake(spec, size, 0); m.position.y = -0.6; g.add(m); return g; }
  function shape(kind, color, glow) {
    if (window.KestrelModels) { try { if (color === COL.enemy && MODEL.enemy) return modelShape(MODEL.enemy, 1.6); if (color === COL.item && MODEL.item) return modelShape(MODEL.item, 1.1); } catch (e) { MODEL.enemy = MODEL.item = null; } }
    const g = new THREE.Group(), m = mat(color, glow);
    const add = (geo, mt, x, y, z) => { const o = new THREE.Mesh(geo, mt || m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };
    const dark = mat(0x111522), white = mat(0xffffff, true);
    switch (kind) {
      case "cube": add(new THREE.BoxGeometry(1.1, 1.1, 1.1)); break;
      case "ship": {
        const n = add(new THREE.ConeGeometry(0.45, 1.7, 12)); n.rotation.x = -Math.PI / 2;
        add(new THREE.BoxGeometry(1.9, 0.12, 0.7), null, 0, 0, 0.35);
        add(new THREE.SphereGeometry(0.28, 12, 10), mat(0x9fe8ff, true), 0, 0.22, -0.1);
        add(new THREE.CylinderGeometry(0.18, 0.12, 0.3, 10), mat(0xff8a1f, true), 0, 0, 0.9).rotation.x = Math.PI / 2;
        break;
      }
      case "car": {
        add(new THREE.BoxGeometry(1.2, 0.45, 2), null, 0, 0.05, 0);
        add(new THREE.BoxGeometry(0.95, 0.42, 1), mat(0x9fe8ff), 0, 0.45, 0.1);
        for (const [x, z] of [[-0.62, -0.65], [0.62, -0.65], [-0.62, 0.65], [0.62, 0.65]]) add(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14), dark, x, -0.15, z).rotation.z = Math.PI / 2;
        break;
      }
      case "robot": {
        add(new THREE.BoxGeometry(0.9, 0.9, 0.6), null, 0, -0.1, 0);
        add(new THREE.BoxGeometry(0.62, 0.5, 0.5), null, 0, 0.62, 0);
        add(new THREE.SphereGeometry(0.08, 8, 8), white, -0.14, 0.66, -0.26); add(new THREE.SphereGeometry(0.08, 8, 8), white, 0.14, 0.66, -0.26);
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), dark, 0, 1.0, 0);
        break;
      }
      case "spike": add(new THREE.ConeGeometry(0.6, 1.4, 8), null, 0, 0.1, 0); break;
      case "ghost": {
        const gm = mat(color, true, { transparent: true, opacity: 0.85 });
        add(new THREE.SphereGeometry(0.6, 16, 12), gm, 0, 0.3, 0); add(new THREE.CylinderGeometry(0.6, 0.7, 0.7, 16, 1, true), gm, 0, -0.1, 0);
        add(new THREE.SphereGeometry(0.1, 8, 8), dark, -0.2, 0.45, -0.52); add(new THREE.SphereGeometry(0.1, 8, 8), dark, 0.2, 0.45, -0.52);
        break;
      }
      case "rock": add(new THREE.DodecahedronGeometry(0.7), mat(color, glow, { flatShading: true, roughness: 0.9 })); break;
      case "coin": { const c = add(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 24), mat(color, true, { metalness: 0.7, roughness: 0.25 })); c.rotation.z = Math.PI / 2; break; }
      case "gem": add(new THREE.OctahedronGeometry(0.5), mat(color, true, { metalness: 0.3, roughness: 0.15, flatShading: true })); break;
      case "star": {
        const s = new THREE.Shape();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.55, a = i / 10 * Math.PI * 2 - Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }); geo.center();
        add(geo, mat(color, true, { metalness: 0.5, roughness: 0.3 })); break;
      }
      default: add(new THREE.SphereGeometry(0.6, 20, 16));
    }
    return g;
  }

  function setupWorld(th, size) {
    // a soft sky instead of one flat color
    const sc = document.createElement("canvas"); sc.width = 4; sc.height = 256; const sx = sc.getContext("2d"), sg = sx.createLinearGradient(0, 0, 0, 256), c0 = new THREE.Color(th.sky), top = c0.clone().multiplyScalar(0.62), low = (th.fog != null ? new THREE.Color(th.fog) : c0.clone()).lerp(new THREE.Color(0xffffff), th.glow ? 0.12 : 0.35);
    sg.addColorStop(0, "#" + top.getHexString()); sg.addColorStop(0.55, "#" + c0.getHexString()); sg.addColorStop(1, "#" + low.getHexString()); sx.fillStyle = sg; sx.fillRect(0, 0, 4, 256); const bg = new THREE.CanvasTexture(sc); bg.encoding = THREE.sRGBEncoding; scene.background = bg;
    if (th.fog != null) scene.fog = new THREE.Fog(th.fog, size * 0.9, size * 3.2);
    K.light(th.sky, th.light);
    if (th.stars) {
      const n = 900, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const r = 250 + Math.random() * 250, a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2; pos[i * 3] = Math.cos(a) * Math.cos(b) * r; pos[i * 3 + 1] = Math.sin(b) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false })));
    }
  }
  const clampN = (v, a, b, d) => { v = Number(v); return isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d; };

  const EXTRA = {}; // genres added by v37/genres.js
  const asModel = m => m && typeof m === "object" && m.kind ? m : null;
  function normalize(s) {
    s = s || {};
    const one = (v, list, d) => list.includes(v) ? v : d;
    const genre = one(s.genre, ["collect", "shooter", "runner", "maze", "racing", "platformer", "snake", ...Object.keys(EXTRA)], "collect");
    const p = s.player || {}, e = s.enemies || {}, it = s.items || {}, g = s.goal || {}, w = s.world || {};
    const out = {
      title: String(s.title || "My Game").slice(0, 40),
      intro: String(s.intro || "").slice(0, 140),
      genre, theme: one(s.theme, Object.keys(THEMES), "sunny"),
      player: { shape: one(p.shape, ["ball", "cube", "ship", "car", "robot"], genre === "shooter" ? "ship" : "ball"), speed: clampN(p.speed, 1, 10, 5), jump: !!p.jump, lives: clampN(p.lives, 1, 5, 3) },
      enemies: { shape: one(e.shape, ["cube", "ball", "spike", "ghost", "rock"], genre === "shooter" ? "rock" : "spike"), count: clampN(e.count, 0, 30, 6), speed: clampN(e.speed, 1, 10, 4), chase: !!e.chase },
      items: { shape: one(it.shape, ["coin", "gem", "star"], "coin"), count: clampN(it.count, 0, 50, 15) },
      goal: { type: one(g.type, ["collect_all", "score", "survive", "reach_exit"], genre === "maze" || genre === "platformer" ? "reach_exit" : genre === "collect" ? "collect_all" : "score"), target: clampN(g.target, 0, 100000, 0), seconds: clampN(g.seconds, 0, 600, 0) },
      world: { size: one(w.size, ["small", "medium", "large"], "medium"), obstacles: clampN(w.obstacles, 0, 40, 8), route: one(w.route,["straight","zigzag","spiral"],"zigzag"), platforms: clampN(w.platforms,5,24,{small:10,medium:16,large:24}[w.size]||12) },
      difficulty: clampN(s.difficulty, 1, 10, 4),
      playerModel: s.playerModel && typeof s.playerModel === "object" ? s.playerModel : null,
      enemyModel: asModel(s.enemyModel), itemModel: asModel(s.itemModel), seed: clampN(s.seed, 1, 1e9, 1 + Math.floor(Math.random() * 1e8)), map: s.map && Array.isArray(s.map.rows) ? s.map : null, blocks: Array.isArray(s.blocks) ? s.blocks : null, tune: s.tune && typeof s.tune === "object" ? s.tune : {}
    };
    const L = Math.max(1, Math.min(30, Number(CFG.level) || 1));
    if (L > 1) {
      out.difficulty = Math.min(10, out.difficulty + L - 1);
      out.enemies.count = Math.min(30, out.enemies.count + (L - 1) * 2); out.enemies.speed = Math.min(10, out.enemies.speed + Math.ceil((L - 1) / 2));
      out.items.count = Math.min(50, out.items.count + (L - 1) * 2);
      if (out.goal.target) out.goal.target = Math.round(out.goal.target * (1 + (L - 1) * 0.3));
      if (out.goal.seconds && out.goal.type === "survive") out.goal.seconds += (L - 1) * 10;
      if (L >= 3 && out.world.size === "small") out.world.size = "medium"; if (L >= 6) out.world.size = "large";
    }
    if (out.goal.type === "collect_all" && out.items.count === 0) out.items.count = 12;
    if (out.goal.type === "survive" && out.enemies.count === 0) out.enemies.count = 6;
    if (out.goal.type === "survive" && !out.goal.seconds) out.goal.seconds = 45;
    return out;
  }

  const fmtT = s => Math.max(0, Math.ceil(s)) + "s";

  /* ---- collect & maze share a walking player ---- */
  // the player can be a model made in Kestrel's Model Studio
  function playerMesh(sp, th, fallback, flying) {
    if (sp.playerModel && window.KestrelModels) {
      try {
        const inner = KestrelModels.build(sp.playerModel), box = new THREE.Box3().setFromObject(inner), size = box.getSize(new THREE.Vector3());
        const sc = (flying ? 2.2 : 2.1) / Math.max(size.x * 0.8, size.y, size.z * 0.8); inner.scale.setScalar(sc);
        const wrap = new THREE.Group(), holder = new THREE.Group(); wrap.add(inner); holder.add(wrap);
        const front = inner.userData.front;
        if (front === "x") wrap.rotation.y = Math.PI / 2; else if (front === "z") wrap.rotation.y = Math.PI; else if (front === "y") wrap.rotation.x = -Math.PI / 2;
        inner.position.y = flying ? -(box.min.y + size.y / 2) * sc : -0.6 - box.min.y * sc;
        inner.traverse(o => { if (o.material && o.material.metalness > 0.3) o.material.metalness = 0.18; });
        const anims = inner.userData.anims || [];
        if (anims.length) K.onFrame(dt => { for (const f of anims) f(K.time, dt); });
        holder.userData.custom = true;
        return holder;
      } catch (e) { post({ type: "error", msg: "Player model: " + (e && e.message || e) }); }
    }
    return shape(fallback, COL.player, th.glow);
  }
  function walker(sp, th, opts) {
    const pl = playerMesh(sp, th, sp.player.shape); pl.position.set(opts.x || 0, 0.6, opts.z || 0); scene.add(pl);
    const speed = 4 + sp.player.speed * 1.0;
    const st = { pl, vy: 0, ground: true, inv: 0, lives: sp.player.lives };
    st.move = (dt, solids, bound) => {
      let vx = inp.x * speed, vz = -inp.y * speed;
      const p = pl.position, ox = p.x, oz = p.z;
      p.x += vx * dt; p.z += vz * dt;
      if (bound) { p.x = Math.max(-bound, Math.min(bound, p.x)); p.z = Math.max(-bound, Math.min(bound, p.z)); }
      const r = 0.55;
      for (const b of solids()) {
        if (p.x + r > b.x1 && p.x - r < b.x2 && p.z + r > b.z1 && p.z - r < b.z2 && p.y < b.h + 0.4) {
          const pen = [p.x + r - b.x1, b.x2 - (p.x - r), p.z + r - b.z1, b.z2 - (p.z - r)], m = Math.min(...pen), i = pen.indexOf(m);
          if (i === 0) p.x -= m; else if (i === 1) p.x += m; else if (i === 2) p.z -= m; else p.z += m;
        }
      }
      if (Math.abs(vx) + Math.abs(vz) > 0.1) {
        const target = Math.atan2(-vx, -vz); let d = target - pl.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); pl.rotation.y += d * Math.min(1, dt * 12);
        if (sp.player.shape === "ball" && !pl.userData.custom) { pl.rotation.x -= (p.z - oz) * 1.5; pl.rotation.z += (p.x - ox) * 1.5; }
      }
      if (sp.player.jump && inp.actionPressed && st.ground) { st.vy = 9; st.ground = false; K.sound("jump"); }
      st.vy -= 25 * dt; p.y += st.vy * dt; if (p.y <= 0.6) { p.y = 0.6; st.vy = 0; st.ground = true; }
      if (st.inv > 0) { st.inv -= dt; pl.visible = Math.floor(st.inv * 12) % 2 === 0; } else pl.visible = true;
    };
    st.hurt = (from) => {
      if (st.inv > 0 || K.state !== "play") return;
      st.lives--; st.inv = 1.6; K.sound("hit"); K.burst(pl.position, COL.enemy, 10);
      if (from) { const d = pl.position.clone().sub(from).setY(0).normalize().multiplyScalar(1.8); pl.position.add(d); }
      if (st.lives <= 0 && !TWO) K.lose("You ran out of lives.");
    };
    st.cam = (dt, h, back) => {
      const tall = camera.aspect < 1 ? 1.35 : 1;
      const want = new THREE.Vector3(pl.position.x, pl.position.y + h * tall, pl.position.z + back * tall);
      K.focus = pl.position; camera.position.lerp(want, Math.min(1, dt * 5)); camera.lookAt(pl.position.x, pl.position.y, pl.position.z - 1.5);
    };
    return st;
  }

  function goalHud(sp, ctx) {
    const g = sp.goal, parts = ["Score " + K.score, "Lives " + ctx.lives()];
    if ((CFG.level || 1) > 1) parts.unshift("Level " + CFG.level);
    if (CFG.best) parts.push("Best " + CFG.best);
    if (g.type === "collect_all") parts.unshift(sp.items.shape[0].toUpperCase() + sp.items.shape.slice(1) + "s " + ctx.got + "/" + ctx.total);
    if (g.type === "score") parts.unshift("Goal " + ctx.target);
    if (g.type === "survive") parts.unshift("Survive " + fmtT(g.seconds - K.time));
    if (g.type === "reach_exit") parts.unshift("Find the exit");
    if (g.seconds && g.type !== "survive") parts.push("Time " + fmtT(g.seconds - K.time));
    K.hud(parts);
  }
  function checkGoal(sp, ctx) {
    const g = sp.goal;
    if (g.type === "collect_all" && ctx.got >= ctx.total) return K.win("You collected them all!");
    if (g.type === "score" && K.score >= ctx.target) return K.win("You reached " + ctx.target + " points!");
    if (g.type === "survive" && K.time >= g.seconds) return K.win("You survived!");
    if (g.seconds && g.type !== "survive" && K.time >= g.seconds) return K.lose("Time's up!");
  }

  function freeSpot(bound, avoid, solids, minD) {
    for (let i = 0; i < 80; i++) {
      const x = K.rand(-bound + 2, bound - 2), z = K.rand(-bound + 2, bound - 2);
      if (Math.hypot(x - avoid.x, z - avoid.z) < (minD || 4)) continue;
      if (solids.some(b => x > b.x1 - 1 && x < b.x2 + 1 && z > b.z1 - 1 && z < b.z2 + 1)) continue;
      return { x, z };
    }
    return { x: K.rand(-bound, bound), z: K.rand(-bound, bound) };
  }

  /* ---- genre: collect (open arena) ---- */
  function gameCollect(sp, th) {
    const half = { small: 14, medium: 22, large: 32 }[sp.world.size];
    setupWorld(th, half * 2);
    K.ground(th.ground, half * 2 + 2);
    if (th.grid) { const gh = new THREE.GridHelper(half * 2, half, th.wall, th.wall); gh.position.y = 0.01; scene.add(gh); }
    const solids = [];
    const wallM = mat(th.wall, th.glow);
    for (const [x, z, w, d] of [[0, -half - 0.5, half * 2 + 2, 1], [0, half + 0.5, half * 2 + 2, 1], [-half - 0.5, 0, 1, half * 2 + 2], [half + 0.5, 0, 1, half * 2 + 2]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), wallM); m.position.set(x, 0.6, z); scene.add(m);
    }
    for (let i = 0; i < sp.world.obstacles; i++) {
      const w = K.rand(1.5, 4), d = K.rand(1.5, 4), h = K.rand(1.2, 3.5), x = K.rand(-half + 3, half - 3), z = K.rand(-half + 3, half - 3);
      if (Math.hypot(x, z) < 5) continue;
      const tree = th.trees && i % 2 === 0;
      if (tree) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.6, 8), mat(0x6b4a2a)); trunk.position.set(x, 0.8, z); scene.add(trunk);
        const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3, 10), mat(0x2e9d4a)); top.position.set(x, 2.8, z); scene.add(top);
        solids.push({ x1: x - 0.5, x2: x + 0.5, z1: z - 0.5, z2: z + 0.5, h: 4 });
      } else {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(th.obst, th.glow)); m.position.set(x, h / 2, z); scene.add(m);
        solids.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, h });
      }
    }
    const P = walker(sp, th, {});
    let P2 = null, score1 = 0, score2 = 0;
    if (TWO) {
      P.pl.position.x = -3;
      P2 = walker(Object.assign({}, sp, { playerModel: null, player: Object.assign({}, sp.player, { shape: sp.player.shape === "ball" ? "cube" : "ball" }) }), th, { x: 3 });
      P2.pl.traverse(o => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.setHex(0xff5a5a); } });
    }
    const items = [];
    const nItems = sp.goal.type === "collect_all" ? Math.max(1, sp.items.count) : sp.items.count;
    for (let i = 0; i < nItems; i++) { const s = freeSpot(half, { x: 0, z: 0 }, solids, 3); const m = shape(sp.items.shape, COL.item, true); m.position.set(s.x, 0.9, s.z); m.userData.ph = Math.random() * 6; scene.add(m); items.push(m); }
    const enemies = [];
    const espeed = 1.5 + sp.enemies.speed * 0.55 + sp.difficulty * 0.15;
    for (let i = 0; i < sp.enemies.count; i++) { const s = freeSpot(half, { x: 0, z: 0 }, solids, 10); const m = shape(sp.enemies.shape, COL.enemy, th.glow); m.position.set(s.x, 0.65, s.z); m.userData.dir = K.rand(0, 6.28); m.userData.t = 0; scene.add(m); enemies.push(m); }
    let exit = null;
    if (sp.goal.type === "reach_exit") {
      const s = { x: half - 3, z: -half + 3 };
      exit = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.25, 12, 32), mat(COL.exit, true)); exit.position.set(s.x, 1.4, s.z); scene.add(exit);
    }
    const ctx = { got: 0, total: nItems, target: sp.goal.target || Math.max(50, nItems * 10), lives: () => P.lives };
    K.onFrame(dt => {
      P.move(dt, () => solids, half - 0.6);
      if (P2) {
        const keep = { x: inp.x, y: inp.y }; inp.x = inp2.x; inp.y = inp2.y; P2.move(dt, () => solids, half - 0.6); inp.x = keep.x; inp.y = keep.y;
        const mid = P.pl.position.clone().add(P2.pl.position).multiplyScalar(0.5), spread = P.pl.position.distanceTo(P2.pl.position);
        const want = new THREE.Vector3(mid.x, 14 + spread * 0.6, mid.z + 12 + spread * 0.4); camera.position.lerp(want, Math.min(1, dt * 4)); camera.lookAt(mid);
      } else P.cam(dt, 12, 11);
      for (let i = items.length - 1; i >= 0; i--) {
        const m = items[i]; m.rotation.y += dt * 2.5; m.position.y = 0.9 + Math.sin(K.time * 3 + m.userData.ph) * 0.2;
        const by1 = m.position.distanceTo(P.pl.position) < 1.3, by2 = P2 && m.position.distanceTo(P2.pl.position) < 1.3;
        if (by1 || by2) { scene.remove(m); items.splice(i, 1); ctx.got++; K.score += 10; if (by1) score1++; else score2++; K.sound("coin"); K.burst(m.position, COL.item); }
      }
      for (const m of enemies) {
        const u = m.userData;
        if (sp.enemies.chase) { const d = P.pl.position.clone().sub(m.position).setY(0); if (d.length() > 0.1) { d.normalize(); u.dir = Math.atan2(d.x, d.z); } }
        else { u.t -= dt; if (u.t <= 0) { u.dir = K.rand(0, 6.28); u.t = K.rand(1.2, 3); } }
        m.position.x += Math.sin(u.dir) * espeed * dt; m.position.z += Math.cos(u.dir) * espeed * dt;
        if (Math.abs(m.position.x) > half - 1) { m.position.x = Math.sign(m.position.x) * (half - 1); u.dir = -u.dir; }
        if (Math.abs(m.position.z) > half - 1) { m.position.z = Math.sign(m.position.z) * (half - 1); u.dir = Math.PI - u.dir; }
        m.rotation.y = u.dir; if (sp.enemies.shape === "ghost") m.position.y = 0.7 + Math.sin(K.time * 4 + u.dir) * 0.2;
        if (m.position.distanceTo(P.pl.position) < 1.15) P.hurt(m.position);
        if (P2 && m.position.distanceTo(P2.pl.position) < 1.15) P2.hurt(m.position);
      }
      if (exit) { exit.rotation.y += dt * 2; if (exit.position.distanceTo(P.pl.position) < 1.8) K.win("You found the exit!"); }
      if (P2) {
        K.hud("Blue: " + score1, "Red: " + score2, "Left " + items.length);
        if (P.lives <= 0 || P2.lives <= 0 || !items.length) K.win(score1 === score2 ? "It's a draw!" : (score1 > score2 ? "Blue" : "Red") + " wins " + Math.max(score1, score2) + " to " + Math.min(score1, score2) + "!");
        return;
      }
      goalHud(sp, ctx); checkGoal(sp, ctx);
    });
  }

  /* ---- genre: maze ---- */
  function gameMaze(sp, th) {
    const n = { small: 6, medium: 9, large: 12 }[sp.world.size], B = 3, N = n * 2 + 1;
    const grid = Array.from({ length: N }, () => Array(N).fill(1));
    const stack = [[0, 0]], seen = new Set(["0,0"]); grid[1][1] = 0;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy, dx, dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && !seen.has(x + "," + y));
      if (!nb.length) { stack.pop(); continue; }
      const [x, y, dx, dy] = K.pick(nb); seen.add(x + "," + y);
      grid[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = 0; grid[y * 2 + 1][x * 2 + 1] = 0; stack.push([x, y]);
    }
    for (let i = 0; i < n; i++) { const x = 1 + Math.floor(Math.random() * (N - 2)), y = 1 + Math.floor(Math.random() * (N - 2)); if ((x + y) % 2 === 1) grid[y][x] = 0; }
    const off = (N * B) / 2, toW = i => i * B - off + B / 2;
    setupWorld(th, N * B);
    K.ground(th.ground, N * B + 2);
    const solids = [], walls = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x]) { walls.push([toW(x), toW(y)]); solids.push({ x1: toW(x) - B / 2, x2: toW(x) + B / 2, z1: toW(y) - B / 2, z2: toW(y) + B / 2, h: 3 }); }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(B, 2, B), mat(th.wall, th.glow), walls.length);
    const mx = new THREE.Matrix4(); walls.forEach(([x, z], i) => { mx.makeTranslation(x, 1, z); im.setMatrixAt(i, mx); }); scene.add(im);
    const open = []; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (!grid[y][x]) open.push([x, y]);
    const P = walker(sp, th, { x: toW(1), z: toW(1) });
    const near = (x, z) => solids.filter(b => Math.abs(b.x1 + B / 2 - x) < B * 2 && Math.abs(b.z1 + B / 2 - z) < B * 2);
    let exit = null;
    if (sp.goal.type === "reach_exit") { exit = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.25, 12, 32), mat(COL.exit, true)); exit.position.set(toW(N - 2), 1.3, toW(N - 2)); scene.add(exit); }
    const items = [], cnt = sp.goal.type === "collect_all" ? Math.max(1, sp.items.count) : sp.items.count;
    for (let i = 0; i < Math.min(cnt, open.length - 2); i++) { const [x, y] = K.pick(open); const m = shape(sp.items.shape, COL.item, true); m.position.set(toW(x), 0.9, toW(y)); scene.add(m); items.push(m); }
    const enemies = [], esp = 1.6 + sp.enemies.speed * 0.45 + sp.difficulty * 0.12;
    for (let i = 0; i < sp.enemies.count; i++) {
      const far = open.filter(([x, y]) => x + y > 6); const [x, y] = K.pick(far.length ? far : open);
      const m = shape(sp.enemies.shape, COL.enemy, th.glow); m.position.set(toW(x), 0.65, toW(y)); m.userData = { gx: x, gy: y, tx: x, ty: y }; scene.add(m); enemies.push(m);
    }
    const ctx = { got: 0, total: items.length, target: sp.goal.target || Math.max(50, items.length * 10), lives: () => P.lives };
    K.onFrame(dt => {
      P.move(dt, () => near(P.pl.position.x, P.pl.position.z)); P.cam(dt, 21, 6);
      for (let i = items.length - 1; i >= 0; i--) { const m = items[i]; m.rotation.y += dt * 2.5; if (m.position.distanceTo(P.pl.position) < 1.3) { scene.remove(m); items.splice(i, 1); ctx.got++; K.score += 10; K.sound("coin"); K.burst(m.position, COL.item); } }
      for (const m of enemies) {
        const u = m.userData, tx = toW(u.tx), tz = toW(u.ty), d = Math.hypot(tx - m.position.x, tz - m.position.z);
        if (d < 0.05) {
          u.gx = u.tx; u.gy = u.ty;
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [u.gx + dx, u.gy + dy]).filter(([x, y]) => !grid[y][x]);
          let next = K.pick(opts);
          if (sp.enemies.chase && Math.random() < 0.75) { const px = P.pl.position.x, pz = P.pl.position.z; opts.sort((a, b) => Math.hypot(toW(a[0]) - px, toW(a[1]) - pz) - Math.hypot(toW(b[0]) - px, toW(b[1]) - pz)); next = opts[0]; }
          if (next) { u.tx = next[0]; u.ty = next[1]; }
        } else { const s = Math.min(d, esp * dt); m.position.x += (tx - m.position.x) / d * s; m.position.z += (tz - m.position.z) / d * s; }
        if (m.position.distanceTo(P.pl.position) < 1.15) P.hurt(m.position);
      }
      if (exit) { exit.rotation.y += dt * 2; if (exit.position.distanceTo(P.pl.position) < 1.8) K.win("You escaped the maze!"); }
      goalHud(sp, ctx); checkGoal(sp, ctx);
    });
  }

  /* ---- genre: shooter ---- */
  function gameShooter(sp, th) {
    setupWorld(Object.assign({}, th, { fog: null }), 200);
    scene.fog = new THREE.Fog(th.sky, 90, 170);
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = K.rand(-60, 60); pos[i * 3 + 1] = K.rand(-35, 35); pos[i * 3 + 2] = K.rand(-170, 10); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: th.stars || th.glow ? 0xffffff : th.wall, size: 0.35 })));
    const pl = playerMesh(sp, th, sp.player.shape === "ball" ? "ship" : sp.player.shape, true); if (!pl.userData.custom) pl.scale.setScalar(1.3); scene.add(pl);
    if (sp.player.shape !== "ship" && !pl.userData.custom) pl.rotation.y = Math.PI;
    camera.position.set(0, 2.2, 12); camera.lookAt(0, 0, -20);
    const ctx = { got: 0, total: sp.items.count || 10, target: sp.goal.target || 300, lives: () => lives };
    let lives = sp.player.lives, inv = 0, fire = 0, spawn = 0, coinT = 3;
    const bx = camera.aspect < 1 ? 5 : 9, by = 4.5, speed = 6 + sp.player.speed * 1.3;
    const shots = [], foes = [], coins = [];
    const shotGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), shotMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
    const fspeed = 14 + sp.enemies.speed * 2.2 + sp.difficulty * 1.2, maxFoes = Math.max(3, sp.enemies.count || 8);
    K.onFrame(dt => {
      const p = pl.position;
      p.x = Math.max(-bx, Math.min(bx, p.x + inp.x * speed * dt)); p.y = Math.max(-by, Math.min(by, p.y + inp.y * speed * dt));
      pl.rotation.z = -inp.x * 0.5; pl.rotation.x = inp.y * 0.25;
      const sa = sg.attributes.position.array; for (let i = 0; i < n; i++) { sa[i * 3 + 2] += dt * 40; if (sa[i * 3 + 2] > 12) sa[i * 3 + 2] = -170; } sg.attributes.position.needsUpdate = true;
      fire -= dt; if (fire <= 0) { fire = 0.2; const s = new THREE.Mesh(shotGeo, shotMat); s.rotation.x = Math.PI / 2; s.position.set(p.x, p.y, p.z - 1); scene.add(s); shots.push(s); K.sound("shoot"); }
      for (let i = shots.length - 1; i >= 0; i--) { shots[i].position.z -= 70 * dt; if (shots[i].position.z < -150) { scene.remove(shots[i]); shots.splice(i, 1); } }
      spawn -= dt; if (spawn <= 0 && foes.length < maxFoes) { spawn = Math.max(0.35, 1.6 - sp.difficulty * 0.11); const f = shape(sp.enemies.shape, COL.enemy, th.glow); f.scale.setScalar(1.4); f.position.set(K.rand(-bx, bx), K.rand(-by, by), -150); f.userData.spin = K.rand(-2, 2); scene.add(f); foes.push(f); }
      coinT -= dt; if (coinT <= 0 && sp.items.count > 0) { coinT = K.rand(2, 4); const c = shape(sp.items.shape, COL.item, true); c.position.set(K.rand(-bx, bx), K.rand(-by, by), -150); scene.add(c); coins.push(c); }
      for (let i = foes.length - 1; i >= 0; i--) {
        const f = foes[i]; f.position.z += fspeed * dt; f.rotation.x += f.userData.spin * dt; f.rotation.y += dt;
        if (sp.enemies.chase && f.position.z > -60) { f.position.x += Math.sign(p.x - f.position.x) * dt * 2.5; f.position.y += Math.sign(p.y - f.position.y) * dt * 2.5; }
        let dead = false;
        for (let j = shots.length - 1; j >= 0; j--) if (shots[j].position.distanceTo(f.position) < 1.6) { scene.remove(shots[j]); shots.splice(j, 1); dead = true; break; }
        if (dead) { K.burst(f.position, COL.enemy, 14); K.sound("boom"); K.score += 10; scene.remove(f); foes.splice(i, 1); continue; }
        if (inv <= 0 && f.position.distanceTo(p) < 1.5) { lives--; inv = 1.6; K.sound("hit"); K.burst(p, COL.enemy, 12); scene.remove(f); foes.splice(i, 1); if (lives <= 0) K.lose("Your ship was destroyed."); continue; }
        if (f.position.z > 14) { scene.remove(f); foes.splice(i, 1); }
      }
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.position.z += 22 * dt; c.rotation.y += dt * 3;
        if (c.position.distanceTo(p) < 1.6) { K.sound("coin"); K.burst(c.position, COL.item); K.score += 25; ctx.got++; scene.remove(c); coins.splice(i, 1); }
        else if (c.position.z > 14) { scene.remove(c); coins.splice(i, 1); }
      }
      if (inv > 0) { inv -= dt; pl.visible = Math.floor(inv * 12) % 2 === 0; } else pl.visible = true;
      goalHud(sp, ctx); checkGoal(sp, ctx);
      if (sp.goal.type === "reach_exit" && K.time >= (sp.goal.seconds || 60)) K.win("You reached the base!");
    });
  }

  /* ---- genre: runner ---- */
  function gameRunner(sp, th) {
    setupWorld(Object.assign({}, th, { fog: null }), 120);
    scene.fog = new THREE.Fog(th.fog != null ? th.fog : th.sky, 60, 130);
    const lanes = [-3, 0, 3], tiles = [], deco = [];
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 20), mat(i % 2 ? th.ground : new THREE.Color(th.ground).multiplyScalar(0.88).getHex(), th.grid)); t.position.set(0, -0.5, -i * 20 + 10); scene.add(t); tiles.push(t);
      for (const side of [-1, 1]) {
        const d = th.trees ? new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.5, 8), mat(0x2e9d4a)) : new THREE.Mesh(new THREE.BoxGeometry(1, K.rand(2, 6), 1), mat(th.wall, th.glow));
        d.position.set(side * K.rand(7, 10), th.trees ? 1.75 : d.geometry.parameters.height / 2, -i * 20 + K.rand(0, 20)); scene.add(d); deco.push(d);
      }
    }
    const pl = playerMesh(sp, th, sp.player.shape); pl.position.set(0, 0.6, 0); scene.add(pl);
    camera.position.set(0, 5, 9); camera.lookAt(0, 1, -12);
    let lane = 1, vy = 0, lives = sp.player.lives, inv = 0, spawn = 1, dist = 0, prevX = 0, prevUp = false;
    const base = 12 + sp.player.speed * 1.4, obs = [], coins = [];
    const ctx = { got: 0, total: sp.items.count || 30, target: sp.goal.target || 500, lives: () => lives };
    K.onFrame(dt => {
      const speed = base + K.time * (0.15 + sp.difficulty * 0.04); dist += speed * dt;
      if (Math.abs(inp.x) > 0.5 && Math.abs(prevX) <= 0.5) lane = Math.max(0, Math.min(2, lane + Math.sign(inp.x)));
      prevX = inp.x;
      const up = inp.y > 0.6;
      if ((inp.actionPressed || (up && !prevUp)) && pl.position.y <= 0.61) { vy = 10; K.sound("jump"); }
      prevUp = up;
      vy -= 30 * dt; pl.position.y = Math.max(0.6, pl.position.y + vy * dt); if (pl.position.y <= 0.6) vy = 0;
      pl.position.x += (lanes[lane] - pl.position.x) * Math.min(1, dt * 12);
      if (sp.player.shape === "ball") pl.rotation.x -= speed * dt * 1.6;
      for (const t of tiles) { t.position.z += speed * dt; if (t.position.z > 20) t.position.z -= 160; }
      for (const d of deco) { d.position.z += speed * dt; if (d.position.z > 15) d.position.z -= 160; }
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.45, (1.5 - sp.difficulty * 0.08) * (14 / speed) * 1.4);
        const free = [0, 1, 2]; const block = Math.random() < 0.25 + sp.difficulty * 0.03 ? 2 : 1;
        for (let b = 0; b < block && sp.enemies.count > 0; b++) { const li = free.splice(Math.floor(Math.random() * free.length), 1)[0]; const o = shape(sp.enemies.shape, COL.enemy, th.glow); o.position.set(lanes[li], 0.65, -120); scene.add(o); obs.push(o); }
        if (sp.items.count > 0 && Math.random() < 0.8) { const li = K.pick(free); for (let k = 0; k < 4; k++) { const c = shape(sp.items.shape, COL.item, true); c.position.set(lanes[li], 1, -120 - k * 3); scene.add(c); coins.push(c); } }
      }
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i]; o.position.z += speed * dt;
        if (inv <= 0 && Math.abs(o.position.z) < 0.9 && Math.abs(o.position.x - pl.position.x) < 1.1 && pl.position.y < 1.6) { lives--; inv = 1.5; K.sound("hit"); K.burst(pl.position, COL.enemy); if (lives <= 0) K.lose("You crashed!"); }
        if (o.position.z > 12) { scene.remove(o); obs.splice(i, 1); }
      }
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.position.z += speed * dt; c.rotation.y += dt * 4;
        if (c.position.distanceTo(pl.position) < 1.2) { K.sound("coin"); K.burst(c.position, COL.item, 6); ctx.got++; scene.remove(c); coins.splice(i, 1); }
        else if (c.position.z > 12) { scene.remove(c); coins.splice(i, 1); }
      }
      if (inv > 0) { inv -= dt; pl.visible = Math.floor(inv * 12) % 2 === 0; } else pl.visible = true;
      K.score = Math.floor(dist / 5) + ctx.got * 10;
      goalHud(sp, ctx); checkGoal(sp, ctx);
      if (sp.goal.type === "reach_exit" && K.time >= (sp.goal.seconds || 60)) K.win("You reached the finish line!");
    });
  }

  /* ---- genre: racing (free steering through traffic) ---- */
  function gameRacing(sp, th) {
    setupWorld(Object.assign({}, th, { fog: null }), 140);
    scene.fog = new THREE.Fog(th.fog != null ? th.fog : th.sky, 70, 150);
    const roadW = 12, tiles = [], deco = [];
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(roadW, 1, 20), mat(0x3a3f4e)); t.position.set(0, -0.5, -i * 20 + 10); scene.add(t); tiles.push(t);
      for (const lx of [-2, 2]) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); ln.position.set(lx, 0.01, -i * 20 + 5); scene.add(ln); tiles.push(ln); }
      for (const side of [-1, 1]) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 20), mat(th.ground)); g.position.set(side * (roadW / 2 + 15), -0.55, -i * 20 + 10); scene.add(g); tiles.push(g);
        const d = th.trees ? new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.5, 8), mat(0x2e9d4a)) : new THREE.Mesh(new THREE.BoxGeometry(1.2, K.rand(2, 6), 1.2), mat(th.wall, th.glow));
        d.position.set(side * K.rand(8, 14), th.trees ? 1.75 : d.geometry.parameters.height / 2, -i * 20 + K.rand(0, 20)); scene.add(d); deco.push(d);
      }
    }
    const pl = playerMesh(sp, th, sp.player.shape === "ball" ? "car" : sp.player.shape); pl.position.set(0, 0.6, 0); if (!pl.userData.custom) pl.rotation.y = 0; scene.add(pl);
    camera.position.set(0, 4.5, 9); camera.lookAt(0, 1, -14);
    let lives = sp.player.lives, inv = 0, spawn = 1, dist = 0, speed = 14 + sp.player.speed;
    const cars = [], coins = [], maxSp = 22 + sp.player.speed * 2.5 + sp.difficulty;
    const ctx = { got: 0, total: sp.items.count || 25, target: sp.goal.target || 800, lives: () => lives };
    K.onFrame(dt => {
      speed = Math.max(10, Math.min(maxSp, speed + inp.y * dt * 12));
      dist += speed * dt;
      pl.position.x = Math.max(-roadW / 2 + 1, Math.min(roadW / 2 - 1, pl.position.x + inp.x * dt * 11));
      pl.rotation.y = -inp.x * 0.25 + (pl.userData.custom ? 0 : 0);
      for (const t of tiles) { t.position.z += speed * dt; if (t.position.z > 20) t.position.z -= 160; }
      for (const d of deco) { d.position.z += speed * dt; if (d.position.z > 15) d.position.z -= 160; }
      spawn -= dt;
      if (spawn <= 0 && sp.enemies.count > 0) {
        spawn = Math.max(0.35, 1.3 - sp.difficulty * 0.08);
        const c = shape(sp.enemies.shape === "spike" ? "car" : sp.enemies.shape, COL.enemy, th.glow); c.position.set(K.rand(-roadW / 2 + 1.2, roadW / 2 - 1.2), 0.6, -140); c.userData.v = K.rand(4, 9) + sp.enemies.speed; c.rotation.y = Math.PI; scene.add(c); cars.push(c);
        if (sp.items.count > 0 && Math.random() < 0.7) { const it = shape(sp.items.shape, COL.item, true); it.position.set(K.rand(-roadW / 2 + 1, roadW / 2 - 1), 1, -150); scene.add(it); coins.push(it); }
      }
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i]; c.position.z += (speed - c.userData.v) * dt;
        if (sp.enemies.chase) c.position.x += Math.sign(pl.position.x - c.position.x) * dt * 1.2;
        if (inv <= 0 && Math.abs(c.position.z) < 1.6 && Math.abs(c.position.x - pl.position.x) < 1.2) { lives--; inv = 1.5; speed *= 0.6; K.sound("hit"); K.burst(pl.position, COL.enemy); if (lives <= 0) K.lose("You crashed!"); }
        if (c.position.z > 14 || c.position.z < -200) { scene.remove(c); cars.splice(i, 1); }
      }
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.position.z += speed * dt; c.rotation.y += dt * 4;
        if (c.position.distanceTo(pl.position) < 1.5) { K.sound("coin"); K.burst(c.position, COL.item, 6); ctx.got++; scene.remove(c); coins.splice(i, 1); }
        else if (c.position.z > 14) { scene.remove(c); coins.splice(i, 1); }
      }
      if (inv > 0) { inv -= dt; pl.visible = Math.floor(inv * 12) % 2 === 0; } else pl.visible = true;
      K.score = Math.floor(dist / 4) + ctx.got * 15;
      goalHud(sp, ctx); K.hud([...hud.querySelectorAll("span")].map(s => s.textContent).concat(Math.round(speed * 3.6) + " km/h"));
      checkGoal(sp, ctx);
      if (sp.goal.type === "reach_exit" && dist >= (sp.goal.target || 1500)) K.win("You crossed the finish line!");
    });
  }

  /* ---- genre: platformer (jump up to the flag) ---- */
  function gamePlatformer(sp, th) {
    setupWorld(th, 60);
    const n = sp.world.platforms, plats = [], solids = [];
    const ground = K.ground(th.ground, 14); ground.position.y = -0.5;
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 0.44, w = 3.0 - sp.difficulty * 0.055;
      if(sp.world.route==="spiral"){x=Math.sin(a)*5;z=Math.cos(a)*5-5;}
      else{x=sp.world.route==="zigzag"?Math.sin(i*0.8)*1.6:0;z=-i*2.35;}
      y=(i+1)*0.82;
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, w), mat(i % 2 ? th.wall : th.obst, th.glow)); p.position.set(x, y, z); scene.add(p);
      plats.push(p); solids.push({ x1: x - w / 2, x2: x + w / 2, z1: z - w / 2, z2: z + w / 2, top: y + 0.3 });
      if (sp.items.count && i % 2 === 1) { const it = shape(sp.items.shape, COL.item, true); it.position.set(x, y + 1.1, z); it.userData.item = 1; scene.add(it); plats.push(it); }
      if (sp.enemies.count && i > 2 && i % 4 === 0) { const e = shape(sp.enemies.shape, COL.enemy, th.glow); e.position.set(x, y + 0.95, z); e.userData.enemy = { cx: x, cz: z, r: w / 2 - 0.4, a: 0 }; scene.add(e); plats.push(e); }
    }
    solids.push({ x1: -7, x2: 7, z1: -7, z2: 7, top: 0 });
    const top = solids[n - 1], flag = new THREE.Group(); flag.position.set((top.x1 + top.x2) / 2, top.top, (top.z1 + top.z2) / 2); scene.add(flag);
    flag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), mat(0xdddddd))); flag.children[0].position.y = 1.1;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), mat(COL.exit, true)); cloth.position.set(0.45, 1.9, 0); flag.add(cloth);
    const pl = playerMesh(sp, th, sp.player.shape); pl.position.set(0, 0.6, 3); scene.add(pl);
    let vy = 0, onGround = true, lives = sp.player.lives, ctx = { got: 0, total: plats.filter(p => p.userData.item).length, target: sp.goal.target || 100, lives: () => lives };
    const speed = 4 + sp.player.speed * 0.6, start = pl.position.clone();
    let checkpoint=start.clone(),checkpointHeight=0;
    K.onFrame(dt => {
      const p = pl.position;
      const fx = new THREE.Vector3(), cam = new THREE.Vector3(); camera.getWorldDirection(fx); fx.y = 0; fx.normalize(); cam.set(-fx.z, 0, fx.x);
      p.addScaledVector(cam, inp.x * speed * dt).addScaledVector(fx, inp.y * speed * dt);
      if (Math.abs(inp.x) + Math.abs(inp.y) > 0.1) pl.rotation.y = Math.atan2(-(cam.x * inp.x + fx.x * inp.y), -(cam.z * inp.x + fx.z * inp.y));
      if (inp.actionPressed && onGround) { vy = 8.5; onGround = false; K.sound("jump"); }
      vy -= 22 * dt; const prevY = p.y; p.y += vy * dt; onGround = false;
      for (const s of solids) if (p.x > s.x1 - 0.3 && p.x < s.x2 + 0.3 && p.z > s.z1 - 0.3 && p.z < s.z2 + 0.3 && prevY - 0.6 >= s.top - 0.05 && p.y - 0.6 <= s.top) { p.y = s.top + 0.6; vy = 0; onGround = true; if(s.top>checkpointHeight+1.5){checkpointHeight=s.top;checkpoint.set((s.x1+s.x2)/2,s.top+0.6,(s.z1+s.z2)/2);} }
      if (p.y < -8) { lives--; K.sound("hit"); p.copy(checkpoint); vy = 0; if (lives <= 0) K.lose("You fell too many times."); }
      for (let i = plats.length - 1; i >= 0; i--) {
        const o = plats[i];
        if (o.userData.item) { o.rotation.y += dt * 3; if (o.position.distanceTo(p) < 1.2) { K.sound("coin"); K.burst(o.position, COL.item); ctx.got++; K.score += 10; scene.remove(o); plats.splice(i, 1); } }
        else if (o.userData.enemy) { const e = o.userData.enemy; e.a += dt * (1 + sp.enemies.speed * 0.25); o.position.x = e.cx + Math.cos(e.a) * e.r; o.position.z = e.cz + Math.sin(e.a) * e.r; if (o.position.distanceTo(p) < 1.0) { lives--; K.sound("hit"); p.copy(start); vy = 0; if (lives <= 0) K.lose("The enemies got you."); } }
      }
      cloth.rotation.y = Math.sin(K.time * 4) * 0.3;
      const want = new THREE.Vector3(p.x * 0.55, p.y + 6, p.z + 10); camera.position.lerp(want, Math.min(1, dt * 3)); camera.lookAt(p.x, p.y + 0.5, p.z);
      if (flag.position.distanceTo(p) < 1.6) K.win("You reached the top!");
      goalHud(sp, ctx); if (sp.goal.type !== "reach_exit") checkGoal(sp, ctx); else K.hud("Climb to the flag", "Score " + K.score, "Lives " + lives, "Height " + Math.max(0, Math.round(p.y)) + " / " + Math.round(top.top));
    });
  }

  /* ---- genre: snake ---- */
  function gameSnake(sp, th) {
    const N = { small: 14, medium: 18, large: 24 }[sp.world.size], S = 1, half = N / 2;
    setupWorld(th, N * 2);
    K.ground(th.ground, N + 1);
    if (th.grid) { const gh = new THREE.GridHelper(N, N, th.wall, th.wall); gh.position.y = 0.01; scene.add(gh); }
    const wallM = mat(th.wall, th.glow);
    for (const [x, z, w, d] of [[0, -half - 0.5, N + 2, 1], [0, half + 0.5, N + 2, 1], [-half - 0.5, 0, 1, N + 2], [half + 0.5, 0, 1, N + 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), wallM); m.position.set(x, 0.5, z); scene.add(m); }
    camera.position.set(0, N * 1.05, N * 0.55); camera.lookAt(0, 0, 0);
    const cell = (x, z) => new THREE.Vector3(x - half + 0.5, 0.5, z - half + 0.5);
    const headM = playerMesh(sp, th, sp.player.shape === "ball" ? "ball" : sp.player.shape); headM.scale.multiplyScalar(0.8); scene.add(headM);
    const bodyM = mat(COL.player, th.glow), segGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    let snake = [[Math.floor(N / 2), Math.floor(N / 2)]], dir = [1, 0], next = [1, 0], grow = 2, tick = 0, lives = sp.player.lives;
    const segs = [], blocks = new Set(), food = [];
    const free = () => { for (let k = 0; k < 200; k++) { const x = Math.floor(Math.random() * N), z = Math.floor(Math.random() * N); const key = x + "," + z; if (!blocks.has(key) && !snake.some(s => s[0] === x && s[1] === z) && !food.some(f => f.k === key)) return [x, z]; } return [0, 0]; };
    for (let i = 0; i < Math.min(12, sp.world.obstacles); i++) { const [x, z] = free(); if (Math.abs(x - N / 2) + Math.abs(z - N / 2) < 4) continue; blocks.add(x + "," + z); const b = shape(sp.enemies.shape, COL.enemy, th.glow); b.position.copy(cell(x, z)); scene.add(b); }
    const addFood = () => { const [x, z] = free(); const m = shape(sp.items.shape, COL.item, true); m.position.copy(cell(x, z)); m.position.y = 0.7; scene.add(m); food.push({ x, z, k: x + "," + z, m }); };
    for (let i = 0; i < 3; i++) addFood();
    const ctx = { got: 0, total: Math.max(5, sp.items.count || 15), target: sp.goal.target || 150, lives: () => lives };
    const stepT = Math.max(0.07, 0.2 - sp.player.speed * 0.008 - sp.difficulty * 0.006);
    const reset = () => { snake = [[Math.floor(N / 2), Math.floor(N / 2)]]; dir = [1, 0]; next = [1, 0]; grow = 2; };
    K.onFrame(dt => {
      if (Math.abs(inp.x) > 0.5 && Math.abs(inp.x) >= Math.abs(inp.y) && dir[0] === 0) next = [Math.sign(inp.x), 0];
      else if (Math.abs(inp.y) > 0.5 && Math.abs(inp.y) > Math.abs(inp.x) && dir[1] === 0) next = [0, -Math.sign(inp.y)];
      tick += dt; if (tick < stepT) return; tick = 0; dir = next;
      const h = snake[0], nh = [h[0] + dir[0], h[1] + dir[1]], key = nh[0] + "," + nh[1];
      if (nh[0] < 0 || nh[1] < 0 || nh[0] >= N || nh[1] >= N || blocks.has(key) || snake.some(s => s[0] === nh[0] && s[1] === nh[1])) {
        lives--; K.sound("hit"); K.burst(headM.position, COL.enemy); if (lives <= 0) { K.lose("The snake crashed."); return; } reset(); return;
      }
      snake.unshift(nh);
      const fi = food.findIndex(f => f.k === key);
      if (fi >= 0) { scene.remove(food[fi].m); K.burst(food[fi].m.position, COL.item); food.splice(fi, 1); grow += 2; ctx.got++; K.score += 10; K.sound("coin"); addFood(); }
      if (grow > 0) grow--; else snake.pop();
      while (segs.length < snake.length - 1) { const m = new THREE.Mesh(segGeo, bodyM); scene.add(m); segs.push(m); }
      while (segs.length > snake.length - 1) scene.remove(segs.pop());
      headM.position.copy(cell(nh[0], nh[1])); headM.rotation.y = Math.atan2(-dir[0], -dir[1]);
      for (let i = 1; i < snake.length; i++) segs[i - 1].position.copy(cell(snake[i][0], snake[i][1]));
      for (const f of food) f.m.rotation.y += 0.3;
      goalHud(sp, ctx); K.hud([...hud.querySelectorAll("span")].map(s => s.textContent).concat("Length " + snake.length)); checkGoal(sp, ctx);
    });
  }

  window.KestrelGame = {
    normalize, EXTRA, kit: { CFG, K, THEMES, COL, RU, tr, post, inp, inp2, shape, mat, bake, setupWorld, playerMesh, goalHud, checkGoal, freeSpot, clampN, fmtT, card, hud, touch, scene, camera, TWO, unlockAudio, isPaused: () => K.state !== "play" },
    start(spec) {
      const sp = normalize(spec), th = THEMES[sp.theme];
      MODEL.enemy = sp.enemyModel; MODEL.item = sp.itemModel;
      if (EXTRA[sp.genre]) { EXTRA[sp.genre].start(sp, th); K.begin(sp.title, sp.intro || EXTRA[sp.genre].intro[RU ? 1 : 0]); return sp; }
      ({ collect: gameCollect, maze: gameMaze, shooter: gameShooter, runner: gameRunner, racing: gameRacing, platformer: gamePlatformer, snake: gameSnake })[sp.genre](sp, th);
      K.hud(sp.title);
      K.begin(sp.title, sp.intro || {
        collect: "Collect everything and stay away from the enemies.", maze: "Find your way through the maze.",
        shooter: "Fly, dodge and blast everything in your way.", runner: "Run, switch lanes and jump over obstacles.",
        racing: "Steer through traffic. Push forward to speed up.", platformer: "Jump from platform to platform and reach the flag.", snake: "Eat to grow longer. Don't hit the walls or yourself."
      }[sp.genre]);
      return sp;
    }
  };
})();
