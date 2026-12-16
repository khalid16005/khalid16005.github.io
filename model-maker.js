/* Kestrel Model Maker: builds good-looking low-poly 3D models from a small description.
   Needs three.js (THREE). KestrelModels.build(spec) returns a THREE.Group standing on y = 0. */
(function () {
  "use strict";
  const KINDS = ["car", "robot", "house", "tree", "spaceship", "rocket", "airplane", "boat", "castle", "sword", "character", "animal", "flower", "mushroom", "planet"];
  const SPECIES = ["cat", "dog", "bear", "bunny", "fox", "dragon", "bird"];
  const STYLES = ["cute", "cool", "realistic", "futuristic", "retro"];
  const COLORS = {
    red: 0xe63946, orange: 0xf77f00, yellow: 0xfcbf49, lime: 0xa3e635, green: 0x2fb36b, cyan: 0x22d3ee, blue: 0x2563eb, navy: 0x1e3a8a,
    purple: 0x8b5cf6, pink: 0xf472b6, white: 0xf3f6fb, black: 0x232a3b, gray: 0x9ca3af, brown: 0x8b5a2b, gold: 0xf5c542, silver: 0xcbd5e1
  };
  const METAL = { gold: 1, silver: 1 };

  function normalize(s) {
    s = s || {};
    const one = (v, list, d) => list.includes(v) ? v : d;
    const col = (v, d) => COLORS[v] != null ? v : d;
    const kind = one(s.kind, KINDS, "robot");
    const f = s.features || {};
    return {
      name: String(s.name || kind[0].toUpperCase() + kind.slice(1)).slice(0, 40),
      kind, species: one(s.species, SPECIES, "cat"), style: one(s.style, STYLES, "cute"),
      main: col(s.main, "blue"), second: col(s.second, "white"), accent: col(s.accent, "yellow"),
      details: Math.max(1, Math.min(5, Math.round(Number(s.details) || 3))),
      features: { wings: !!f.wings, glow: !!f.glow, pattern: !!f.pattern, face: f.face == null ? true : !!f.face }
    };
  }

  function guess(text) {
    const t = " " + String(text || "").toLowerCase() + " ";
    const has = re => re.test(t);
    const K = [[/planet|планет/, "planet"], [/spaceship|space ship|\bufo\b|starship|нло/, "spaceship"], [/\bcars?\b|truck|машин|авто/, "car"], [/robot|робот|mech/, "robot"], [/house|home|cottage|дом/, "house"], [/tree|дерев|ёлк|елк|pine/, "tree"],
      [/rocket|ракет/, "rocket"], [/airplane|aeroplane|\bplanes?\b|\bjets?\b|самолёт|самолет/, "airplane"],
      [/boat|\bships?\b|sail|лодк|яхт|корабл/, "boat"], [/castle|fortress|tower|замок|крепост/, "castle"], [/sword|blade|меч/, "sword"],
      [/person|character|hero|\bgirl|\bboy|\bman\b|woman|человек|герой|девоч|мальчик/, "character"],
      [/\bcats?\b|kitten|\bdogs?\b|puppy|\bbears?\b|bunny|rabbit|\bfox|dragon|\bbirds?\b|animal|кот|кош|собак|пёс|пес[^тн]|медвед|заяц|кролик|лис[аиуы]|дракон|птиц|животн/, "animal"],
      [/flower|\brose|tulip|цвет|роза/, "flower"], [/mushroom|гриб/, "mushroom"]];
    const kind = (K.find(([re]) => has(re)) || [0, "robot"])[1];
    const species = has(/dragon|дракон/) ? "dragon" : has(/\bdogs?\b|puppy|пёс|пес[^тн]|собак/) ? "dog" : has(/\bbears?\b|медвед/) ? "bear" : has(/bunny|rabbit|заяц|кролик/) ? "bunny" : has(/\bfox|лис[аиуы]/) ? "fox" : has(/\bbirds?\b|птиц/) ? "bird" : "cat";
    const C = [[/red|красн/, "red"], [/orange|оранж/, "orange"], [/yellow|жёлт|желт/, "yellow"], [/lime/, "lime"], [/green|зелён|зелен/, "green"], [/cyan|turquoise|бирюз/, "cyan"],
      [/navy|dark blue|тёмно-син/, "navy"], [/blue|син|голуб/, "blue"], [/purple|violet|фиолет/, "purple"], [/pink|розов/, "pink"], [/white|бел/, "white"], [/black|чёрн|черн/, "black"],
      [/gray|grey|сер/, "gray"], [/brown|коричн/, "brown"], [/gold|золот/, "gold"], [/silver|серебр/, "silver"]];
    const found = [];
    for (const [re, c] of C) { const m = t.match(re); if (m) found.push([m.index, c]); }
    found.sort((a, b) => a[0] - b[0]);
    const defaults = { car: ["red", "black", "yellow"], robot: ["blue", "silver", "cyan"], house: ["white", "red", "brown"], tree: ["green", "brown", "red"], spaceship: ["silver", "blue", "cyan"],
      rocket: ["white", "red", "orange"], airplane: ["white", "blue", "red"], boat: ["brown", "white", "red"], castle: ["gray", "blue", "gold"], sword: ["silver", "gold", "brown"],
      character: ["blue", "red", "brown"], animal: ["orange", "white", "pink"], flower: ["pink", "green", "yellow"], mushroom: ["red", "white", "white"], planet: ["cyan", "purple", "gold"] }[kind];
    const cols = found.map(x => x[1]);
    const style = has(/futur|sci-fi|neon|cyber|футур/) ? "futuristic" : has(/retro|pixel|\bold\b|ретро/) ? "retro" : has(/real|реалист/) ? "realistic" : has(/cool|scary|dark|круто|страш/) ? "cool" : "cute";
    return normalize({
      name: String(text || "").trim().split(/\s+/).slice(0, 3).join(" ") || kind, kind, species, style,
      main: cols[0] || defaults[0], second: cols[1] || defaults[1], accent: cols[2] || cols[1] || defaults[2],
      details: has(/simple|прост/) ? 2 : has(/detail|detailed|детал/) ? 5 : 3,
      features: { wings: has(/wing|крыл/) || species === "dragon" && kind === "animal", glow: has(/glow|light|neon|свет|неон/) || style === "futuristic", pattern: has(/stripe|spot|pattern|полос|пятн|узор/), face: !has(/no face|без лиц/) }
    });
  }

  /* ---------- building helpers ---------- */
  function build(spec) {
    const s = normalize(spec);
    const T = THREE, g = new T.Group();
    const cute = s.style === "cute", sharp = s.style === "cool" || s.style === "futuristic", retro = s.style === "retro";
    const cache = {};
    const mat = (name, o) => {
      const hex = typeof name === "number" ? name : COLORS[name];
      const key = hex + JSON.stringify(o || {});
      if (cache[key]) return cache[key];
      const metal = typeof name === "string" && METAL[name];
      return cache[key] = new T.MeshStandardMaterial(Object.assign({
        color: hex, roughness: metal ? 0.28 : s.style === "realistic" ? 0.75 : 0.45, metalness: metal ? 0.85 : sharp ? 0.25 : 0.05, flatShading: retro
      }, o || {}));
    };
    const glowM = name => mat(name, { emissive: COLORS[name] || name, emissiveIntensity: 0.9 });
    const M = s.main, S = s.second, A = s.accent;
    const add = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; (parent || g).add(o); return o; };
    const seg = retro ? 6 : 24;
    function rbox(w, h, d, r) {
      r = Math.min(r == null ? (cute ? 0.18 : sharp ? 0.04 : 0.1) : r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
      const sh = new T.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
      sh.moveTo(x, y - r); sh.lineTo(x + ww, y - r); sh.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y); sh.lineTo(x + ww + r, y + hh);
      sh.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r); sh.lineTo(x, y + hh + r); sh.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh); sh.lineTo(x - r, y); sh.quadraticCurveTo(x - r, y - r, x, y - r);
      const geo = new T.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.98, bevelSegments: retro ? 1 : 3, curveSegments: retro ? 2 : 6 });
      geo.center(); return geo;
    }
    const sph = (r, sx, sy, sz) => { const geo = new T.SphereGeometry(r, seg, Math.max(6, seg * 0.75)); if (sx) geo.scale(sx, sy, sz); return geo; };
    const cyl = (rt, rb, h, n) => new T.CylinderGeometry(rt, rb, h, n || seg);
    const cone = (r, h, n) => new T.ConeGeometry(r, h, n || seg);
    function prism(points, depth) { const sh = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))); const geo = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); geo.translate(0, 0, -depth / 2); return geo; }
    function eyes(x, y, z, size, spread, parent, dir) {
      if (!s.features.face) return;
      const d = dir || 1;
      for (const sx of [-1, 1]) {
        const e = add(sph(size), mat("white"), x + sx * spread, y, z, parent);
        add(sph(size * 0.55), mat(0x111111), x + sx * spread, y, z + d * size * 0.6, parent);
        add(sph(size * 0.18), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), x + sx * spread + size * 0.2, y + size * 0.25, z + d * size * 0.95, parent);
        e.scale.z = 0.7;
      }
    }
    const D = s.details;

    const B = {
      car() {
        add(rbox(2.3, 0.6, 1.15), mat(M), 0, 0.62, 0);
        const cab = add(rbox(1.25, 0.55, 1.0), mat(M), -0.15, 1.15, 0);
        add(rbox(1.27, 0.38, 1.02, 0.06), mat(0x1b2a44, { roughness: 0.1, metalness: 0.4 }), -0.15, 1.18, 0);
        for (const [x, z] of [[-0.75, 0.55], [0.75, 0.55], [-0.75, -0.55], [0.75, -0.55]]) {
          const w = add(cyl(0.34, 0.34, 0.26), mat("black", { roughness: 0.8 }), x, 0.34, z); w.rotation.x = Math.PI / 2;
          const h = add(cyl(0.18, 0.18, 0.28), mat("silver"), x, 0.34, z); h.rotation.x = Math.PI / 2;
        }
        for (const z of [-0.35, 0.35]) { add(sph(0.1), glowM(0xfff3b0), 1.16, 0.7, z); add(sph(0.08), glowM(0xff3344), -1.16, 0.7, z); }
        if (s.features.pattern || D >= 3) add(rbox(2.32, 0.1, 0.25, 0.03), mat(A), 0, 0.93, 0);
        if (sharp || D >= 4) { add(rbox(0.12, 0.3, 0.9, 0.03), mat(S), -1.05, 1.05, 0); add(rbox(0.35, 0.06, 1.1, 0.03), mat(A), -1.12, 1.22, 0); }
        if (s.features.wings) for (const z of [-1, 1]) add(prism([[0, 0], [0.9, 0], [0.2, 0.5]], 0.06), mat(A), -0.4, 0.8, z * 0.75).rotation.x = Math.PI / 2;
        if (s.features.face && cute) eyes(0.55, 1.12, 0.52, 0.11, 0.3, g);
      },
      robot() {
        add(rbox(1.1, 1.15, 0.75), mat(M), 0, 1.55, 0);
        add(rbox(0.6, 0.45, 0.1, 0.05), s.features.glow ? glowM(A) : mat(A), 0, 1.65, 0.38);
        const head = add(rbox(0.85, 0.65, 0.65), mat(S), 0, 2.5, 0);
        if (s.features.face) { for (const x of [-0.2, 0.2]) add(sph(0.1), glowM(A), x, 2.55, 0.33); add(rbox(0.3, 0.05, 0.03, 0.01), mat("black"), 0, 2.35, 0.33); }
        add(cyl(0.03, 0.03, 0.35, 8), mat("silver"), 0, 2.98, 0); add(sph(0.08), glowM(A), 0, 3.18, 0);
        for (const sx of [-1, 1]) {
          add(sph(0.2), mat(S), sx * 0.7, 2.0, 0);
          add(rbox(0.25, 0.8, 0.25), mat(M), sx * 0.75, 1.5, 0);
          add(sph(0.17), mat("silver"), sx * 0.75, 1.0, 0);
          add(rbox(0.32, 0.75, 0.35), mat(S), sx * 0.28, 0.6, 0);
          add(rbox(0.38, 0.18, 0.5), mat(M), sx * 0.28, 0.12, 0.05);
          if (D >= 3) add(sph(0.06), glowM(A), sx * 0.15, 1.25, 0.38);
        }
        if (s.features.wings) for (const sx of [-1, 1]) { const w = add(prism([[0, 0], [1.1, 0.5], [0.9, -0.2]], 0.06), mat(A), sx * 0.45, 1.85, -0.45); w.rotation.y = sx > 0 ? -0.3 : Math.PI + 0.3; }
        if (D >= 4) add(rbox(0.5, 0.6, 0.3), mat(S), 0, 1.6, -0.5);
      },
      house() {
        add(rbox(2.2, 1.5, 1.7, 0.05), mat(M), 0, 0.75, 0);
        const roof = add(prism([[-1.35, 0], [1.35, 0], [0, 1.0]], 1.95), mat(S, { flatShading: true }), 0, 1.5, 0);
        add(rbox(0.45, 0.8, 0.06, 0.03), mat(A), 0, 0.4, 0.86); add(sph(0.04), mat("gold"), 0.13, 0.42, 0.9);
        for (const x of [-0.65, 0.65]) { add(rbox(0.45, 0.42, 0.06, 0.02), mat(0x9fd8ff, { emissive: 0xffe9a8, emissiveIntensity: s.features.glow ? 0.7 : 0.1 }), x, 0.95, 0.86); add(rbox(0.5, 0.06, 0.08, 0.01), mat("white"), x, 0.72, 0.88); }
        add(rbox(0.3, 0.7, 0.3, 0.03), mat("brown"), 0.6, 2.2, -0.3);
        if (D >= 3) { add(rbox(0.6, 0.04, 1.0, 0.02), mat("gray"), 0, 0.02, 1.35); }
        if (D >= 4) for (let i = -4; i <= 4; i++) add(rbox(0.08, 0.4, 0.06, 0.02), mat("white"), i * 0.28, 0.2, 1.85);
        if (D >= 5) for (const x of [-0.9, 0.9]) { add(cyl(0.03, 0.03, 0.25, 6), mat("green"), x, 0.12, 1.1); add(sph(0.09), mat(A), x, 0.3, 1.1); }
        if (s.features.face && cute) eyes(0, 1.85, 0.95, 0.12, 0.25, g);
      },
      tree() {
        const fruit = ["brown", "white", "green"].includes(S) ? A : S;
        add(cyl(0.16, 0.24, 1.3, 10), mat("brown", { roughness: 0.9 }), 0, 0.65, 0);
        if (sharp || s.style === "realistic") { for (let i = 0; i < 3; i++) add(cone(0.95 - i * 0.22, 1.0, retro ? 6 : 14), mat(M), 0, 1.4 + i * 0.6, 0); }
        else { add(sph(0.85), mat(M), 0, 1.85, 0); add(sph(0.6), mat(M), 0.55, 1.55, 0.1); add(sph(0.6), mat(M), -0.5, 1.6, -0.1); add(sph(0.55), mat(M), 0.05, 2.45, 0); }
        const n = s.features.pattern || D >= 3 ? 3 + D * 2 : 0;
        for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.75; add(sph(0.1), s.features.glow ? glowM(fruit) : mat(fruit), Math.cos(a) * r, 1.5 + (i % 4) * 0.3, Math.sin(a) * r); }
        if (s.features.face && cute) eyes(0, 1.95, 0.78, 0.12, 0.25, g);
      },
      spaceship() {
        add(sph(0.6, 2.4, 0.7, 1), mat(M), 0, 1.0, 0);
        add(sph(0.35, 1, 0.8, 1), mat(0x7fd3ff, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 }), 0.45, 1.3, 0);
        for (const sz of [-1, 1]) { const w = add(prism([[-0.7, 0], [0.4, 0], [-0.9, 1.3]], 0.08), mat(S), -0.2, 0.95, sz * 0.4); w.rotation.x = -sz * Math.PI / 2; }
        for (const sz of [-0.3, 0.3]) { const e = add(cyl(0.16, 0.2, 0.45), mat("silver"), -1.45, 1.0, sz); e.rotation.z = Math.PI / 2; const f = add(cone(0.15, 0.5), glowM(A), -1.85, 1.0, sz); f.rotation.z = Math.PI / 2; }
        add(prism([[0, 0], [0.6, 0], [0.1, 0.6]], 0.06), mat(A), -1.1, 1.3, 0);
        if (D >= 3 || s.features.pattern) add(rbox(1.6, 0.06, 0.5, 0.02), mat(A), 0, 1.38, 0);
        if (s.features.glow) for (let i = 0; i < 5; i++) add(sph(0.05), glowM(A), -0.8 + i * 0.4, 0.7, 0.55);
      },
      rocket() {
        add(cyl(0.45, 0.45, 1.8), mat(M), 0, 1.45, 0);
        add(cone(0.45, 0.9), mat(A), 0, 2.8, 0);
        add(cyl(0.18, 0.18, 0.06), mat("silver"), 0, 1.75, 0.45).rotation.x = Math.PI / 2;
        add(cyl(0.13, 0.13, 0.08), mat(0x7fd3ff, { roughness: 0.05 }), 0, 1.75, 0.46).rotation.x = Math.PI / 2;
        for (let i = 0; i < 4; i++) { const f = add(prism([[0, 0], [0.55, 0], [0, 0.8]], 0.06), mat(S), Math.cos(i * Math.PI / 2) * 0.4, 0.55, Math.sin(i * Math.PI / 2) * 0.4); f.rotation.y = -i * Math.PI / 2; }
        add(cyl(0.3, 0.38, 0.3), mat("gray"), 0, 0.42, 0);
        if (s.features.glow || D >= 3) { add(cone(0.3, 0.8), glowM("orange"), 0, 0.0, 0).rotation.x = Math.PI; }
        if (s.features.pattern) for (const y of [1.0, 2.0]) add(cyl(0.46, 0.46, 0.12), mat(A), 0, y, 0);
        g.position.y = 0.4;
      },
      airplane() {
        const body = add(sph(0.35, 4.5, 1, 1), mat(M), 0, 1.0, 0);
        add(rbox(0.9, 0.08, 3.4, 0.04), mat(S), 0.1, 0.9, 0);
        add(rbox(0.4, 0.06, 1.3, 0.03), mat(S), -1.35, 1.05, 0);
        add(prism([[0, 0], [0.5, 0], [0.05, 0.6]], 0.06), mat(A), -1.55, 1.1, 0);
        for (const z of [-0.85, 0.85]) { const e = add(cyl(0.13, 0.13, 0.5), mat("silver"), 0.25, 0.75, z); e.rotation.z = Math.PI / 2; }
        if (s.features.face && cute) eyes(1.25, 1.15, 0.12, 0.09, 0.15, g, 1);
        for (let i = 0; i < 5; i++) add(sph(0.06), mat(0x1b2a44), 0.7 - i * 0.3, 1.12, 0.33);
        if (s.style === "retro" || D >= 4) { add(cyl(0.05, 0.05, 0.1), mat("gray"), 1.6, 1.0, 0).rotation.z = Math.PI / 2; add(rbox(0.04, 0.9, 0.12, 0.02), mat("black"), 1.67, 1.0, 0); }
        if (s.features.pattern) add(sph(0.36, 0.6, 1.02, 1.02), mat(A), 0.4, 1.0, 0);
        g.position.y = -0.3;
      },
      boat() {
        add(prism([[-1.2, 0.5], [1.4, 0.5], [1.0, 0], [-1.0, 0]], 1.0), mat(M), 0, 0.2, 0);
        add(rbox(2.4, 0.06, 0.9, 0.02), mat("brown"), 0.05, 0.72, 0);
        add(rbox(0.7, 0.45, 0.6), mat(S), -0.5, 0.98, 0);
        add(cyl(0.04, 0.04, 2.0, 8), mat("brown"), 0.2, 1.75, 0);
        add(prism([[0, 0], [0, 1.5], [1.0, 0]], 0.03), mat(S === "white" ? "white" : "white"), 0.25, 0.95, 0);
        add(prism([[0, 0], [0.45, 0.12], [0, 0.25]], 0.02), mat(A), 0.22, 2.55, 0);
        for (let i = 0; i < D; i++) add(cyl(0.07, 0.07, 0.03), mat(0x9fd8ff), -0.75 + i * 0.3, 0.45, 0.5).rotation.x = Math.PI / 2;
      },
      castle() {
        add(rbox(2.2, 1.2, 1.8, 0.03), mat(M), 0, 0.6, 0);
        for (let i = -3; i <= 3; i++) for (const z of [-0.9, 0.9]) add(rbox(0.2, 0.22, 0.2, 0.02), mat(M), i * 0.3, 1.3, z);
        for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) { add(cyl(0.35, 0.38, 1.9), mat(M), x, 0.95, z); add(cone(0.45, 0.8), mat(S), x, 2.3, z); add(cyl(0.02, 0.02, 0.4, 6), mat("brown"), x, 2.85, z); add(prism([[0, 0], [0.3, 0.08], [0, 0.16]], 0.02), mat(A), x, 2.9, z); }
        add(rbox(0.6, 0.75, 0.08, 0.05), mat("brown"), 0, 0.38, 0.9);
        for (const x of [-0.6, 0.6]) add(rbox(0.2, 0.32, 0.06, 0.02), s.features.glow ? glowM("yellow") : mat(0x1b2a44), x, 0.85, 0.91);
        if (D >= 4) { add(cyl(0.45, 0.5, 1.3), mat(M), 0, 1.65, -0.2); add(cone(0.55, 0.9), mat(S), 0, 2.75, -0.2); }
      },
      sword() {
        const blade = add(prism([[-0.12, 0], [0.12, 0], [0.12, 2.0], [0, 2.35], [-0.12, 2.0]], 0.05), s.features.glow ? glowM(M === "silver" ? "cyan" : M) : mat(M === "brown" ? "silver" : M), 0, 0.95, 0);
        add(rbox(0.9, 0.12, 0.16, 0.04), mat(S), 0, 0.9, 0);
        for (const x of [-0.48, 0.48]) add(sph(0.08), mat(A === "brown" ? "gold" : A), x, 0.9, 0);
        add(cyl(0.07, 0.07, 0.6, 10), mat("brown"), 0, 0.52, 0);
        for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.075, 0.015, 6, 14), mat("black"), 0, 0.3 + i * 0.13, 0).rotation.x = Math.PI / 2;
        add(sph(0.11), mat(S), 0, 0.17, 0);
        if (D >= 3) add(sph(0.06), glowM(A === "brown" ? "red" : A), 0, 0.9, 0.09);
        g.rotation.z = 0.25;
      },
      character() {
        const skin = mat(0xf2c9a0);
        add(rbox(0.75, 0.85, 0.45), mat(M), 0, 1.25, 0);
        add(sph(0.38), skin, 0, 2.0, 0);
        add(sph(0.4, 1, 0.6, 1), mat(A === "yellow" ? "brown" : A), 0, 2.2, -0.04);
        eyes(0, 2.02, 0.33, 0.07, 0.13, g);
        add(sph(0.05), mat(0xe07a7a), 0, 1.88, 0.37);
        for (const sx of [-1, 1]) {
          add(rbox(0.2, 0.7, 0.2), mat(M), sx * 0.5, 1.25, 0); add(sph(0.1), skin, sx * 0.5, 0.85, 0);
          add(rbox(0.26, 0.7, 0.28), mat(S), sx * 0.18, 0.5, 0); add(rbox(0.3, 0.15, 0.4), mat("black"), sx * 0.18, 0.08, 0.05);
        }
        if (D >= 3) add(rbox(0.77, 0.12, 0.47, 0.03), mat("black"), 0, 0.88, 0);
        if (D >= 4) { add(cyl(0.42, 0.42, 0.05), mat(S), 0, 2.38, 0); add(cyl(0.28, 0.3, 0.3), mat(S), 0, 2.55, 0); }
        if (s.features.wings) for (const sx of [-1, 1]) { const w = add(prism([[0, 0], [0.9, 0.6], [0.7, -0.3]], 0.04), mat("white", { transparent: true, opacity: 0.85 }), sx * 0.3, 1.5, -0.3); w.rotation.y = sx > 0 ? -0.4 : Math.PI + 0.4; }
      },
      animal() {
        const sp = s.species, body = mat(M), belly = mat(S);
        const big = sp === "bear" ? 1.15 : 1;
        add(sph(0.6 * big, 1.35, 0.95, 1), body, 0, 0.85, 0);
        add(sph(0.42 * big, 1.1, 0.8, 0.9), belly, 0.15, 0.78, 0.12);
        const hx = 0.75, hy = 1.45;
        add(sph(0.48 * big), body, hx, hy, 0);
        add(sph(0.22, 1.2, 0.85, 1), belly, hx + 0.38, hy - 0.08, 0);
        add(sph(0.07), mat(0x222222), hx + 0.62, hy - 0.02, 0);
        const ear = (z) => {
          if (sp === "bunny") return add(sph(0.12, 1, 3.2, 0.6), body, hx - 0.05, hy + 0.65, z);
          if (sp === "bear" || sp === "dog") return add(sph(0.15), sp === "dog" ? mat(A === "pink" ? "brown" : A) : body, hx - 0.05, hy + 0.38, z);
          if (sp === "bird") return null;
          const e = add(cone(0.16, 0.38, 8), body, hx - 0.02, hy + 0.48, z); return e;
        };
        ear(-0.28); ear(0.28);
        if (s.features.face) { for (const z of [-1, 1]) { add(sph(0.08), mat("white"), hx + 0.4, hy + 0.14, z * 0.2); add(sph(0.045), mat(0x111111), hx + 0.46, hy + 0.15, z * 0.2); } if (cute) for (const z of [-1, 1]) add(sph(0.06, 1, 0.6, 1), mat("pink", { transparent: true, opacity: 0.7 }), hx + 0.38, hy - 0.08, z * 0.3); }
        for (const [x, z] of [[-0.45, -0.3], [-0.45, 0.3], [0.45, -0.3], [0.45, 0.3]]) add(cyl(0.12, 0.13, 0.45, 12), body, x, 0.24, z);
        if (sp === "fox" || sp === "cat" || sp === "dog" || sp === "dragon") { const t = add(sph(0.16, 1, 3.5, 1), sp === "fox" ? mat(S) : body, -0.95, 1.15, 0); t.rotation.z = 0.9; }
        if (sp === "bunny" || sp === "bear") add(sph(0.15), belly, -0.8, 0.95, 0);
        if (sp === "bird") { add(cone(0.1, 0.3, 8), mat("orange"), hx + 0.55, hy - 0.05, 0).rotation.z = -Math.PI / 2; }
        if (sp === "dragon") { for (let i = 0; i < 5; i++) add(cone(0.08, 0.25, 6), mat(A), -0.5 + i * 0.25, 1.45 - Math.abs(i - 2) * 0.03, 0); for (const z of [-0.18, 0.18]) add(cone(0.06, 0.3, 6), mat(A), hx - 0.15, hy + 0.5, z).rotation.z = 0.4; }
        if (s.features.wings || sp === "dragon" || sp === "bird") for (const sz of [-1, 1]) { const w = add(prism([[0, 0], [-0.9, 0.9], [-1.1, 0.1]], 0.04), mat(sp === "dragon" ? A : M), 0.1, 1.2, sz * 0.5); w.rotation.x = sz * -0.6; }
        if (s.features.pattern) for (let i = 0; i < 6; i++) add(sph(0.1, 1, 0.5, 1), mat(A === S ? "white" : A), -0.4 + (i % 3) * 0.35, 1.25 + Math.floor(i / 3) * 0.12, (i % 2 ? 0.3 : -0.3));
      },
      flower() {
        add(cyl(0.45, 0.35, 0.6), mat(S === "green" ? "brown" : S), 0, 0.3, 0);
        add(cyl(0.42, 0.42, 0.06), mat("brown", { roughness: 1 }), 0, 0.58, 0);
        add(cyl(0.04, 0.05, 1.5, 8), mat("green"), 0, 1.35, 0);
        for (const sx of [-1, 1]) { const l = add(sph(0.12, 2.2, 0.4, 1), mat("green"), sx * 0.22, 1.1 + (sx > 0 ? 0.2 : 0), 0); l.rotation.z = sx * 0.5; }
        const n = 5 + D;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const p = add(sph(0.16, 1.9, 0.55, 1), mat(M), Math.cos(a) * 0.32, 2.15, Math.sin(a) * 0.32); p.rotation.y = -a; p.rotation.z = 0.25; }
        add(sph(0.18), s.features.glow ? glowM(A) : mat(A), 0, 2.18, 0);
        if (s.features.face && cute) eyes(0, 2.2, 0.15, 0.04, 0.07, g);
      },
      mushroom() {
        add(cyl(0.3, 0.38, 0.9), mat(S), 0, 0.45, 0);
        const cap = new THREE.SphereGeometry(0.85, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.75, 1);
        add(cap, s.features.glow ? mat(M, { emissive: COLORS[M], emissiveIntensity: 0.35 }) : mat(M), 0, 0.85, 0);
        add(cyl(0.85, 0.85, 0.05), mat(S), 0, 0.85, 0);
        const n = s.features.pattern || D >= 2 ? 4 + D * 2 : 0;
        for (let i = 0; i < n; i++) { const a = i * 2.39, r = 0.35 + (i % 3) * 0.15; const yy = Math.sqrt(Math.max(0, 0.72 - r * r)) * 0.75 + 0.85; add(sph(0.09, 1, 0.4, 1), mat(A), Math.cos(a) * r, yy, Math.sin(a) * r); }
        if (s.features.face) eyes(0, 0.55, 0.3, 0.07, 0.12, g);
      },
      planet() {
        add(sph(1.0), mat(M, { roughness: 0.6 }), 0, 1.4, 0);
        if (s.features.pattern || D >= 3) for (const [y, sc] of [[0.25, 1.0], [-0.35, 0.95]]) { const b = add(new THREE.TorusGeometry(Math.sqrt(1 - y * y) * 1.0, 0.06, 8, 48), mat(S), 0, 1.4 + y, 0); b.rotation.x = Math.PI / 2; b.scale.setScalar(sc); }
        const ring = add(new THREE.TorusGeometry(1.6, 0.12, 6, 64), mat(A, { metalness: 0.4 }), 0, 1.4, 0); ring.rotation.x = Math.PI / 2.3; ring.scale.z = 0.25;
        for (let i = 0; i < Math.min(3, D - 1); i++) add(sph(0.14 + i * 0.03), mat("gray"), Math.cos(i * 2.1) * 2.1, 1.4 + (i - 1) * 0.5, Math.sin(i * 2.1) * 2.1);
        if (s.features.glow) add(sph(1.12), mat(M, { transparent: true, opacity: 0.18, emissive: COLORS[M], emissiveIntensity: 0.8 }), 0, 1.4, 0);
        if (s.features.face && cute) eyes(0, 1.55, 0.9, 0.12, 0.3, g);
      }
    };
    B[s.kind]();
    if (s.size === "small") g.scale.setScalar(0.8);
    const box = new THREE.Box3().setFromObject(g);
    g.userData.spec = s; g.userData.height = box.max.y - Math.min(0, box.min.y);
    return g;
  }

  window.KestrelModels = { KINDS, SPECIES, STYLES, COLORS: Object.keys(COLORS), normalize, guess, build };
})();
