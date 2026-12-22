/* Kestrel Model Maker v2: good-looking, animated low-poly 3D models from a small description.
   Needs three.js (THREE).
   KestrelModels.build(spec)        -> THREE.Group on y = 0 (userData.anims: per-frame functions, userData.front)
   KestrelModels.guess(text)        -> spec from words (works with no AI brain)
   KestrelModels.critic(spec, text) -> { spec, notes }: Kestrel's own quality check
   KestrelModels.describe(spec)     -> plain words, so the brain can review what it made
   KestrelModels.variants(spec)     -> 3 different versions */
(function () {
  "use strict";
  const KINDS = ["car", "robot", "house", "tree", "spaceship", "rocket", "airplane", "boat", "castle", "sword", "character", "animal", "flower", "mushroom", "planet",
    "snowman", "ghost", "slime", "helicopter", "train", "tank", "crystal", "cake", "fish", "pizza", "guitar", "chair", "falcon"];
  const SPECIES = ["cat", "dog", "bear", "bunny", "fox", "dragon", "bird", "dino", "unicorn", "penguin", "shark"];
  const ACCESSORIES = ["crown", "top_hat", "cap", "helmet", "sunglasses", "glasses", "headphones", "horns", "halo", "mustache", "bow_tie", "scarf", "backpack", "jetpack", "shield", "held_sword"];
  const ACC_WORDS = [[/crown|корон/, "crown"], [/top hat|tophat|цилиндр/, "top_hat"], [/\bcaps?\b|baseball|кепк/, "cap"], [/helmet|шлем/, "helmet"], [/sunglass|shades|солнцезащ|тёмные очки|темные очки/, "sunglasses"],
    [/(?<!sun)glasses|spectacles|(?<!тёмные )(?<!темные )очк/, "glasses"], [/headphone|headset|наушник/, "headphones"], [/horn|рог/, "horns"], [/halo|angel|нимб|ангел/, "halo"], [/mustache|moustache|усы|усам/, "mustache"],
    [/bow ?tie|бабочк/, "bow_tie"], [/scarf|шарф/, "scarf"], [/backpack|рюкзак/, "backpack"], [/jet ?pack|реактивн/, "jetpack"], [/shield|щит/, "shield"], [/holding a sword|with a sword|с мечом|sword in/, "held_sword"]];
  const STYLES = ["cute", "cool", "realistic", "futuristic", "retro"];
  const COLORS = {
    red: 0xe63946, orange: 0xf77f00, yellow: 0xfcbf49, lime: 0xa3e635, green: 0x2fb36b, cyan: 0x22d3ee, blue: 0x2563eb, navy: 0x1e3a8a,
    purple: 0x8b5cf6, pink: 0xf472b6, white: 0xf3f6fb, black: 0x232a3b, gray: 0x9ca3af, brown: 0x8b5a2b, gold: 0xf5c542, silver: 0xcbd5e1
  };
  const NAMES = Object.keys(COLORS);
  const METAL = { gold: 1, silver: 1 };
  const DARK = { black: 1, navy: 1, brown: 1, purple: 1 };
  const PAIR = { red: ["white", "gold"], orange: ["white", "brown"], yellow: ["brown", "orange"], lime: ["green", "white"], green: ["lime", "gold"], cyan: ["navy", "white"],
    blue: ["white", "yellow"], navy: ["gold", "cyan"], purple: ["gold", "pink"], pink: ["white", "purple"], white: ["blue", "red"], black: ["red", "gold"],
    gray: ["blue", "yellow"], brown: ["orange", "white"], gold: ["red", "white"], silver: ["blue", "cyan"] };
  const FRONT = { car: "x", airplane: "x", spaceship: "x", animal: "x", boat: "x", rocket: "y", sword: "y", planet: "z", robot: "z", character: "z", house: "z", tree: "z", castle: "z", flower: "z", mushroom: "z",
    snowman: "z", ghost: "z", slime: "z", helicopter: "x", train: "x", tank: "x", crystal: "z", cake: "z", parts: "z", fish: "x", pizza: "z", guitar: "z", chair: "z", falcon: "z" };

  /* V37: more kinds can be added from other files, and any model can get a finish (robot, ice, lava...) */
  const EXT = {}, SOLO = { animal: 1, fish: 1, falcon: 1, car: 1, airplane: 1, helicopter: 1, train: 1, tank: 1, boat: 1, spaceship: 1 };
  const FINISHES = ["robot", "ice", "lava", "ghostly", "candy", "wood", "stone", "galaxy", "zombie"];
  const FINISH_WORDS = [[/robot|cyber|mecha|робот|кибер|механич/, "robot"], [/\bic[ey]\b|frozen|frost|ледян|изо льда|замёрз|замерз/, "ice"], [/lava|flaming|\bfiery\b|\bfire\b|лавов|огненн|из лавы/, "lava"], [/ghostly|призрачн/, "ghostly"],
    [/candy|конфетн|из конфет/, "candy"], [/wooden|деревянн|из дерева/, "wood"], [/\bstone\b|каменн|из камня/, "stone"], [/galaxy|cosmic|галактич|космическ(?!.{0,3} кораб)/, "galaxy"], [/zombie|зомби/, "zombie"]];
  const HERO_GEAR = { zombie: [], ninja: ["scarf"], astronaut: ["helmet", "jetpack"], wizard: ["top_hat"], knight: ["helmet"], pirate: ["cap"], princess: ["crown"], superhero: ["scarf"] };
  function register(kind, o) {
    if (!KINDS.includes(kind)) KINDS.push(kind);
    EXT[kind] = o; FRONT[kind] = o.front || "z"; if (o.solo) SOLO[kind] = 1;
    if (o.words) KIND_WORDS.unshift([o.words, kind]);
  }

  function normalize(s) {
    s = s || {};
    const one = (v, list, d) => list.includes(v) ? v : d;
    const col = (v, d) => COLORS[v] != null ? v : d;
    const kind = Array.isArray(s.parts) && s.parts.length ? "parts" : one(s.kind, KINDS, "robot");
    const f = s.features || {};
    return {
      name: String(s.name || kind[0].toUpperCase() + kind.slice(1)).slice(0, 40),
      kind, species: one(s.species, SPECIES, "cat"), style: one(s.style, STYLES, "cute"),
      finish: one(s.finish, FINISHES, null), main: col(s.main, "blue"), second: col(s.second, "white"), accent: col(s.accent, "yellow"),
      scene: !!s.scene, low: !!s.low, details: Math.max(1, Math.min(5, Math.round(Number(s.details) || 3))),
      accessories: Array.isArray(s.accessories) ? [...new Set(s.accessories.filter(a => ACCESSORIES.includes(a)))].slice(0, 4) : [],
      parts: Array.isArray(s.parts) ? s.parts.slice(0, 40) : null,
      features: { wings: !!f.wings, glow: !!f.glow, pattern: !!f.pattern, face: f.face == null ? true : !!f.face, outline: f.outline == null ? true : !!f.outline, animate: f.animate == null ? true : !!f.animate }
    };
  }

  const KIND_WORDS = [[/falcon|kestrel|сокол|пустельг/, "falcon"], [/fish|shark|рыб|акул/, "fish"], [/pizza|пицц/, "pizza"], [/guitar|гитар/, "guitar"], [/chair|armchair|стул|кресл/, "chair"], [/snow ?man|снеговик/, "snowman"], [/ghost|призрак|привид|приведен/, "ghost"], [/slime|blob|monster|слайм|слизн|монстр/, "slime"], [/helicopter|вертол/, "helicopter"],
    [/\btrains?\b|locomotive|поезд|паровоз/, "train"], [/\btanks?\b|танк/, "tank"], [/crystal|\bgems?\b|diamond|кристалл|алмаз/, "crystal"], [/cake|cupcake|торт|пирожн/, "cake"],
    [/planet|планет/, "planet"], [/spaceship|space ship|\bufo\b|starship|нло/, "spaceship"], [/\bcars?\b|truck|машин|авто/, "car"], [/robot|робот|mech/, "robot"],
    [/house|home|cottage|дом(?!ик\S* животн)|изб|хижин/, "house"], [/tree|дерев|ёлк|елк|pine/, "tree"], [/rocket|ракет/, "rocket"], [/airplane|aeroplane|\bplanes?\b|\bjets?\b|самолёт|самолет/, "airplane"],
    [/boat|\bships?\b|sail|лодк|яхт|корабл/, "boat"], [/castle|fortress|tower|зам[о]?к(?!ну)|крепост|башн/, "castle"], [/sword|blade|меч/, "sword"],
    [/person|character|hero|\bgirl|\bboy|\bman\b|woman|knight|wizard|человек|герой|девоч|мальчик|рыцар|волшеб/, "character"],
    [/\bcats?\b|kitten|\bdogs?\b|puppy|\bbears?\b|bunny|rabbit|\bfox|dragon|\bbirds?\b|animal|dino|t-?rex|unicorn|horse|pony|penguin|(?:^|[\s-])кот(?!ор|л|ёл|лет)|котён|котик|коте|кош[ке]|кошеч|динозавр|единорог|лошад|пони|пингвин|собак|соба[чк]|щен[ок]|пёс|пес[^тнок]|(?:^|\s)псы?(?=\s)|медвед|медвеж|мишк|заяц|зайц|зайк|зайч|кролик|крольч|лис[аиуыео]|дракон|птиц|птич|попуга|животн/, "animal"],
    [/flower|\brose|tulip|цвет(?:ок|к[аиоуе]|очек|ы)|(?<!г)роз[аыу]|тюльпан|ромашк/, "flower"], [/mushroom|гриб/, "mushroom"]];
  const COLOR_WORDS = [[/red|красн/, "red"], [/orange|оранж/, "orange"], [/yellow|жёлт|желт/, "yellow"], [/lime|салат/, "lime"], [/green|зелён|зелен/, "green"], [/cyan|turquoise|бирюз/, "cyan"],
    [/navy|dark blue|тёмно-син|темно-син/, "navy"], [/blue|син|голуб/, "blue"], [/purple|violet|фиолет/, "purple"], [/pink|розов/, "pink"], [/white|бел/, "white"], [/black|чёрн|черн/, "black"],
    [/gr[ae]y|сер(?!д)/, "gray"], [/brown|коричн/, "brown"], [/gold|золот/, "gold"], [/silver|серебр/, "silver"]];

  function hits(text) {
    const t = " " + String(text || "").toLowerCase() + " ";
    // words such as "wooden" or "robot" can say what a model is made of, so they must not hide the real subject
    const plain = t.replace(/деревянн\S*|из дерева|wooden|каменн\S*|конфетн\S*|огненн\S*|ледян\S*|космическ\S*(?!\s*кораб)|призрачн\S*|ghostly/g, " ");
    const LINK = /(?:\bwith|\band|\bon|\briding|\bvs\.?|\bagainst|(?:^|[\s,])(?:с|со|и|на|верхом на|против))\s+(?:\S+\s+)?$/;
    let kw = KIND_WORDS.find(([re]) => re.test(plain)), finish = null, extra = [];
    const solo = () => KIND_WORDS.find(([re, k]) => { if (!SOLO[k]) return false; const m = plain.match(re); return m && !LINK.test(plain.slice(0, m.index)); });
    // "robot dolphin", "zombie dog", "ninja cat": the animal or vehicle is the model
    if (kw && !SOLO[kw[1]] && (kw[1] === "robot" || HERO_GEAR[kw[1]])) {
      const other = solo(), m = plain.match(kw[0]);
      if (other && !LINK.test(plain.slice(0, m.index))) { if (kw[1] === "robot" || kw[1] === "zombie") finish = kw[1]; else extra = HERO_GEAR[kw[1]]; kw = other; }
    }
    if (!finish && kw && SOLO[kw[1]]) for (const [re, f] of [[/robot|cyber|mecha|робот|кибер|механич/, "robot"], [/zombie|зомби/, "zombie"]]) { const m = plain.match(re); if (m && !LINK.test(plain.slice(0, m.index))) finish = f; }
    if (!finish) { const fw = FINISH_WORDS.find(([re, f]) => re.test(t) && f !== "robot" && f !== "zombie"); if (fw) finish = fw[1]; }
    const found = [];
    for (const [re, c] of COLOR_WORDS) { const m = t.match(re); if (m) found.push([m.index, c]); }
    found.sort((a, b) => a[0] - b[0]);
    return {
      t, kind: kw ? kw[1] : null, finish, colors: found.map(x => x[1]),
      wings: /wing|крыл/.test(t), glow: /glow|neon|light up|shin|свет|неон|сия/.test(t), pattern: /stripe|spot|pattern|полос|пятн|узор/.test(t),
      detailed: /detail|детал|epic|awesome|круто/.test(t), simple: /simple|прост/.test(t), noFace: /no face|без лиц/.test(t),
      accessories: [...new Set([...extra, ...ACC_WORDS.filter(([re]) => re.test(t)).map(x => x[1])])]
    };
  }

  function guess(text) {
    const h = hits(text), t = h.t, has = re => re.test(t);
    const kind = h.kind || "robot";
    const species = has(/shark|акул/) ? "shark" : has(/dino|t-?rex|динозавр/) ? "dino" : has(/unicorn|horse|pony|единорог|лошад|пони/) ? "unicorn" : has(/penguin|пингвин/) ? "penguin" : has(/dragon|дракон/) ? "dragon" : has(/\bdogs?\b|puppy|пёс|пес[^тнок]|собак|соба[чк]|щен[ок]/) ? "dog" : has(/\bbears?\b|медвед|медвеж|мишк/) ? "bear" : has(/bunny|rabbit|заяц|зайц|зайк|зайч|кролик|крольч/) ? "bunny" : has(/\bfox|лис[аиуыео]/) ? "fox" : has(/\bbirds?\b|птиц|птич|попуга/) ? "bird" : "cat";
    const defaults = { car: ["red", "black", "yellow"], robot: ["blue", "silver", "cyan"], house: ["white", "red", "brown"], tree: ["green", "brown", "red"], spaceship: ["silver", "blue", "cyan"],
      rocket: ["white", "red", "orange"], airplane: ["white", "blue", "red"], boat: ["brown", "white", "red"], castle: ["gray", "blue", "gold"], sword: ["silver", "gold", "brown"],
      character: ["blue", "red", "brown"], snowman: ["red", "black", "orange"], ghost: ["white", "purple", "cyan"], slime: ["lime", "green", "white"], helicopter: ["red", "white", "yellow"],
      train: ["red", "black", "gold"], fish: species === "shark" ? ["gray", "white", "gray"] : ["orange", "white", "yellow"], pizza: ["red", "yellow", "green"], guitar: ["red", "black", "gold"], chair: ["blue", "brown", "white"], falcon: ["blue", "white", "yellow"], tank: ["green", "brown", "gray"], crystal: ["cyan", "purple", "white"], cake: ["pink", "white", "red"],
      animal: species === "dino" ? ["green", "lime", "orange"] : species === "unicorn" ? ["white", "pink", "gold"] : species === "penguin" ? ["black", "white", "orange"] : species === "dragon" ? ["green", "lime", "gold"] : species === "bear" ? ["brown", "orange", "pink"] : species === "bunny" ? ["white", "pink", "pink"] : ["orange", "white", "pink"],
      flower: ["pink", "green", "yellow"], mushroom: ["red", "white", "white"], planet: ["cyan", "purple", "gold"] }[kind] || (EXT[kind] && EXT[kind].colors) || ["blue", "white", "yellow"];
    const cols = h.colors;
    const style = has(/futur|sci-fi|neon|cyber|футур/) ? "futuristic" : has(/retro|pixel|\bold\b|ретро/) ? "retro" : has(/real|реалист/) ? "realistic" : has(/scary|dark|evil|electric|rock|страш|зл|электр/) ? "cool" : "cute";
    const accessories = h.accessories;
    return normalize({
      name: String(text || "").trim().split(/\s+/).slice(0, 3).join(" ") || kind, kind, species, style, accessories, finish: h.finish,
      main: cols[0] || defaults[0], second: cols[1] || defaults[1], accent: cols[2] || cols[1] || defaults[2],
      details: h.simple ? 2 : h.detailed ? 5 : 4,
      features: { wings: h.wings || (kind === "animal" && species === "dragon"), glow: h.glow || style === "futuristic", pattern: h.pattern, face: !h.noFace }
    });
  }

  /* Kestrel's own quality check: fixes things that make models look bad or not match the words */
  function critic(spec, text) {
    const s = normalize(spec), notes = [], h = hits(text || "");
    const fix = (msg, f) => { f(); notes.push(msg); };
    if (h.kind && s.kind !== h.kind) fix("it was the wrong type, changed to " + h.kind, () => { s.kind = h.kind; s.species = guess(text).species; });
    if (s.kind === "animal" && /dragon|дракон/.test(h.t) && s.species !== "dragon") fix("made it a dragon, like you asked", () => { s.species = "dragon"; });
    if (h.finish && s.finish !== h.finish) fix("made it " + h.finish + ", like you asked", () => { s.finish = h.finish; });
    if (h.colors.length && !h.colors.includes(s.main)) fix("used your color " + h.colors[0], () => { s.main = h.colors[0]; });
    if (h.colors.length > 1 && ![s.second, s.accent].includes(h.colors[1])) fix("added your second color " + h.colors[1], () => { s.accent = h.colors[1]; if (s.kind !== "animal") s.second = h.colors[1]; });
    if (s.kind === "fish" && s.species === "shark" && !h.colors.includes(s.accent) && !["gray", "navy", "black", "blue"].includes(s.accent)) { s.accent = "navy"; }
    if (s.second === s.main) fix("two colors were the same, picked a matching one", () => { s.second = PAIR[s.main][0]; });
    if (s.accent === s.main) fix("the detail color matched the body, picked a brighter one", () => { s.accent = PAIR[s.main][1] === s.second ? PAIR[s.main][0] : PAIR[s.main][1]; });
    if (h.wings && !s.features.wings) fix("added the wings you asked for", () => { s.features.wings = true; });
    if (h.glow && !s.features.glow) fix("turned on the glow you asked for", () => { s.features.glow = true; });
    if (h.pattern && !s.features.pattern) fix("added the pattern you asked for", () => { s.features.pattern = true; });
    if (h.detailed && s.details < 4) fix("added more details", () => { s.details = 5; });
    if (!h.simple && s.details < 3) fix("too plain, added more details", () => { s.details = 3; });
    if (s.style === "futuristic" && !s.features.glow) fix("futuristic things glow, so it glows now", () => { s.features.glow = true; });
    if (DARK[s.main] && DARK[s.second] && DARK[s.accent]) fix("all colors were dark, added a bright one", () => { s.accent = "gold"; });
    if (s.kind === "tree" && !["green", "lime", "pink", "orange", "yellow", "red", "white"].includes(s.main)) fix("leaves look better green", () => { s.main = "green"; });
    if (s.kind === "flower" && ["green", "brown", "black"].includes(s.main) && !h.colors.includes(s.main)) fix("petals look better pink", () => { s.main = "pink"; });
    if (s.kind === "sword" && ["brown", "black"].includes(s.main) && !h.colors.includes(s.main)) fix("blades look better silver", () => { s.main = "silver"; });
    for (const a of h.accessories) if (!s.accessories.includes(a) && s.accessories.length < 4) fix("added the " + a.replace("_", " ") + " you asked for", () => { s.accessories.push(a); });
    if (s.kind === "animal" && /dino|t-?rex|динозавр/.test(h.t) && s.species !== "dino") fix("made it a dinosaur", () => { s.species = "dino"; });
    if (s.kind === "animal" && /unicorn|единорог/.test(h.t) && s.species !== "unicorn") fix("made it a unicorn", () => { s.species = "unicorn"; });
    if (s.kind === "animal" && s.species === "dragon" && !s.features.wings && !/no wing|без крыл/.test(h.t)) fix("dragons need wings", () => { s.features.wings = true; });
    return { spec: s, notes };
  }

  function describe(spec) {
    const s = normalize(spec), f = s.features;
    return [s.finish ? "made of " + s.finish : "", s.kind === "animal" ? "a " + s.species + " (animal)" : "a " + s.kind, s.style + " style", s.main + " body", s.second + " second color", s.accent + " details",
      "detail level " + s.details + " of 5", s.accessories.length ? "wearing " + s.accessories.join(", ").replace(/_/g, " ") : "no accessories", f.wings ? "with wings" : "no wings", f.glow ? "glowing" : "not glowing", f.pattern ? "with a pattern" : "no pattern", f.face ? "with a cute face" : "no face"].filter(Boolean).join(", ");
  }

  function variants(spec) {
    const s = normalize(spec), out = [], p = PAIR[s.main];
    out.push(Object.assign({}, s, { name: s.name + " (classic)" }));
    out.push(normalize(Object.assign({}, s, { name: s.name + " (bright)", second: p[0], accent: p[1], details: 5, features: Object.assign({}, s.features, { glow: true }) })));
    const pool = NAMES.filter(c => c !== s.main && !METAL[c] && c !== "black"), alt = pool[Math.floor(Math.random() * pool.length)];
    out.push(normalize(Object.assign({}, s, { name: s.name + " (" + alt + ")", main: alt, second: PAIR[alt][0], accent: PAIR[alt][1], style: s.style === "cute" ? "cool" : "cute", features: Object.assign({}, s.features, { pattern: !s.features.pattern }) })));
    return out;
  }

  function finishLook(f, name) {
    const hex = COLORS[name];
    if (f === "robot") return { metalness: 0.62, roughness: 0.32 };
    if (f === "ice") return { color: new THREE.Color(hex).lerp(new THREE.Color(0x9fe4ff), 0.72).getHex(), transparent: true, opacity: 0.86, roughness: 0.08, metalness: 0.05, emissive: 0x2a7fb0, emissiveIntensity: 0.18 };
    if (f === "lava") return name === "white" || name === "yellow" || name === "gold" ? { color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1.1 } : { color: new THREE.Color(hex).lerp(new THREE.Color(0x2a1512), 0.78).getHex(), roughness: 0.95, emissive: 0x7a1c00, emissiveIntensity: 0.25 };
    if (f === "ghostly") return { transparent: true, opacity: 0.62, emissive: hex, emissiveIntensity: 0.35 };
    if (f === "candy") return { color: new THREE.Color(hex).lerp(new THREE.Color(0xffb3dd), 0.35).getHex(), roughness: 0.12, metalness: 0.05 };
    if (f === "wood") return { color: new THREE.Color(hex).lerp(new THREE.Color(0xa8713a), 0.75).getHex(), roughness: 0.92, metalness: 0 };
    if (f === "stone") return { color: new THREE.Color(hex).lerp(new THREE.Color(0x8d929c), 0.78).getHex(), roughness: 1, metalness: 0 };
    if (f === "galaxy") return { color: new THREE.Color(hex).lerp(new THREE.Color(0x3b1a80), 0.7).getHex(), emissive: 0x5b2bd0, emissiveIntensity: 0.4, roughness: 0.3 };
    if (f === "zombie") return { color: new THREE.Color(hex).lerp(new THREE.Color(0x6f8f4a), 0.55).getHex(), roughness: 0.9 };
    return {};
  }
  function addFinish(s, AN, g, add, grp, mat, glowM, sph, cyl, cone, anim) {
    const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()), top = AN.head;
    if (s.finish === "robot") {
      const o = top ? grp(top.at[0], top.at[1], top.at[2], top.obj) : grp((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2, g), k = top ? top.r : Math.min(sz.x, sz.z) * 0.3;
      add(cyl(k * 0.06, k * 0.09, k * 0.7, 8), mat("silver"), 0, k * 0.3, 0, o); const tip = add(sph(k * 0.16), glowM("red"), 0, k * 0.72, 0, o);
      anim(t => { tip.scale.setScalar(1 + Math.max(0, Math.sin(t * 5)) * 0.35); });
    }
    const n = s.finish === "galaxy" ? 16 : s.finish === "lava" ? 9 : s.finish === "ice" ? 7 : 0, dots = [];
    for (let i = 0; i < n; i++) { const c = s.finish === "galaxy" ? "white" : s.finish === "lava" ? "orange" : "cyan"; dots.push([add(sph(Math.max(0.025, sz.y * 0.016)), glowM(c), 0, 0, 0), i]); }
    if (n) anim(t => dots.forEach(([d, i]) => { const a = i * 2.4 + t * 0.35, k = (t * 0.22 + i / n) % 1; d.position.set((b.min.x + b.max.x) / 2 + Math.cos(a) * sz.x * 0.62, s.finish === "ice" ? b.max.y * (1 - k) + 0.05 : b.min.y + k * sz.y * 1.1, (b.min.z + b.max.z) / 2 + Math.sin(a) * Math.max(sz.z, sz.x * 0.5) * 0.75); }));
  }

  /* ---------- building ---------- */
  function build(spec) {
    const s = normalize(spec);
    const T = THREE, g = new T.Group(), anims = [];
    const anim = f => { if (s.features.animate) anims.push(f); };
    const cute = s.style === "cute", sharp = s.style === "cool" || s.style === "futuristic", retro = s.style === "retro";
    const cache = {};
    const mat = (name, o) => {
      const hex = typeof name === "number" ? name : COLORS[name];
      if (s.finish && typeof name === "string" && !(o && (o.transparent || o.emissive != null))) o = Object.assign({}, o || {}, finishLook(s.finish, name));
      const key = hex + JSON.stringify(o || {});
      if (cache[key]) return cache[key];
      const metal = typeof name === "string" && METAL[name];
      return cache[key] = new T.MeshStandardMaterial(Object.assign({
        color: hex, roughness: metal ? 0.3 : s.style === "realistic" ? 0.75 : 0.5, metalness: metal ? 0.85 : sharp ? 0.2 : 0.02, flatShading: retro
      }, o || {}));
    };
    const glowM = name => mat(name, { emissive: COLORS[name] != null ? COLORS[name] : name, emissiveIntensity: 0.9 });
    const M = s.main, S = s.second, A = s.accent, D = s.details;
    const add = (geo, m, x, y, z, parent) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; (parent || g).add(o); return o; };
    const grp = (x, y, z, parent) => { const o = new T.Group(); o.position.set(x || 0, y || 0, z || 0); (parent || g).add(o); return o; };
    const seg = retro ? 6 : s.low ? 11 : 24;
    function rbox(w, h, d, r) {
      r = Math.min(r == null ? (cute ? 0.18 : sharp ? 0.04 : 0.1) : r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
      const sh = new T.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
      sh.moveTo(x, y - r); sh.lineTo(x + ww, y - r); sh.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y); sh.lineTo(x + ww + r, y + hh);
      sh.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r); sh.lineTo(x, y + hh + r); sh.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh); sh.lineTo(x - r, y); sh.quadraticCurveTo(x - r, y - r, x, y - r);
      const geo = new T.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.98, bevelSegments: retro || s.low ? 1 : 3, curveSegments: retro || s.low ? 2 : 6 });
      geo.center(); return geo;
    }
    const sph = (r, sx, sy, sz) => { const geo = new T.SphereGeometry(r, seg, Math.max(6, seg * 0.75)); if (sx) geo.scale(sx, sy, sz); return geo; };
    const cyl = (rt, rb, h, n) => new T.CylinderGeometry(rt, rb, h, s.low ? Math.min(n || seg, 10) : n || seg);
    const cone = (r, h, n) => new T.ConeGeometry(r, h, s.low ? Math.min(n || seg, 10) : n || seg);
    function prism(points, depth) { const sh = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))); const geo = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 }); geo.translate(0, 0, -depth / 2); return geo; }
    const blinkers = [];
    const AN = {}; // where accessories go: head (top of head), neck, back, hand
    const anchor = (name, obj, x, y, z, r, face) => { AN[name] = { obj, at: [x, y, z], r: r || 0.4, face: face || "z" }; };
    function eyes(x, y, z, size, spread, parent, axis) {
      if (!s.features.face) return;
      for (const sx of [-1, 1]) {
        const e = grp(axis === "x" ? x : x + sx * spread, y, axis === "x" ? z + sx * spread : z, parent);
        if (axis === "x") e.rotation.y = Math.PI / 2;
        const w = add(sph(size), mat("white"), 0, 0, 0, e); w.scale.z = 0.7;
        add(sph(size * 0.58), mat(0x111111), 0, -size * 0.05, size * 0.5, e);
        add(sph(size * 0.2), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.7 }), size * 0.2, size * 0.22, size * 0.85, e);
        blinkers.push(e);
      }
    }
    function cheeks(x, y, z, size, spread, parent, axis) {
      if (!s.features.face || !cute) return;
      for (const sx of [-1, 1]) { const c = add(sph(size, 1, 0.55, 0.4), mat("pink", { transparent: true, opacity: 0.75 }), axis === "x" ? x : x + sx * spread, y, axis === "x" ? z + sx * spread : z, parent); if (axis === "x") c.rotation.y = Math.PI / 2; }
    }
    const bob = (o, amp, speed) => { const y0 = o.position.y, ph = Math.random() * 6; anim(t => { o.position.y = y0 + Math.sin(t * (speed || 2) + ph) * amp; }); };
    const sway = (o, amp, speed, axis) => { const ax = axis || "z", r0 = o.rotation[ax], ph = Math.random() * 6; anim(t => { o.rotation[ax] = r0 + Math.sin(t * (speed || 1.5) + ph) * amp; }); };

    const B = {
      car() {
        const body = grp(0, 0, 0);
        add(rbox(2.3, 0.6, 1.15), mat(M), 0, 0.62, 0, body);
        add(rbox(1.25, 0.55, 1.0), mat(M), -0.15, 1.15, 0, body);
        add(rbox(1.27, 0.38, 1.02, 0.06), mat(0x1b2a44, { roughness: 0.1, metalness: 0.4 }), -0.15, 1.18, 0, body);
        const wheels = [];
        for (const [x, z] of [[-0.75, 0.55], [0.75, 0.55], [-0.75, -0.55], [0.75, -0.55]]) {
          const w = grp(x, 0.34, z); w.rotation.x = Math.PI / 2;
          add(cyl(0.34, 0.34, 0.26), mat("black", { roughness: 0.85 }), 0, 0, 0, w);
          add(cyl(0.2, 0.2, 0.28), mat(D >= 4 ? A : "silver"), 0, 0, 0, w);
          if (D >= 3) for (let i = 0; i < 3; i++) add(rbox(0.36, 0.3, 0.05, 0.01), mat("gray"), 0, 0, 0, w).rotation.y = i * Math.PI / 3;
          wheels.push(w);
        }
        anim((t, dt) => { for (const w of wheels) w.rotation.y -= dt * 3; });
        for (const z of [-0.35, 0.35]) { add(sph(0.1), glowM(0xfff3b0), 1.16, 0.7, z, body); add(sph(0.08), glowM(0xff3344), -1.16, 0.7, z, body); }
        if (s.features.pattern || D >= 3) add(rbox(2.32, 0.1, 0.25, 0.03), mat(A), 0, 0.93, 0, body);
        if (D >= 4) { for (const z of [-0.55, 0.55]) add(rbox(0.12, 0.08, 0.14, 0.02), mat(M), 0.35, 1.05, z * 1.05, body); add(cyl(0.06, 0.06, 0.25), mat("silver"), -1.2, 0.4, 0.3, body).rotation.z = Math.PI / 2; for (const z of [-0.58, 0.58]) add(rbox(0.02, 0.4, 0.02, 0.005), mat("black"), 0.05, 0.62, z, body); }
        if (sharp || D >= 5) { add(rbox(0.12, 0.3, 0.9, 0.03), mat(S), -1.05, 1.05, 0, body); add(rbox(0.35, 0.06, 1.1, 0.03), mat(A), -1.12, 1.22, 0, body); }
        if (s.features.wings) for (const z of [-1, 1]) add(prism([[0, 0], [0.9, 0], [0.2, 0.5]], 0.06), mat(A), -0.4, 0.8, z * 0.75, body).rotation.x = Math.PI / 2;
        if (s.features.glow) add(rbox(2.0, 0.04, 1.0, 0.02), glowM(A === "black" ? "cyan" : A), 0, 0.22, 0, body);
        if (cute) eyes(1.0, 1.12, 0, 0.11, 0.28, body, "x");
        bob(body, 0.015, 9);
      },
      robot() {
        const body = grp(0, 0, 0), head = grp(0, 2.5, 0, body);
        add(rbox(1.1, 1.15, 0.75), mat(M), 0, 1.55, 0, body);
        add(rbox(0.6, 0.45, 0.1, 0.05), s.features.glow ? glowM(A) : mat(A), 0, 1.65, 0.38, body);
        add(rbox(0.85, 0.65, 0.65), mat(S), 0, 0, 0, head);
        if (s.features.face) {
          if (sharp) add(rbox(0.7, 0.16, 0.05, 0.03), glowM(A), 0, 0.05, 0.33, head);
          else for (const x of [-0.2, 0.2]) blinkers.push(add(sph(0.1), glowM(A), x, 0.05, 0.33, head));
          add(rbox(0.3, 0.05, 0.03, 0.01), mat("black"), 0, -0.15, 0.33, head);
        }
        add(cyl(0.03, 0.03, 0.35, 8), mat("silver"), 0, 0.48, 0, head);
        const bulb = add(sph(0.08), mat(A, { emissive: COLORS[A], emissiveIntensity: 0.9 }), 0, 0.68, 0, head);
        anim(t => { bulb.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(t * 3)) * 0.9; });
        const arms = [];
        for (const sx of [-1, 1]) {
          add(sph(0.2), mat(S), sx * 0.7, 2.0, 0, body);
          const arm = grp(sx * 0.75, 2.0, 0, body); arms.push([arm, sx]);
          add(rbox(0.25, 0.8, 0.25), mat(M), 0, -0.5, 0, arm);
          add(sph(0.17), mat("silver"), 0, -1.0, 0, arm);
          add(rbox(0.32, 0.75, 0.35), mat(S), sx * 0.28, 0.6, 0, body);
          add(rbox(0.38, 0.18, 0.5), mat(M), sx * 0.28, 0.12, 0.05, body);
          if (D >= 3) add(sph(0.06), glowM(A), sx * 0.15, 1.25, 0.38, body);
          if (D >= 4) add(rbox(0.42, 0.18, 0.42), mat(A), sx * 0.72, 2.15, 0, body);
          if (D >= 5) add(sph(0.12), mat("silver"), sx * 0.28, 0.6, 0.2, body);
        }
        if (D >= 4) add(rbox(1.14, 0.12, 0.79, 0.03), mat("black"), 0, 1.02, 0, body);
        anim(t => { for (const [a, sx] of arms) a.rotation.x = Math.sin(t * 2 + sx) * 0.25; head.rotation.y = Math.sin(t * 0.8) * 0.25; });
        if (s.features.wings) for (const sx of [-1, 1]) { const w = add(prism([[0, 0], [1.1, 0.5], [0.9, -0.2]], 0.06), mat(A), sx * 0.45, 1.85, -0.45, body); w.rotation.y = sx > 0 ? -0.3 : Math.PI + 0.3; }
        if (D >= 4) add(rbox(0.5, 0.6, 0.3), mat(S), 0, 1.6, -0.5, body);
        anchor("head", head, 0, 0.33, 0, 0.45); anchor("neck", body, 0, 2.17, 0, 0.32); anchor("back", body, 0, 1.6, -0.4); anchor("hand", arms[1][0], 0, -1.05, 0.12);
        bob(body, 0.04, 2.5);
      },
      house() {
        add(rbox(2.2, 1.5, 1.7, 0.05), mat(M), 0, 0.75, 0);
        add(prism([[-1.35, 0], [1.35, 0], [0, 1.0]], 1.95), mat(S, { flatShading: true }), 0, 1.5, 0);
        if (D >= 4) for (let i = 0; i < 3; i++) { const y = 1.68 + i * 0.25, half = 1.35 * (1 - (y - 1.5)); add(rbox(Math.max(0.3, half * 2 - 0.1), 0.04, 1.98, 0.01), mat(S === "black" ? "gray" : "black", { transparent: true, opacity: 0.22 }), 0, y, 0); }
        add(rbox(0.45, 0.8, 0.06, 0.03), mat(A), 0, 0.4, 0.86); add(sph(0.04), mat("gold"), 0.13, 0.42, 0.9);
        const winM = mat(0x9fd8ff, { emissive: 0xffd27a, emissiveIntensity: s.features.glow ? 0.8 : 0.15 });
        for (const x of [-0.65, 0.65]) {
          add(rbox(0.45, 0.42, 0.06, 0.02), winM, x, 0.95, 0.86); add(rbox(0.5, 0.06, 0.08, 0.01), mat("white"), x, 0.72, 0.88);
          if (D >= 3) { add(rbox(0.03, 0.42, 0.08, 0.005), mat("white"), x, 0.95, 0.88); add(rbox(0.45, 0.03, 0.08, 0.005), mat("white"), x, 0.95, 0.88); }
        }
        add(rbox(0.3, 0.7, 0.3, 0.03), mat("brown"), 0.6, 2.2, -0.3);
        const puffs = [];
        for (let i = 0; i < 3; i++) puffs.push(add(sph(0.12), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), 0.6, 2.6, -0.3));
        anim(t => { puffs.forEach((p, i) => { const k = (t * 0.4 + i / 3) % 1; p.position.y = 2.6 + k * 1.0; p.position.x = 0.6 + Math.sin(k * 6) * 0.1; p.scale.setScalar(0.6 + k * 1.4); p.material.opacity = 0.7 * (1 - k); }); });
        if (D >= 3) { add(rbox(0.6, 0.04, 1.0, 0.02), mat("gray"), 0, 0.02, 1.35); add(rbox(0.6, 0.1, 0.25, 0.02), mat("gray"), 0, 0.05, 0.95); }
        if (D >= 4) for (let i = -4; i <= 4; i++) add(rbox(0.08, 0.4, 0.06, 0.02), mat("white"), i * 0.28, 0.2, 1.85);
        if (D >= 5) { for (const x of [-0.9, 0.9]) { add(cyl(0.03, 0.03, 0.25, 6), mat("green"), x, 0.12, 1.1); add(sph(0.09), mat(A), x, 0.3, 1.1); } add(cyl(0.03, 0.03, 0.5, 6), mat("brown"), 1.0, 0.25, 1.5); add(rbox(0.2, 0.14, 0.12, 0.03), mat("red"), 1.0, 0.55, 1.5); }
        if (cute) eyes(0, 1.85, 0.95, 0.12, 0.25, g);
      },
      tree() {
        add(cyl(0.16, 0.26, 1.3, 10), mat("brown", { roughness: 0.9 }), 0, 0.65, 0);
        const fruit = ["brown", "white", "green", "lime"].includes(S) ? A : S;
        const top = grp(0, 0, 0);
        if (sharp || s.style === "realistic") { for (let i = 0; i < 3; i++) add(cone(0.95 - i * 0.22, 1.0, retro ? 6 : 14), mat(M), 0, 1.4 + i * 0.6, 0, top); }
        else { add(sph(0.85), mat(M), 0, 1.85, 0, top); add(sph(0.6), mat(M), 0.55, 1.55, 0.1, top); add(sph(0.6), mat(M), -0.5, 1.6, -0.1, top); add(sph(0.55), mat(M), 0.05, 2.45, 0, top); }
        const n = s.features.pattern || D >= 3 ? 3 + D * 2 : 0;
        for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.78; add(sph(0.1), s.features.glow ? glowM(fruit) : mat(fruit), Math.cos(a) * r, 1.5 + (i % 4) * 0.3, Math.sin(a) * r, top); }
        if (D >= 3) for (let i = 0; i < 6; i++) { const a = i * 1.05; add(cone(0.07, 0.25, 5), mat("lime"), Math.cos(a) * 0.4, 0.12, Math.sin(a) * 0.4); }
        if (D >= 5) for (let i = 0; i < 3; i++) add(sph(0.07), mat(["red", "yellow", "white"][i]), Math.cos(i * 2) * 0.6, 0.06, Math.sin(i * 2) * 0.6);
        if (cute) { eyes(0, 1.95, 0.78, 0.12, 0.25, top); cheeks(0, 1.8, 0.8, 0.08, 0.42, top); }
        sway(top, 0.04, 1.2);
      },
      spaceship() {
        const ship = grp(0, 0, 0);
        add(sph(0.6, 2.4, 0.7, 1), mat(M), 0, 1.0, 0, ship);
        add(sph(0.35, 1, 0.8, 1), mat(0x7fd3ff, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 }), 0.45, 1.3, 0, ship);
        for (const sz of [-1, 1]) { const w = add(prism([[-0.7, 0], [0.4, 0], [-0.9, 1.3]], 0.08), mat(S), -0.2, 0.95, sz * 0.4, ship); w.rotation.x = -sz * Math.PI / 2; if (D >= 4) add(sph(0.06), glowM(sz > 0 ? "green" : "red"), -0.75, 0.95, sz * 1.65, ship); }
        const flames = [];
        for (const sz of [-0.3, 0.3]) { add(cyl(0.16, 0.2, 0.45), mat("silver"), -1.45, 1.0, sz, ship).rotation.z = Math.PI / 2; const f = add(cone(0.15, 0.5), glowM(A), -1.85, 1.0, sz, ship); f.rotation.z = Math.PI / 2; flames.push(f); }
        anim(t => { flames.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 18 + i)) * 0.5; }); });
        add(prism([[0, 0], [0.6, 0], [0.1, 0.6]], 0.06), mat(A), -1.1, 1.3, 0, ship);
        if (D >= 3 || s.features.pattern) add(rbox(1.6, 0.06, 0.5, 0.02), mat(A), 0, 1.38, 0, ship);
        if (D >= 4) { add(cyl(0.015, 0.015, 0.4, 6), mat("silver"), 0.1, 1.55, 0, ship); add(sph(0.04), glowM("red"), 0.1, 1.76, 0, ship); }
        if (D >= 5) for (const [x, z] of [[0.6, 0.3], [0.6, -0.3], [-0.6, 0]]) add(cyl(0.03, 0.06, 0.45, 8), mat("gray"), x, 0.6, z, ship);
        if (s.features.glow) for (let i = 0; i < 5; i++) add(sph(0.05), glowM(A), -0.8 + i * 0.4, 0.7, 0.55, ship);
        bob(ship, 0.08, 1.6); sway(ship, 0.05, 1.1, "x");
      },
      rocket() {
        const r = grp(0, 0.4, 0);
        add(cyl(0.45, 0.45, 1.8), mat(M), 0, 1.45, 0, r);
        add(cone(0.45, 0.9), mat(A), 0, 2.8, 0, r);
        add(new T.TorusGeometry(0.18, 0.04, 8, 20), mat("silver"), 0, 1.75, 0.44, r);
        add(cyl(0.15, 0.15, 0.06), mat(0x7fd3ff, { roughness: 0.05 }), 0, 1.75, 0.44, r).rotation.x = Math.PI / 2;
        for (let i = 0; i < 4; i++) { const f = add(prism([[0, 0], [0.55, 0], [0, 0.8]], 0.06), mat(S), Math.cos(i * Math.PI / 2) * 0.4, 0.55, Math.sin(i * Math.PI / 2) * 0.4, r); f.rotation.y = -i * Math.PI / 2; }
        add(cyl(0.3, 0.38, 0.3), mat("gray"), 0, 0.42, 0, r);
        const fl = add(cone(0.3, 0.8), glowM("orange"), 0, 0.0, 0, r); fl.rotation.x = Math.PI;
        const fl2 = add(cone(0.18, 0.5), glowM("yellow"), 0, 0.05, 0, r); fl2.rotation.x = Math.PI;
        anim(t => { fl.scale.y = 0.8 + Math.abs(Math.sin(t * 15)) * 0.4; fl2.scale.y = 0.9 + Math.abs(Math.sin(t * 21)) * 0.4; });
        if (s.features.pattern || D >= 3) for (const y of [1.0, 2.0]) add(cyl(0.46, 0.46, 0.12), mat(A), 0, y, 0, r);
        if (D >= 4) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(sph(0.025), mat("silver"), Math.cos(a) * 0.46, 2.35, Math.sin(a) * 0.46, r); }
        if (D >= 5) for (const sx of [-1, 1]) { add(cyl(0.16, 0.16, 1.0), mat(S), sx * 0.6, 0.9, 0, r); add(cone(0.16, 0.35), mat(A), sx * 0.6, 1.57, 0, r); }
        if (cute) eyes(0, 2.15, 0.43, 0.09, 0.17, r);
        bob(r, 0.06, 2);
      },
      airplane() {
        const p = grp(0, -0.3, 0);
        add(sph(0.35, 4.5, 1, 1), mat(M), 0, 1.0, 0, p);
        add(rbox(0.9, 0.08, 3.4, 0.04), mat(S), 0.1, 0.9, 0, p);
        add(rbox(0.4, 0.06, 1.3, 0.03), mat(S), -1.35, 1.05, 0, p);
        add(prism([[0, 0], [0.5, 0], [0.05, 0.6]], 0.06), mat(A), -1.55, 1.1, 0, p);
        for (const z of [-0.85, 0.85]) add(cyl(0.13, 0.13, 0.5), mat("silver"), 0.25, 0.75, z, p).rotation.z = Math.PI / 2;
        for (let i = 0; i < 5; i++) add(sph(0.06), mat(0x1b2a44), 0.7 - i * 0.3, 1.12, 0.33, p);
        const prop = grp(1.62, 1.0, 0, p);
        add(sph(0.09, 1.4, 1, 1), mat(A), 0, 0, 0, prop);
        for (let i = 0; i < 3; i++) add(rbox(0.04, 0.8, 0.12, 0.02), mat("black"), 0.05, 0, 0, prop).rotation.x = i * Math.PI * 2 / 3;
        anim((t, dt) => { prop.rotation.x += dt * 25; });
        if (s.features.pattern || D >= 4) add(sph(0.36, 0.6, 1.02, 1.02), mat(A), 0.4, 1.0, 0, p);
        if (D >= 5) for (const z of [-1.6, 1.6]) add(sph(0.05), glowM(z > 0 ? "green" : "red"), 0.1, 0.9, z, p);
        if (cute) eyes(1.2, 1.15, 0, 0.09, 0.17, p, "x");
        sway(p, 0.06, 1.0, "x"); bob(p, 0.05, 1.5);
      },
      boat() {
        const b = grp(0, 0, 0);
        add(prism([[-1.2, 0.5], [1.4, 0.5], [1.0, 0], [-1.0, 0]], 1.0), mat(M), 0, 0.2, 0, b);
        add(rbox(2.4, 0.06, 0.9, 0.02), mat("brown"), 0.05, 0.72, 0, b);
        if (D >= 3) add(rbox(2.6, 0.08, 1.04, 0.03), mat(A), 0.1, 0.68, 0, b);
        add(rbox(0.7, 0.45, 0.6), mat(S), -0.5, 0.98, 0, b);
        add(cyl(0.04, 0.04, 2.0, 8), mat("brown"), 0.2, 1.75, 0, b);
        const sail = add(prism([[0, 0], [0, 1.5], [1.0, 0]], 0.03), mat("white"), 0.25, 0.95, 0, b);
        const flag = add(prism([[0, 0], [0.45, 0.12], [0, 0.25]], 0.02), mat(A), 0.22, 2.55, 0, b);
        anim(t => { flag.rotation.y = Math.sin(t * 4) * 0.4; sail.scale.x = 1 + Math.sin(t * 1.5) * 0.05; });
        for (let i = 0; i < Math.min(D, 4); i++) add(cyl(0.07, 0.07, 0.03), mat(0x9fd8ff), -0.75 + i * 0.3, 0.45, 0.5, b).rotation.x = Math.PI / 2;
        if (D >= 4) add(new T.TorusGeometry(0.14, 0.05, 8, 16), mat("red"), -0.5, 0.98, 0.32, b);
        if (cute) eyes(1.15, 0.5, 0, 0.09, 0.22, b, "x");
        anim(t => { b.rotation.z = Math.sin(t * 1.2) * 0.05; b.rotation.x = Math.sin(t * 0.9) * 0.04; b.position.y = Math.sin(t * 1.4) * 0.04; });
      },
      castle() {
        add(rbox(2.2, 1.2, 1.8, 0.03), mat(M), 0, 0.6, 0);
        for (let i = -3; i <= 3; i++) for (const z of [-0.9, 0.9]) add(rbox(0.2, 0.22, 0.2, 0.02), mat(M), i * 0.3, 1.3, z);
        const flags = [];
        for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) {
          add(cyl(0.35, 0.38, 1.9), mat(M), x, 0.95, z); add(cone(0.45, 0.8), mat(S), x, 2.3, z); add(cyl(0.02, 0.02, 0.4, 6), mat("brown"), x, 2.85, z);
          flags.push(add(prism([[0, 0], [0.3, 0.08], [0, 0.16]], 0.02), mat(A), x, 2.9, z));
          if (D >= 3) add(rbox(0.12, 0.22, 0.05, 0.02), s.features.glow ? glowM("yellow") : mat(0x1b2a44), x, 1.4, z + (z > 0 ? 0.36 : -0.36));
        }
        anim(t => flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.5; }));
        add(rbox(0.6, 0.75, 0.08, 0.05), mat("brown"), 0, 0.38, 0.9);
        add(new T.TorusGeometry(0.3, 0.05, 8, 20, Math.PI), mat(S), 0, 0.75, 0.93);
        for (const x of [-0.6, 0.6]) add(rbox(0.2, 0.32, 0.06, 0.02), s.features.glow ? glowM("yellow") : mat(0x1b2a44), x, 0.85, 0.91);
        if (D >= 4) { add(cyl(0.45, 0.5, 1.3), mat(M), 0, 1.65, -0.2); add(cone(0.55, 0.9), mat(S), 0, 2.75, -0.2); }
        if (D >= 5) { add(rbox(0.6, 0.03, 1.2, 0.01), mat("gray"), 0, 0.02, 1.55); for (const x of [-0.45, 0.45]) add(rbox(0.25, 0.4, 0.04, 0.01), mat(A), x, 0.75, 0.92); }
      },
      sword() {
        const sw = grp(0, 0, 0); sw.rotation.z = 0.25;
        const bladeM = s.features.glow ? mat(M === "silver" ? "cyan" : M, { emissive: COLORS[M === "silver" ? "cyan" : M], emissiveIntensity: 0.9 }) : mat(["brown", "black"].includes(M) ? "silver" : M);
        add(prism([[-0.13, 0], [0.13, 0], [0.13, 2.0], [0, 2.4], [-0.13, 2.0]], 0.06), bladeM, 0, 0.95, 0, sw);
        if (D >= 3) add(rbox(0.04, 1.8, 0.07, 0.01), mat("white", { metalness: 0.6, roughness: 0.2 }), 0, 1.9, 0, sw);
        add(rbox(0.95, 0.13, 0.17, 0.05), mat(S), 0, 0.9, 0, sw);
        for (const x of [-0.5, 0.5]) add(sph(0.09), mat(A === "brown" ? "gold" : A), x, 0.9, 0, sw);
        add(cyl(0.07, 0.07, 0.6, 10), mat("brown"), 0, 0.52, 0, sw);
        for (let i = 0; i < 4; i++) add(new T.TorusGeometry(0.075, 0.015, 6, 14), mat("black"), 0, 0.3 + i * 0.13, 0, sw).rotation.x = Math.PI / 2;
        add(sph(0.11), mat(S), 0, 0.17, 0, sw);
        const gem = add(sph(0.07), new T.MeshStandardMaterial({ color: COLORS[A === "brown" ? "red" : A], emissive: COLORS[A === "brown" ? "red" : A], emissiveIntensity: 0.9 }), 0, 0.9, 0.1, sw);
        anim(t => { gem.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(t * 2)) * 1.0; if (s.features.glow) bladeM.emissiveIntensity = 0.6 + Math.sin(t * 3) * 0.3; });
        bob(sw, 0.08, 1.5); anim((t, dt) => { sw.rotation.y += dt * 0.3; });
      },
      character() {
        const skin = mat(0xf2c9a0), body = grp(0, 0, 0), head = grp(0, 2.0, 0, body), hair = A === "yellow" ? "brown" : A;
        add(rbox(0.75, 0.85, 0.45), mat(M), 0, 1.25, 0, body);
        add(sph(0.38), skin, 0, 0, 0, head);
        add(sph(0.4, 1, 0.6, 1), mat(hair), 0, 0.2, -0.04, head);
        if (D >= 3) for (let i = -2; i <= 2; i++) add(sph(0.1), mat(hair), i * 0.12, 0.3, 0.28, head);
        eyes(0, 0.02, 0.32, 0.07, 0.13, head);
        cheeks(0, -0.1, 0.33, 0.06, 0.22, head);
        add(sph(0.05), mat(0xe07a7a), 0, -0.12, 0.37, head);
        const arms = [];
        for (const sx of [-1, 1]) {
          const arm = grp(sx * 0.5, 1.6, 0, body); arms.push([arm, sx]);
          add(rbox(0.2, 0.7, 0.2), mat(M), 0, -0.35, 0, arm); add(sph(0.1), skin, 0, -0.75, 0, arm);
          add(rbox(0.26, 0.7, 0.28), mat(S), sx * 0.18, 0.5, 0, body); add(rbox(0.3, 0.15, 0.4), mat("black"), sx * 0.18, 0.08, 0.05, body);
        }
        anim(t => { for (const [a, sx] of arms) a.rotation.z = sx * (0.08 + Math.sin(t * 2) * 0.06); head.rotation.z = Math.sin(t * 1.2) * 0.06; });
        if (D >= 3) { add(rbox(0.77, 0.12, 0.47, 0.03), mat("black"), 0, 0.88, 0, body); add(rbox(0.14, 0.1, 0.05, 0.02), mat("gold"), 0, 0.88, 0.24, body); }
        if (D >= 4) { add(cyl(0.44, 0.44, 0.05), mat(S), 0, 0.38, 0, head); add(cyl(0.28, 0.3, 0.3), mat(S), 0, 0.55, 0, head); }
        if (D >= 5) { const cape = add(prism([[-0.4, 0], [0.4, 0], [0.55, -1.1], [-0.55, -1.1]], 0.04), mat(A), 0, 1.65, -0.26, body); sway(cape, 0.08, 2, "x"); }
        if (s.features.wings) for (const sx of [-1, 1]) { const w = add(prism([[0, 0], [0.9, 0.6], [0.7, -0.3]], 0.04), mat("white", { transparent: true, opacity: 0.85 }), sx * 0.3, 1.5, -0.3, body); w.rotation.y = sx > 0 ? -0.4 : Math.PI + 0.4; }
        anchor("head", head, 0, 0.36, 0, 0.4); anchor("neck", body, 0, 1.68, 0, 0.26); anchor("back", body, 0, 1.3, -0.24); anchor("hand", arms[1][0], 0, -0.8, 0.12);
        anim(t => { body.scale.y = 1 + Math.sin(t * 2.2) * 0.012; });
      },
      animal() {
        const sp = s.species, bodyM = mat(M), belly = mat(S), big = sp === "bear" ? 1.15 : 1;
        if (sp === "penguin") {
          const pg = grp(0, 0, 0), ph = grp(0.05, 1.7, 0, pg);
          add(sph(0.6, 1, 1.25, 1), bodyM, 0, 0.85, 0, pg); add(sph(0.48, 0.7, 1.1, 0.9), belly, 0.2, 0.8, 0, pg);
          add(sph(0.42), bodyM, 0, 0, 0, ph); add(sph(0.3, 0.7, 0.8, 0.9), belly, 0.18, -0.05, 0, ph);
          add(cone(0.08, 0.28, 8), mat("orange"), 0.45, -0.05, 0, ph).rotation.z = -Math.PI / 2;
          eyes(0.33, 0.08, 0, 0.07, 0.15, ph, "x"); cheeks(0.32, -0.08, 0, 0.05, 0.24, ph, "x");
          const flips = [];
          for (const z of [-1, 1]) { const f = grp(0, 1.2, z * 0.55, pg); add(sph(0.12, 0.6, 2.4, 0.5), bodyM, 0, -0.25, 0, f); flips.push([f, z]); add(sph(0.12, 1.6, 0.4, 1), mat("orange"), 0.15, 0.05, z * 0.22, pg); }
          anim(t => { flips.forEach(([f, z]) => { f.rotation.x = z * (0.2 + Math.abs(Math.sin(t * 4)) * 0.4); }); pg.rotation.z = Math.sin(t * 3) * 0.05; });
          anchor("head", ph, 0, 0.4, 0, 0.42, "x"); anchor("neck", pg, 0.08, 1.38, 0, 0.36, "x"); anchor("back", pg, -0.55, 0.95, 0, 0.4, "x");
          return;
        }
        const a = grp(0, 0, 0), head = grp(0.75, 1.45, 0, a);
        if (sp === "unicorn") { head.position.set(0.85, 1.75, 0); }
        add(sph(0.6 * big, 1.35, 0.95, 1), bodyM, 0, 0.85, 0, a);
        add(sph(0.42 * big, 1.1, 0.8, 0.9), belly, 0.15, 0.78, 0.12, a);
        add(sph(0.48 * big), bodyM, 0, 0, 0, head);
        add(sph(0.22, 1.2, 0.85, 1), belly, 0.38, -0.08, 0, head);
        add(sph(0.075), mat(0x222222, { roughness: 0.2 }), 0.62, -0.02, 0, head);
        const ears = [];
        for (const z of [-0.28, 0.28]) {
          let e = null;
          if (sp === "bunny") e = add(sph(0.12, 1, 3.2, 0.6), bodyM, -0.05, 0.65, z, head);
          else if (sp === "bear" || sp === "dog") e = add(sph(0.15), sp === "dog" ? mat(A === "pink" ? "brown" : A) : bodyM, -0.05, 0.38, z, head);
          else if (sp === "dino") e = null;
          else if (sp !== "bird") { e = add(cone(0.16, 0.38, 8), bodyM, -0.02, 0.48, z, head); if (D >= 3) add(cone(0.09, 0.22, 8), mat("pink"), 0.03, 0.45, z, head); }
          if (e) ears.push(e);
        }
        eyes(0.4, 0.14, 0, 0.085, 0.2, head, "x");
        cheeks(0.38, -0.1, 0, 0.06, 0.3, head, "x");
        if (D >= 4 && (sp === "cat" || sp === "fox")) for (const z of [-1, 1]) for (const dy of [-0.03, 0.03]) add(rbox(0.3, 0.012, 0.012, 0.004), mat("black"), 0.55, -0.06 + dy, z * 0.2, head).rotation.y = z * 0.4;
        const legH = sp === "unicorn" ? 0.75 : 0.45;
        if (sp === "unicorn") a.children[0].position.y = 1.05;
        for (const [x, z] of [[-0.45, -0.3], [-0.45, 0.3], [0.45, -0.3], [0.45, 0.3]]) { add(cyl(0.12, 0.13, legH, 12), bodyM, x, legH / 2, z, a); if (D >= 3) add(sph(0.14, 1.2, 0.5, 1), sp === "unicorn" ? mat(A) : belly, x + 0.04, 0.03, z, a); }
        if (sp === "unicorn") {
          add(cone(0.08, 0.55, 12), mat("gold", { emissive: COLORS.gold, emissiveIntensity: s.features.glow ? 0.6 : 0.1 }), 0.15, 0.6, 0, head).rotation.z = -0.35;
          const mane = [S === "white" ? "pink" : S, A, "purple", "cyan"];
          for (let i = 0; i < 6; i++) add(sph(0.13), mat(mane[i % mane.length]), -0.2 - i * 0.13, 0.35 - i * 0.12, 0, head);
        }
        if (sp === "dino") {
          for (let i = 0; i < 6; i++) add(cone(0.1, 0.3, 4), mat(A), -0.6 + i * 0.24, 1.48 - Math.abs(i - 2.5) * 0.04, 0, a).rotation.y = Math.PI / 4;
          for (const z of [-1, 1]) add(cone(0.035, 0.1, 6), mat("white"), 0.45, -0.22, z * 0.1, head).rotation.x = Math.PI;
          for (const z of [-0.3, 0.3]) add(sph(0.08, 1, 2, 1), bodyM, 0.55, 0.95, z, a).rotation.z = 0.6;
        }
        let tail = null;
        if (sp === "dino") { tail = grp(-0.8, 0.95, 0, a); add(cone(0.3, 1.3, 16), bodyM, -0.55, 0, 0, tail).rotation.z = Math.PI / 2; }
        if (sp === "unicorn") { tail = grp(-0.85, 1.2, 0, a); for (let i = 0; i < 4; i++) add(sph(0.14 - i * 0.02), mat(["pink", "purple", "cyan", "gold"][i]), -0.1 * i, -0.15 * i, 0, tail); }
        if (sp === "fox" || sp === "cat" || sp === "dog" || sp === "dragon") { tail = grp(-0.85, 1.0, 0, a); add(sph(0.16, 1, 3.5, 1), sp === "fox" ? mat(S) : bodyM, 0, 0.35, 0, tail); if (sp === "fox" || D >= 4) add(sph(0.15), mat(sp === "fox" ? "white" : S), 0, 0.88, 0, tail); tail.rotation.z = 0.7; }
        if (sp === "bunny" || sp === "bear") add(sph(0.15), belly, -0.8, 0.95, 0, a);
        if (sp === "bird") add(cone(0.1, 0.3, 8), mat("orange"), 0.55, -0.05, 0, head).rotation.z = -Math.PI / 2;
        if (sp === "dragon") { for (let i = 0; i < 5; i++) add(cone(0.08, 0.25, 6), mat(A), -0.5 + i * 0.25, 1.45 - Math.abs(i - 2) * 0.03, 0, a); for (const z of [-0.18, 0.18]) add(cone(0.06, 0.3, 6), mat(A), -0.15, 0.5, z, head).rotation.z = 0.4; }
        const wings = [];
        if (s.features.wings || sp === "dragon" || sp === "bird") for (const sz of [-1, 1]) { const w = grp(0.1, 1.25, sz * 0.45, a); add(prism([[0, 0], [-0.9, 0.9], [-1.1, 0.1]], 0.04), mat(sp === "dragon" ? A : M), 0, 0, 0, w); w.rotation.x = sz * -0.6; wings.push([w, sz]); }
        if (s.features.pattern) for (let i = 0; i < 6; i++) add(sph(0.1, 1, 0.5, 1), mat(A === S ? "white" : A), -0.4 + (i % 3) * 0.35, 1.25 + Math.floor(i / 3) * 0.12, (i % 2 ? 0.3 : -0.3), a);
        if (s.features.glow) add(new T.TorusGeometry(0.2, 0.04, 8, 20), glowM(A), 0.35, 1.15, 0, a).rotation.y = Math.PI / 2;
        anchor("head", head, -0.05, 0.46 * big, 0, 0.45 * big, "x"); anchor("neck", a, 0.52, 1.2, 0, 0.36, "x"); anchor("back", a, -0.1, 1.42, 0, 0.45, "up");
        anim(t => {
          a.scale.y = 1 + Math.sin(t * 2.5) * 0.015;
          head.rotation.z = Math.sin(t * 1.3) * 0.08;
          if (tail) tail.rotation.x = Math.sin(t * 6) * 0.45;
          ears.forEach((e, i) => { e.rotation.x = Math.sin(t * 3 + i * 2) * 0.1; });
          wings.forEach(([w, sz]) => { w.rotation.x = sz * (-0.6 + Math.sin(t * 5) * 0.45); });
        });
      },
      flower() {
        add(cyl(0.45, 0.35, 0.6), mat(["green", "brown"].includes(S) ? "orange" : S), 0, 0.3, 0);
        if (D >= 3) add(new T.TorusGeometry(0.44, 0.05, 8, 24), mat(A === "yellow" ? "white" : A), 0, 0.6, 0).rotation.x = Math.PI / 2;
        add(cyl(0.42, 0.42, 0.06), mat("brown", { roughness: 1 }), 0, 0.58, 0);
        const top = grp(0, 0.6, 0);
        add(cyl(0.04, 0.05, 1.5, 8), mat("green"), 0, 0.75, 0, top);
        for (const sx of [-1, 1]) { const l = add(sph(0.12, 2.2, 0.4, 1), mat("green"), sx * 0.22, 0.5 + (sx > 0 ? 0.2 : 0), 0, top); l.rotation.z = sx * 0.5; }
        const head = grp(0, 1.55, 0, top), n = 5 + D;
        for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2; const p = add(sph(0.16, 1.9, 0.55, 1), mat(M), Math.cos(an) * 0.32, 0, Math.sin(an) * 0.32, head); p.rotation.y = -an; p.rotation.z = 0.25; }
        if (D >= 4) for (let i = 0; i < n; i++) { const an = (i + 0.5) / n * Math.PI * 2; const p = add(sph(0.11, 1.7, 0.5, 1), mat(S === "green" ? "white" : S), Math.cos(an) * 0.25, 0.04, Math.sin(an) * 0.25, head); p.rotation.y = -an; p.rotation.z = 0.35; }
        add(sph(0.18), s.features.glow ? glowM(A) : mat(A), 0, 0.03, 0, head);
        head.rotation.x = 0.35;
        if (cute) eyes(0, 0.05, 0.15, 0.045, 0.07, head);
        if (D >= 5) { const bug = grp(0.25, 1.0, 0.05, top); add(sph(0.08, 1, 0.6, 1), mat("red"), 0, 0, 0, bug); add(sph(0.04), mat("black"), 0.07, 0, 0, bug); }
        sway(top, 0.06, 1.3); anim(t => { head.scale.setScalar(1 + Math.sin(t * 2) * 0.03); });
      },
      mushroom() {
        const m = grp(0, 0, 0);
        add(cyl(0.3, 0.38, 0.9), mat(S), 0, 0.45, 0, m);
        const cap = new T.SphereGeometry(0.85, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.75, 1);
        add(cap, s.features.glow ? mat(M, { emissive: COLORS[M], emissiveIntensity: 0.35 }) : mat(M), 0, 0.85, 0, m);
        add(cyl(0.85, 0.85, 0.05), mat(S), 0, 0.85, 0, m);
        const n = s.features.pattern || D >= 2 ? 4 + D * 2 : 0;
        for (let i = 0; i < n; i++) { const an = i * 2.39, r = 0.3 + (i % 3) * 0.17; const yy = Math.sqrt(Math.max(0, 0.72 - r * r)) * 0.75 + 0.85; add(sph(0.09, 1, 0.4, 1), mat(A === M ? "white" : A), Math.cos(an) * r, yy, Math.sin(an) * r, m); }
        eyes(0, 0.55, 0.3, 0.07, 0.12, m); cheeks(0, 0.42, 0.33, 0.06, 0.2, m);
        if (D >= 3) for (const [x, z, k] of [[0.7, 0.3, 0.35], [-0.6, 0.45, 0.28]]) { add(cyl(0.24 * k, 0.3 * k, k), mat(S), x, 0.5 * k, z); add(new T.SphereGeometry(0.6 * k, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(M), x, k, z); }
        if (D >= 4) for (let i = 0; i < 7; i++) { const an = i * 0.9; add(cone(0.05, 0.22, 5), mat("lime"), Math.cos(an) * 0.55, 0.1, Math.sin(an) * 0.55); }
        anim(t => { const k = Math.sin(t * 2.6); m.scale.set(1 - k * 0.02, 1 + k * 0.03, 1 - k * 0.02); });
      },
      snowman() {
        const sm = grp(0, 0, 0), head = grp(0, 2.25, 0, sm), snow = mat("white", { roughness: 0.9 });
        add(sph(0.75), snow, 0, 0.7, 0, sm); add(sph(0.55), snow, 0, 1.6, 0, sm); add(sph(0.4), snow, 0, 0, 0, head);
        add(cone(0.07, 0.4, 10), mat("orange"), 0, -0.03, 0.55, head).rotation.x = Math.PI / 2;
        eyes(0, 0.12, 0.34, 0.06, 0.14, head); cheeks(0, -0.05, 0.36, 0.05, 0.22, head);
        for (let i = 0; i < 3; i++) add(sph(0.06), mat("black"), 0, 1.35 + i * 0.22, 0.52 - Math.abs(i - 1) * 0.03, sm);
        const arms = [];
        for (const sx of [-1, 1]) { const ar = grp(sx * 0.5, 1.7, 0, sm); add(cyl(0.03, 0.04, 0.8, 6), mat("brown"), sx * 0.35, 0.15, 0, ar).rotation.z = -sx * 1.1; arms.push([ar, sx]); }
        add(new T.TorusGeometry(0.38, 0.1, 10, 24), mat(M), 0, 1.98, 0, sm).rotation.x = Math.PI / 2;
        add(rbox(0.16, 0.5, 0.06, 0.03), mat(M), 0.18, 1.75, 0.38, sm);
        if (!s.accessories.length) s.accessories = ["top_hat"];
        anim(t => { arms.forEach(([ar, sx]) => { ar.rotation.z = Math.sin(t * 2 + sx) * 0.2; }); head.rotation.z = Math.sin(t * 1.3) * 0.08; });
        anchor("head", head, 0, 0.38, 0, 0.4); anchor("neck", sm, 0, 1.98, 0, 0.4); anchor("back", sm, 0, 1.6, -0.5); anchor("hand", arms[1][0], 0.65, 0.5, 0);
      },
      ghost() {
        const gh = grp(0, 0.3, 0), gm = mat(M, { transparent: true, opacity: 0.92, emissive: s.features.glow ? COLORS[M] : 0x000000, emissiveIntensity: 0.4 });
        add(sph(0.7), gm, 0, 1.4, 0, gh); add(new T.CylinderGeometry(0.7, 0.8, 1.0, seg, 1, true), gm, 0, 0.9, 0, gh);
        for (let i = 0; i < 7; i++) { const an = i / 7 * Math.PI * 2; add(cone(0.18, 0.35, 8), gm, Math.cos(an) * 0.68, 0.25, Math.sin(an) * 0.68, gh).rotation.x = Math.PI; }
        eyes(0, 1.5, 0.6, 0.13, 0.22, gh); cheeks(0, 1.3, 0.66, 0.08, 0.36, gh);
        add(sph(0.1, 1, 1.3, 0.5), mat("black"), 0, 1.25, 0.66, gh);
        const arms = []; for (const sx of [-1, 1]) arms.push([add(sph(0.18, 1.6, 0.8, 0.8), gm, sx * 0.75, 1.1, 0.1, gh), sx]);
        bob(gh, 0.15, 1.6); anim(t => { gh.rotation.z = Math.sin(t * 1.2) * 0.06; arms.forEach(([a2, sx]) => { a2.position.y = 1.1 + Math.sin(t * 3 + sx) * 0.08; }); });
        anchor("head", gh, 0, 2.08, 0, 0.6); anchor("neck", gh, 0, 1.0, 0, 0.62); anchor("back", gh, 0, 1.2, -0.65); anchor("hand", gh, 0.85, 1.05, 0.15);
      },
      slime() {
        const sl = grp(0, 0, 0), jelly = mat(M, { transparent: true, opacity: 0.85, roughness: 0.08, metalness: 0.1, emissive: s.features.glow ? COLORS[M] : 0x000000, emissiveIntensity: 0.35 });
        add(sph(0.9, 1.25, 0.85, 1.15), jelly, 0, 0.76, 0, sl);
        add(sph(0.22, 1.4, 0.6, 1), mat("white", { transparent: true, opacity: 0.5 }), -0.35, 1.3, 0.35, sl);
        eyes(0, 0.95, 0.85, 0.15, 0.3, sl); cheeks(0, 0.72, 0.92, 0.1, 0.5, sl);
        add(new T.TorusGeometry(0.12, 0.03, 8, 16, Math.PI), mat("black"), 0, 0.72, 0.95, sl).rotation.z = Math.PI;
        if (D >= 3) for (let i = 0; i < 4; i++) add(sph(0.12 - i * 0.015), jelly, Math.cos(i * 1.7) * 1.15, 0.12, Math.sin(i * 1.7) * 1.0);
        if (s.features.pattern) for (let i = 0; i < 5; i++) add(sph(0.08), mat(A), Math.cos(i * 1.3) * 0.5, 0.5 + (i % 2) * 0.4, 0.75);
        anim(t => { const k = Math.sin(t * 3); sl.scale.set(1 + k * 0.05, 1 - k * 0.07, 1 + k * 0.05); });
        anchor("head", sl, 0, 1.5, 0, 0.6); anchor("neck", sl, 0, 0.6, 0, 1.0); anchor("back", sl, 0, 0.9, -0.9); anchor("hand", sl, 1.05, 0.7, 0.3);
      },
      helicopter() {
        const h = grp(0, 0.2, 0);
        add(sph(0.65, 1.5, 1, 1), mat(M), 0, 1.0, 0, h);
        add(sph(0.45, 1.1, 0.85, 0.95), mat(0x7fd3ff, { roughness: 0.05, transparent: true, opacity: 0.85 }), 0.5, 1.1, 0, h);
        add(cyl(0.12, 0.22, 1.6), mat(M), -1.5, 1.1, 0, h).rotation.z = Math.PI / 2;
        add(prism([[0, 0], [0.45, 0], [0.05, 0.55]], 0.06), mat(S), -2.25, 1.15, 0, h);
        const tail = grp(-2.25, 1.3, 0.08, h); for (let i = 0; i < 2; i++) add(rbox(0.05, 0.6, 0.08, 0.02), mat("black"), 0, 0, 0, tail).rotation.z = i * Math.PI / 2;
        add(cyl(0.05, 0.05, 0.35, 8), mat("gray"), 0, 1.75, 0, h);
        const rotor = grp(0, 1.95, 0, h); add(cyl(0.1, 0.1, 0.1), mat(A), 0, 0, 0, rotor);
        for (let i = 0; i < 2; i++) add(rbox(2.6, 0.04, 0.16, 0.02), mat("black"), 0, 0, 0, rotor).rotation.y = i * Math.PI / 2;
        for (const z of [-0.45, 0.45]) { add(cyl(0.04, 0.04, 1.6, 8), mat("gray"), 0, 0.2, z, h).rotation.z = Math.PI / 2; for (const x of [-0.4, 0.4]) add(cyl(0.03, 0.03, 0.4, 6), mat("gray"), x, 0.38, z, h); }
        if (D >= 3 || s.features.pattern) add(rbox(1.2, 0.12, 1.32, 0.05), mat(A), -0.2, 0.85, 0, h);
        if (cute) eyes(0.95, 1.15, 0, 0.09, 0.2, h, "x");
        anim((t, dt) => { rotor.rotation.y += dt * 20; tail.rotation.z += dt * 25; });
        bob(h, 0.07, 1.8); sway(h, 0.04, 1.2, "x");
      },
      train() {
        const tr = grp(0, 0, 0);
        add(rbox(2.2, 0.22, 1.0, 0.05), mat("black"), 0, 0.5, 0, tr);
        add(cyl(0.45, 0.45, 1.5), mat(M), 0.3, 1.05, 0, tr).rotation.z = Math.PI / 2;
        add(cyl(0.47, 0.47, 0.1), mat(A), 1.05, 1.05, 0, tr).rotation.z = Math.PI / 2;
        add(rbox(0.8, 1.1, 1.0), mat(S), -0.75, 1.15, 0, tr); add(rbox(1.0, 0.1, 1.15, 0.04), mat(M), -0.75, 1.75, 0, tr);
        for (const z of [-0.51, 0.51]) add(rbox(0.4, 0.35, 0.04, 0.03), mat(0x9fd8ff), -0.75, 1.3, z, tr);
        add(cyl(0.12, 0.17, 0.5), mat("black"), 0.7, 1.7, 0, tr);
        add(prism([[0, 0], [0.4, 0], [0, 0.4]], 0.9), mat(A), 1.1, 0.3, 0, tr);
        add(sph(0.12), glowM(0xfff3b0), 1.12, 1.1, 0, tr);
        const wheels = [];
        for (const x of [-0.75, 0, 0.7]) for (const z of [-0.52, 0.52]) { const w = grp(x, 0.32, z, tr); w.rotation.x = Math.PI / 2; add(cyl(0.3, 0.3, 0.1), mat(A), 0, 0, 0, w); add(cyl(0.12, 0.12, 0.12), mat("black"), 0, 0, 0, w); wheels.push(w); }
        const puffs = []; for (let i = 0; i < 3; i++) puffs.push(add(sph(0.15), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), 0.7, 2.0, 0, tr));
        if (D >= 4) { add(rbox(1.4, 0.7, 0.95), mat(S === "black" ? "red" : S), -2.0, 0.95, 0, tr); for (const x of [-2.4, -1.6]) for (const z of [-0.5, 0.5]) { const w = grp(x, 0.32, z, tr); w.rotation.x = Math.PI / 2; add(cyl(0.25, 0.25, 0.1), mat(A), 0, 0, 0, w); wheels.push(w); } }
        if (cute) eyes(1.08, 1.12, 0, 0.1, 0.22, tr, "x");
        anim((t, dt) => { wheels.forEach(w => { w.rotation.y -= dt * 3; }); puffs.forEach((p, i) => { const k = (t * 0.5 + i / 3) % 1; p.position.set(0.7 - k * 0.8, 2.0 + k * 1.0, 0); p.scale.setScalar(0.6 + k * 1.6); p.material.opacity = 0.7 * (1 - k); }); });
      },
      tank() {
        const tk = grp(0, 0, 0);
        for (const z of [-0.65, 0.65]) { add(rbox(2.3, 0.5, 0.42, 0.2), mat("black", { roughness: 0.9 }), 0, 0.3, z, tk); for (let i = 0; i < 5; i++) add(cyl(0.15, 0.15, 0.44), mat("gray"), -0.85 + i * 0.42, 0.28, z, tk).rotation.x = Math.PI / 2; }
        add(rbox(2.0, 0.45, 1.0), mat(M), 0, 0.72, 0, tk);
        const tur = grp(-0.1, 0.95, 0, tk);
        add(new T.SphereGeometry(0.55, seg, Math.max(4, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2), mat(M), 0, 0, 0, tur);
        add(cyl(0.08, 0.1, 1.4), mat(S === "gray" ? "black" : S), 0.85, 0.2, 0, tur).rotation.z = Math.PI / 2 - 0.08;
        add(cyl(0.12, 0.12, 0.1), mat("gray"), 0, 0.55, 0, tur);
        if (D >= 3 || s.features.pattern) for (let i = 0; i < 4; i++) add(sph(0.16, 1.5, 0.3, 1), mat(A), -0.7 + i * 0.45, 0.96, (i % 2 ? 0.25 : -0.25), tk);
        if (D >= 4) add(rbox(0.5, 0.12, 0.3, 0.03), glowM(0xfff3b0), 1.0, 0.8, 0, tk);
        if (cute) eyes(0.4, 0.2, 0, 0.09, 0.2, tur, "x");
        anim(t => { tur.rotation.y = Math.sin(t * 0.6) * 0.5; });
      },
      crystal() {
        const cr = grp(0, 0, 0);
        add(new T.DodecahedronGeometry(0.75), mat("gray", { flatShading: true, roughness: 0.9 }), 0, 0.3, 0, cr).scale.set(1.3, 0.5, 1.2);
        const cm = new T.MeshStandardMaterial({ color: COLORS[M], flatShading: true, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.9, emissive: COLORS[M], emissiveIntensity: s.features.glow ? 0.5 : 0.18 });
        const sm2 = mat(S, { flatShading: true, roughness: 0.1, transparent: true, opacity: 0.9, emissive: COLORS[S], emissiveIntensity: 0.2 });
        add(new T.CylinderGeometry(0, 0.32, 0.6, 6), cm, 0, 2.15, 0, cr); add(cyl(0.32, 0.32, 1.4, 6), cm, 0, 1.15, 0, cr);
        const n = 2 + D;
        for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2, k = 0.55 + (i % 3) * 0.15, c = grp(Math.cos(an) * 0.45, 0.55, Math.sin(an) * 0.45, cr); add(cyl(0.16 * k, 0.16 * k, 1.1 * k, 6), i % 2 ? sm2 : cm, 0, 0.55 * k, 0, c); add(new T.CylinderGeometry(0, 0.16 * k, 0.35 * k, 6), i % 2 ? sm2 : cm, 0, 1.28 * k, 0, c); c.rotation.z = Math.cos(an) * -0.45; c.rotation.x = Math.sin(an) * 0.45; }
        if (cute) eyes(0, 1.3, 0.3, 0.09, 0.14, cr);
        const sp2 = []; for (let i = 0; i < 4; i++) sp2.push(add(sph(0.05), glowM("white"), 0, 0, 0, cr));
        anim(t => { cm.emissiveIntensity = (s.features.glow ? 0.5 : 0.18) + Math.sin(t * 2) * 0.12; sp2.forEach((p, i) => { const an = t * 1.2 + i * 1.6; p.position.set(Math.cos(an) * 1.0, 1.2 + Math.sin(t * 2 + i) * 0.6, Math.sin(an) * 1.0); p.scale.setScalar(0.5 + Math.abs(Math.sin(t * 4 + i))); }); });
      },
      cake() {
        const ck = grp(0, 0, 0);
        add(cyl(1.25, 1.25, 0.06), mat("white", { metalness: 0.3, roughness: 0.3 }), 0, 0.03, 0, ck);
        add(cyl(1.0, 1.0, 0.7), mat(M), 0, 0.41, 0, ck); add(cyl(1.02, 1.02, 0.1), mat(S), 0, 0.8, 0, ck);
        add(cyl(0.7, 0.7, 0.6), mat(M), 0, 1.15, 0, ck); add(cyl(0.72, 0.72, 0.1), mat(S), 0, 1.48, 0, ck);
        for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2; add(sph(0.1, 1, 1.6, 1), mat(S), Math.cos(an) * 1.0, 0.68, Math.sin(an) * 1.0, ck); }
        for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; add(sph(0.08, 1, 1.5, 1), mat(S), Math.cos(an) * 0.7, 1.38, Math.sin(an) * 0.7, ck); }
        const flames = [], nC = Math.min(5, 1 + Math.floor(D / 1.5));
        for (let i = 0; i < nC; i++) { const an = i / nC * Math.PI * 2, r = nC > 1 ? 0.35 : 0; add(cyl(0.04, 0.04, 0.4, 8), mat(["red", "blue", "yellow", "lime", "purple"][i]), Math.cos(an) * r, 1.73, Math.sin(an) * r, ck); flames.push(add(sph(0.06, 1, 1.8, 1), glowM("orange"), Math.cos(an) * r, 2.0, Math.sin(an) * r, ck)); }
        if (D >= 3) for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2 + 0.2; add(sph(0.09), mat(A === M ? "red" : A), Math.cos(an) * 0.55, 1.58, Math.sin(an) * 0.55, ck); }
        if (D >= 4 || s.features.pattern) for (let i = 0; i < 24; i++) { const an = i * 2.39, h2 = 0.2 + (i % 5) * 0.12; add(rbox(0.05, 0.02, 0.02, 0.005), mat(["yellow", "cyan", "pink", "lime"][i % 4]), Math.cos(an) * 1.01, h2, Math.sin(an) * 1.01, ck).rotation.y = -an; }
        if (cute) { eyes(0, 0.5, 1.0, 0.1, 0.25, ck); cheeks(0, 0.35, 1.02, 0.07, 0.42, ck); }
        anim(t => flames.forEach((f, i) => { f.scale.y = 1.6 + Math.sin(t * 15 + i * 2) * 0.4; }));
      },
      fish() {
        const shark = s.species === "shark", f = grp(0, 1.1, 0), bodyM = mat(shark ? (M === "orange" ? "gray" : M) : M);
        add(sph(0.55, shark ? 2.6 : 1.8, shark ? 0.85 : 1.25, shark ? 0.9 : 0.75), bodyM, 0, 0, 0, f);
        add(sph(0.45, shark ? 2.2 : 1.5, 0.6, 0.6), mat(S), 0.05, -0.2, 0, f);
        if (shark) { add(cone(0.3, 0.6, 10), bodyM, 1.55, 0.05, 0, f).rotation.z = -Math.PI / 2; for (let i = 0; i < 5; i++) add(cone(0.035, 0.1, 4), mat("white"), 1.1 + i * 0.07, -0.2, 0.18 - i * 0.02, f).rotation.x = Math.PI; }
        const tail = grp(shark ? -1.35 : -0.95, 0, 0, f);
        add(prism([[0, 0], [-0.7, 0.55], [-0.55, 0], [-0.7, -0.55]], 0.06), mat(A), 0, 0, 0, tail).rotation.x = 0;
        add(prism(shark ? [[0, 0], [-0.25, 0.75], [0.35, 0]] : [[-0.4, 0], [0.1, 0.45], [0.4, 0]], 0.05), mat(A), shark ? -0.1 : 0, shark ? 0.42 : 0.55, 0, f);
        const fins = []; for (const z of [-1, 1]) { const fn = grp(0.25, -0.15, z * 0.33, f); add(prism([[0, 0], [-0.45, -0.1], [-0.3, -0.3]], 0.04), mat(A), 0, 0, 0, fn).rotation.x = z * 0.5; fins.push(fn); }
        eyes(shark ? 1.0 : 0.62, 0.12, 0, shark ? 0.07 : 0.1, shark ? 0.36 : 0.32, f, "x");
        if (s.features.pattern || D >= 3) for (let i = 0; i < 3; i++) add(sph(0.56 - i * 0.06, 0.12, 1.2, 0.78), mat(A === S ? "white" : A, { transparent: true, opacity: 0.9 }), 0.35 - i * 0.38, 0, 0, f);
        if (D >= 4 && !shark) for (let i = 0; i < 3; i++) { const b = add(sph(0.07), mat(0xbfe9ff, { transparent: true, opacity: 0.6 }), 0.9, 0.5, 0); anim(t => { const k = (t * 0.6 + i / 3) % 1; b.position.set(0.9 + k * 0.2, 1.5 + k * 1.4, Math.sin(k * 8) * 0.1); b.scale.setScalar(0.6 + k); b.material.opacity = 0.6 * (1 - k); }); }
        anim(t => { tail.rotation.y = Math.sin(t * 6) * 0.45; f.rotation.y = Math.sin(t * 1.2) * 0.15; f.position.y = 1.1 + Math.sin(t * 1.6) * 0.1; fins.forEach((fn, i) => { fn.rotation.y = Math.sin(t * 5 + i) * 0.3; }); });
        if (!s.scene) { add(cyl(0.05, 0.08, 0.6, 8), mat("gray"), 0, 0.3, 0); add(cyl(0.5, 0.55, 0.12, 24), mat("gray"), 0, 0.06, 0); }
      },
      pizza() {
        const pz = grp(0, 0.15, 0);
        add(new T.TorusGeometry(1.2, 0.16, 12, 40), mat("orange", { roughness: 0.8 }), 0, 0, 0, pz).rotation.x = Math.PI / 2;
        add(cyl(1.22, 1.22, 0.12, 40), mat(0xe8b36a, { roughness: 0.9 }), 0, -0.03, 0, pz);
        add(cyl(1.08, 1.08, 0.04, 40), mat("red"), 0, 0.05, 0, pz);
        add(cyl(1.02, 1.02, 0.04, 40), mat(0xffe08a, { roughness: 0.6 }), 0, 0.08, 0, pz);
        const nTop = 6 + D * 2;
        for (let i = 0; i < nTop; i++) { const an = i * 2.4, r = 0.25 + (i % 4) * 0.2; add(cyl(0.13, 0.13, 0.04, 16), mat(M === "yellow" || M === "orange" ? "red" : M), Math.cos(an) * r, 0.12, Math.sin(an) * r, pz); }
        if (D >= 3) for (let i = 0; i < nTop / 2; i++) { const an = i * 1.7 + 0.5, r = 0.35 + (i % 3) * 0.22; add(new T.TorusGeometry(0.05, 0.025, 6, 12), mat("black"), Math.cos(an) * r, 0.13, Math.sin(an) * r, pz).rotation.x = Math.PI / 2; }
        if (D >= 4) for (let i = 0; i < 5; i++) { const an = i * 1.25 + 0.3; add(sph(0.09, 1.6, 0.2, 1), mat("green"), Math.cos(an) * 0.6, 0.13, Math.sin(an) * 0.6, pz).rotation.y = an; }
        if (cute) { eyes(0, 0.25, 0.4, 0.12, 0.25, pz); cheeks(0, 0.16, 0.5, 0.08, 0.45, pz); }
        const puffs = []; for (let i = 0; i < 3; i++) puffs.push(add(sph(0.1), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), 0, 0.3, 0));
        anim((t, dt) => { pz.rotation.y += dt * 0.25; puffs.forEach((p, i) => { const k = (t * 0.35 + i / 3) % 1; p.position.set(Math.cos(i * 2) * 0.4, 0.3 + k * 1.3, Math.sin(i * 2) * 0.4); p.scale.setScalar(0.5 + k * 1.5); p.material.opacity = 0.5 * (1 - k); }); });
      },
      guitar() {
        const gt = grp(0, 0, 0); gt.rotation.z = 0.12;
        const electric = sharp;
        if (electric) { add(rbox(1.1, 1.3, 0.18, 0.25), mat(M), 0, 0.85, 0, gt); add(rbox(0.5, 0.6, 0.2, 0.15), mat(M), 0.35, 1.5, 0, gt); add(rbox(0.5, 0.22, 0.04, 0.05), mat("black"), 0, 0.8, 0.1, gt); }
        else { add(sph(0.62, 1, 1, 0.28), mat(M), 0, 0.75, 0, gt); add(sph(0.48, 1, 1, 0.3), mat(M), 0, 1.45, 0, gt); add(cyl(0.2, 0.2, 0.05, 24), mat("black"), 0, 1.25, 0.12, gt).rotation.x = Math.PI / 2; }
        add(rbox(0.45, 0.08, 0.06, 0.02), mat("black"), 0, 0.55, 0.14, gt);
        add(rbox(0.16, 1.7, 0.1, 0.03), mat("brown"), 0, 2.55, 0.04, gt);
        add(rbox(0.3, 0.42, 0.1, 0.05), mat(S === "white" ? "black" : S), 0, 3.55, 0.04, gt);
        for (let i = 0; i < 6; i++) add(cyl(0.025, 0.025, 0.12, 8), mat("silver"), (i < 3 ? -1 : 1) * 0.18, 3.4 + (i % 3) * 0.13, 0.04, gt).rotation.z = Math.PI / 2;
        for (let i = 0; i < 6; i++) add(cyl(0.006, 0.006, 3.0, 4), mat("silver"), -0.06 + i * 0.024, 2.05, 0.12, gt);
        for (let i = 0; i < 6; i++) add(rbox(0.17, 0.012, 0.012, 0.004), mat("silver"), 0, 1.85 + i * 0.25, 0.1, gt);
        if (s.features.glow) add(new T.TorusGeometry(0.66, 0.03, 8, 40), glowM(A), 0, 0.85, 0.1, gt);
        if (cute) eyes(0, 1.05, 0.2, 0.08, 0.18, gt);
        sway(gt, 0.04, 1.4);
      },
      chair() {
        const ch = grp(0, 0, 0);
        add(rbox(1.2, 0.18, 1.1, 0.06), mat(M), 0, 0.9, 0, ch);
        add(rbox(1.2, 1.2, 0.16, 0.06), mat(M), 0, 1.6, -0.48, ch);
        for (const [x, z] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45]]) add(cyl(0.06, 0.05, 0.85, 10), mat(S === "white" ? "brown" : S), x, 0.42, z, ch);
        add(rbox(1.05, 0.14, 0.95, 0.07), mat(A), 0, 1.04, 0.02, ch);
        if (D >= 3) add(rbox(1.0, 0.9, 0.1, 0.06), mat(A), 0, 1.6, -0.38, ch);
        if (D >= 4) for (const x of [-0.62, 0.62]) { add(rbox(0.12, 0.08, 1.0, 0.04), mat(M), x, 1.35, 0, ch); add(cyl(0.04, 0.04, 0.4, 8), mat(S === "white" ? "brown" : S), x, 1.15, 0.4, ch); }
        if (cute) eyes(0, 1.75, -0.38, 0.1, 0.22, ch);
      },
      falcon() {
        const fb = grp(0, 0, 0), head = grp(0, 2.0, 0.05, fb), beakLow = grp(0, -0.1, 0.42, head);
        add(sph(0.62, 1, 1.15, 0.95), mat(M), 0, 1.15, 0, fb);
        add(sph(0.45, 0.9, 1.0, 0.6), mat(S), 0, 1.05, 0.25, fb);
        add(sph(0.47), mat(M), 0, 0, 0, head);
        add(sph(0.3, 1, 0.8, 0.6), mat(S), 0, -0.12, 0.22, head);
        add(cone(0.12, 0.3, 12), mat(A), 0, 0.02, 0.5, head).rotation.x = Math.PI / 2 + 0.4;
        add(cone(0.08, 0.18, 12), mat(A), 0, 0, 0, beakLow).rotation.x = Math.PI / 2 - 0.2;
        eyes(0, 0.12, 0.36, 0.13, 0.18, head); cheeks(0, -0.08, 0.38, 0.07, 0.3, head);
        for (const sx of [-1, 1]) add(cone(0.06, 0.25, 6), mat(M), sx * 0.2, 0.42, -0.05, head).rotation.z = -sx * 0.5;
        const wings = []; for (const sx of [-1, 1]) { const w = grp(sx * 0.55, 1.45, -0.05, fb); const wm = add(sph(0.3, 0.35, 1.6, 1), mat(S === "white" ? "navy" : S), sx * 0.12, -0.3, 0, w); wm.rotation.z = sx * 0.25; wings.push([w, sx]); }
        const tail = grp(0, 0.65, -0.45, fb); for (let i = -2; i <= 2; i++) add(sph(0.1, 0.8, 0.25, 3), mat(i % 2 ? M : "navy"), i * 0.09, -0.05, -0.25, tail).rotation.y = i * 0.25;
        for (const sx of [-1, 1]) { add(cyl(0.04, 0.04, 0.4, 8), mat(A), sx * 0.22, 0.32, 0.05, fb); add(sph(0.12, 1.2, 0.4, 1.4), mat(A), sx * 0.22, 0.12, 0.12, fb); }
        let talk = 0;
        g.userData.talk = v => { talk = v; };
        anim(t => { wings.forEach(([w, sx]) => { w.rotation.z = sx * (0.1 + Math.abs(Math.sin(t * 3)) * 0.35); }); head.rotation.z = Math.sin(t * 1.1) * 0.12; head.rotation.y = Math.sin(t * 0.7) * 0.25; beakLow.rotation.x = talk ? Math.abs(Math.sin(t * 14)) * 0.5 : 0; fb.position.y = Math.sin(t * 2) * 0.03; });
        anchor("head", head, 0, 0.47, 0, 0.47); anchor("neck", fb, 0, 1.6, 0.05, 0.4); anchor("back", fb, 0, 1.3, -0.55);
      },
      parts() { buildParts(s, add, mat, glowM, rbox, sph, cyl, cone); },
      planet() {
        const p = grp(0, 1.4, 0);
        const ball = add(sph(1.0), mat(M, { roughness: 0.6 }), 0, 0, 0, p);
        if (s.features.pattern || D >= 3) for (const [y, sc] of [[0.25, 1.0], [-0.35, 0.95]]) { const b = add(new T.TorusGeometry(Math.sqrt(1 - y * y) * 1.0, 0.06, 8, 48), mat(S), 0, y, 0, p); b.rotation.x = Math.PI / 2; b.scale.setScalar(sc); }
        if (D >= 4) for (let i = 0; i < 6; i++) { const an = i * 1.7, b2 = i * 0.9; const c = add(sph(0.12, 1, 1, 0.3), mat(S === "white" ? "gray" : S, { roughness: 0.9 }), Math.cos(an) * Math.cos(b2) * 0.97, Math.sin(b2) * 0.6, Math.sin(an) * Math.cos(b2) * 0.97, ball); c.lookAt(0, 0, 0); }
        const ring = add(new T.TorusGeometry(1.6, 0.12, 6, 64), mat(A, { metalness: 0.4 }), 0, 1.4, 0); ring.rotation.x = Math.PI / 2.3; ring.scale.z = 0.25;
        const moons = [];
        for (let i = 0; i < Math.min(3, D - 1); i++) moons.push([add(sph(0.14 + i * 0.03), mat(["gray", "white", "orange"][i]), 0, 1.4, 0), i]);
        if (s.features.glow) add(sph(1.12), mat(M, { transparent: true, opacity: 0.18, emissive: COLORS[M], emissiveIntensity: 0.8 }), 0, 0, 0, p);
        if (cute) { eyes(0, 0.15, 0.92, 0.12, 0.3, p); cheeks(0, -0.05, 0.93, 0.09, 0.5, p); }
        anim((t, dt) => { ball.rotation.y += dt * 0.3; moons.forEach(([mo, i]) => { const an = t * (0.6 - i * 0.15) + i * 2.1; mo.position.set(Math.cos(an) * (2.1 + i * 0.3), 1.4 + Math.sin(an * 0.7) * 0.4, Math.sin(an) * (2.1 + i * 0.3)); }); });
      }
    };
    if (B[s.kind]) B[s.kind]();
    else EXT[s.kind].build({ T, s, g, M, S, A, D, cute, sharp, retro, COLORS, add, grp, mat, glowM, rbox, sph, cyl, cone, prism, eyes, cheeks, bob, sway, anim, anchor });
    if (s.finish) addFinish(s, AN, g, add, grp, mat, glowM, sph, cyl, cone, anim);
    if (s.accessories.length) addAccessories(s, AN, g, add, grp, mat, glowM, rbox, sph, cyl, cone, prism, anim);
    if (blinkers.length) { const next = 1 + Math.random() * 2; anim(t => { const k = t % 4.2, shut = Math.abs(k - next) < 0.08; for (const e of blinkers) e.scale.y = shut ? 0.12 : 1; }); }
    if (s.features.outline && !retro) addOutlines(g, s.style === "cool" || s.style === "futuristic" ? 0x05070f : 0x1a1530);
    const box = new THREE.Box3().setFromObject(g);
    g.userData.spec = s; g.userData.anims = anims; g.userData.front = FRONT[s.kind]; g.userData.height = box.max.y - Math.min(0, box.min.y);
    return g;
  }

  /* accessories that fit on any model */
  function addAccessories(s, AN, g, add, grp, mat, glowM, rbox, sph, cyl, cone, prism, anim) {
    const T = THREE;
    let head = AN.head;
    if (!head) { const b = new T.Box3().setFromObject(g), sz = b.getSize(new T.Vector3()); head = { obj: g, at: [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2], r: Math.max(0.25, Math.min(sz.x, sz.z) * 0.3), face: FRONT[s.kind] === "x" ? "x" : "z" }; }
    const place = an => { const o = grp(an.at[0], an.at[1], an.at[2], an.obj); if (an.face === "x") o.rotation.y = Math.PI / 2; return o; };
    const acc2 = s.accent === s.main ? "red" : s.accent;
    for (const acc of s.accessories) {
      const r = head.r;
      if (acc === "crown") { const o = place(head); add(new T.CylinderGeometry(r * 0.62, r * 0.55, r * 0.35, 18, 1, true), mat("gold", { side: T.DoubleSide }), 0, r * 0.1, 0, o); for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2; add(cone(r * 0.12, r * 0.32, 8), mat("gold"), Math.cos(an) * r * 0.58, r * 0.4, Math.sin(an) * r * 0.58, o); add(sph(r * 0.07), glowM(["red", "blue", "lime", "purple", "cyan"][i]), Math.cos(an) * r * 0.6, r * 0.12, Math.sin(an) * r * 0.6, o); } }
      else if (acc === "top_hat") { const o = place(head); add(cyl(r * 0.95, r * 0.95, r * 0.06), mat("black"), 0, 0, 0, o); add(cyl(r * 0.6, r * 0.62, r * 1.0), mat("black"), 0, r * 0.52, 0, o); add(cyl(r * 0.63, r * 0.63, r * 0.16), mat(s.accent === "black" ? "red" : s.accent), 0, r * 0.16, 0, o); }
      else if (acc === "cap") { const o = place(head); add(new T.SphereGeometry(r * 0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(acc2), 0, -r * 0.45, 0, o); add(rbox(r * 1.2, r * 0.07, r * 0.8, r * 0.03), mat(acc2), 0, -r * 0.42, r * 0.95, o); add(sph(r * 0.1), mat("white"), 0, r * 0.5, 0, o); }
      else if (acc === "helmet") { const o = place(head); add(new T.SphereGeometry(r * 1.12, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat("silver"), 0, -r * 0.8, 0, o); add(rbox(r * 1.3, r * 0.35, r * 0.1, r * 0.05), mat(0x2a3a6a, { roughness: 0.05, metalness: 0.6 }), 0, -r * 0.85, r * 1.0, o); add(rbox(r * 0.12, r * 0.4, r * 1.6, r * 0.05), mat(acc2), 0, r * 0.3, -r * 0.1, o); }
      else if (acc === "sunglasses" || acc === "glasses") {
        const o = place(head), y = -r * 0.8, z = r * 1.14;
        for (const sx of [-1, 1]) { if (acc === "sunglasses") add(rbox(r * 0.42, r * 0.27, r * 0.06, r * 0.08), mat("black", { roughness: 0.1, metalness: 0.5 }), sx * r * 0.27, y, z, o); else add(new T.TorusGeometry(r * 0.17, r * 0.035, 8, 20), mat("black"), sx * r * 0.27, y, z, o); }
        add(rbox(r * 0.2, r * 0.05, r * 0.05, r * 0.01), mat("black"), 0, y + r * 0.04, z, o);
      }
      else if (acc === "headphones") { const o = place(head); add(new T.TorusGeometry(r * 1.02, r * 0.07, 8, 26, Math.PI), mat("black"), 0, -r * 0.75, 0, o); for (const sx of [-1, 1]) add(cyl(r * 0.28, r * 0.28, r * 0.2, 16), mat(acc2), sx * r * 1.02, -r * 0.8, 0, o).rotation.z = Math.PI / 2; }
      else if (acc === "horns") { const o = place(head); for (const sx of [-1, 1]) add(cone(r * 0.13, r * 0.55, 10), mat(s.accent === s.main ? "white" : s.accent), sx * r * 0.45, r * 0.05, 0, o).rotation.z = -sx * 0.45; }
      else if (acc === "halo") { const o = place(head); const hl = add(new T.TorusGeometry(r * 0.55, r * 0.07, 10, 30), new T.MeshStandardMaterial({ color: COLORS.gold, emissive: COLORS.gold, emissiveIntensity: 0.9 }), 0, r * 0.45, 0, o); hl.rotation.x = Math.PI / 2; anim(t => { hl.position.y = r * 0.45 + Math.sin(t * 2) * r * 0.08; }); }
      else if (acc === "mustache") { const o = place(head); for (const sx of [-1, 1]) add(sph(r * 0.15, 1.6, 0.6, 0.7), mat("brown"), sx * r * 0.17, -r * 1.15, r * 1.08, o).rotation.z = sx * 0.3; }
      else if (acc === "bow_tie" || acc === "scarf") {
        const nk = AN.neck || { obj: head.obj, at: [head.at[0], head.at[1] - head.r * 2, head.at[2]], r: head.r, face: head.face };
        const o = place(nk), r2 = nk.r;
        if (acc === "bow_tie") { for (const sx of [-1, 1]) add(cone(r2 * 0.25, r2 * 0.4, 4), mat(acc2), sx * r2 * 0.2, 0, r2 * 0.95, o).rotation.z = sx * Math.PI / 2; add(sph(r2 * 0.1), mat(acc2), 0, 0, r2 * 0.98, o); }
        else { add(new T.TorusGeometry(r2 * 0.92, r2 * 0.22, 10, 24), mat(acc2), 0, 0, 0, o).rotation.x = Math.PI / 2; const tail = add(rbox(r2 * 0.4, r2 * 1.1, r2 * 0.12, r2 * 0.05), mat(acc2), r2 * 0.35, -r2 * 0.5, r2 * 0.85, o); anim(t => { tail.rotation.z = Math.sin(t * 3) * 0.15; }); }
      }
      else if (acc === "backpack" || acc === "jetpack") {
        const bk = AN.back; if (!bk) continue;
        const o = grp(bk.at[0], bk.at[1], bk.at[2], bk.obj); if (bk.face === "x") o.rotation.y = Math.PI / 2; if (bk.face === "up") o.rotation.x = -Math.PI / 2;
        if (acc === "backpack") { add(rbox(0.55, 0.6, 0.3, 0.1), mat(s.accent === s.main ? "orange" : s.accent), 0, 0, -0.15, o); add(rbox(0.4, 0.2, 0.08, 0.04), mat(s.second), 0, -0.1, -0.32, o); }
        else { const fl = []; for (const sx of [-1, 1]) { add(cyl(0.13, 0.13, 0.6, 16), mat("silver"), sx * 0.17, 0, -0.18, o); add(cone(0.13, 0.2, 16), mat("red"), sx * 0.17, 0.4, -0.18, o); const f = add(cone(0.1, 0.35, 10), glowM("orange"), sx * 0.17, -0.48, -0.18, o); f.rotation.x = Math.PI; fl.push(f); } anim(t => fl.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 16 + i)) * 0.6; })); }
      }
      else if (acc === "shield" || acc === "held_sword") {
        const hd = AN.hand; if (!hd) continue;
        const o = grp(hd.at[0], hd.at[1], hd.at[2], hd.obj);
        if (acc === "shield") { add(cyl(0.38, 0.38, 0.08, 24), mat(s.accent === s.main ? "silver" : s.accent), 0, 0.1, 0.12, o).rotation.x = Math.PI / 2; add(sph(0.1), mat("gold"), 0, 0.1, 0.18, o); add(new T.TorusGeometry(0.36, 0.035, 8, 24), mat("gold"), 0, 0.1, 0.16, o); }
        else { const sw = grp(0, 0, 0.05, o); sw.rotation.x = -Math.PI / 2 + 0.3; add(prism([[-0.06, 0], [0.06, 0], [0.06, 0.9], [0, 1.05], [-0.06, 0.9]], 0.03), mat("silver"), 0, 0.15, 0, sw); add(rbox(0.36, 0.06, 0.08, 0.02), mat("gold"), 0, 0.14, 0, sw); add(cyl(0.035, 0.035, 0.25, 8), mat("brown"), 0, 0, 0, sw); }
      }
    }
  }

  /* free build: the brain composes a model from simple parts; Kestrel fixes the result */
  const PART_SHAPES = ["box", "ball", "cylinder", "cone", "ring", "capsule"];
  function fixParts(parts) {
    const notes = [], num = (v, a, b, d) => { v = Number(v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    const ps = (Array.isArray(parts) ? parts : []).filter(p => p && typeof p === "object").slice(0, 30).map(p => ({
      shape: PART_SHAPES.includes(p.shape) ? p.shape : "box", color: COLORS[p.color] != null ? p.color : "gray", glow: !!p.glow,
      x: num(p.x, -6, 6, 0), y: num(p.y, -6, 6, 0.5), z: num(p.z, -6, 6, 0), w: num(p.w, 0.03, 6, 0.5), h: num(p.h, 0.03, 6, 0.5), d: num(p.d, 0.03, 6, 0.5),
      rx: num(p.rx, -360, 360, 0), ry: num(p.ry, -360, 360, 0), rz: num(p.rz, -360, 360, 0)
    }));
    if ((parts || []).length > 30) notes.push("used the first 30 parts");
    if (!ps.length) return { parts: [{ shape: "ball", color: "blue", glow: false, x: 0, y: 0.8, z: 0, w: 1.6, h: 1.6, d: 1.6, rx: 0, ry: 0, rz: 0 }], notes: ["there were no parts, so Kestrel made a ball"] };
    const box = p => { const rr = Math.max(p.w, p.h, p.d) / 2, k = (p.rx || p.ry || p.rz) ? rr : 0; const hw = k || p.w / 2, hh = k || p.h / 2, hd = k || p.d / 2; return { x1: p.x - hw, x2: p.x + hw, y1: p.y - hh, y2: p.y + hh, z1: p.z - hd, z2: p.z + hd }; };
    const touch = (a, b, m) => a.x1 - m < b.x2 && a.x2 + m > b.x1 && a.y1 - m < b.y2 && a.y2 + m > b.y1 && a.z1 - m < b.z2 && a.z2 + m > b.z1;
    let pulled = 0;
    if (ps.length > 1) {
      const biggest = ps.reduce((m, p) => p.w * p.h * p.d > m.w * m.h * m.d ? p : m, ps[0]);
      for (const p of ps) {
        if (p === biggest) continue;
        let n = 0;
        while (n < 40 && !ps.some(q => q !== p && touch(box(p), box(q), 0.02))) {
          const t = ps.filter(q => q !== p).reduce((m, q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) ? q : m);
          p.x += (t.x - p.x) * 0.15; p.y += (t.y - p.y) * 0.15; p.z += (t.z - p.z) * 0.15; n++;
        }
        if (n) pulled++;
      }
    }
    if (pulled) notes.push("joined " + pulled + " floating part" + (pulled > 1 ? "s" : ""));
    const all = ps.map(box), minY = Math.min(...all.map(b => b.y1)), cx = (Math.min(...all.map(b => b.x1)) + Math.max(...all.map(b => b.x2))) / 2, cz = (Math.min(...all.map(b => b.z1)) + Math.max(...all.map(b => b.z2))) / 2;
    if (Math.abs(minY) > 0.05) notes.push("put it on the ground");
    for (const p of ps) { p.y -= minY; p.x -= cx; p.z -= cz; }
    const span = Math.max(...ps.map(box).map(b => Math.max(b.x2 - b.x1, b.y2, b.z2 - b.z1)));
    if (span < 1.8 || span > 4.8) { const k = 3 / span; for (const p of ps) { p.x *= k; p.y *= k; p.z *= k; p.w *= k; p.h *= k; p.d *= k; } notes.push("resized it to fit"); }
    const colors = new Set(ps.map(p => p.color));
    if (colors.size === 1 && ps.length > 3) { const c = [...colors][0]; ps.forEach((p, i) => { if (i % 3 === 2) p.color = PAIR[c][0]; }); notes.push("everything was one color, added a second color"); }
    return { parts: ps, notes };
  }
  function buildParts(s, add, mat, glowM, rbox, sph, cyl, cone) {
    const T = THREE, ps = fixParts(s.parts || []).parts, deg = Math.PI / 180;
    for (const p of ps) {
      const m = p.glow ? glowM(p.color) : mat(p.color);
      let geo;
      if (p.shape === "box") geo = rbox(p.w, p.h, p.d, Math.max(0.005, Math.min(p.w, p.h, p.d) * 0.12));
      else if (p.shape === "ball") geo = sph(0.5, p.w, p.h, p.d);
      else if (p.shape === "cylinder") { geo = cyl(0.5, 0.5, 1); geo.scale(p.w, p.h, p.d); }
      else if (p.shape === "cone") { geo = cone(0.5, 1); geo.scale(p.w, p.h, p.d); }
      else if (p.shape === "ring") { geo = new T.TorusGeometry(0.42, 0.08, 12, 36); geo.scale(p.w, p.h, p.d); }
      else { geo = new T.CapsuleGeometry(0.3, 0.4, 6, 16); geo.scale(p.w / 0.6, p.h, p.d / 0.6); }
      const o = add(geo, m, p.x, p.y, p.z); o.rotation.set(p.rx * deg, p.ry * deg, p.rz * deg);
    }
  }

  // cartoon outlines: a slightly bigger, inside-out dark copy of each part
  function addOutlines(root, color) {
    const T = THREE, om = new T.MeshBasicMaterial({ color, side: T.BackSide });
    const meshes = []; root.traverse(o => { if (o.isMesh && !o.userData.isOutline && !(o.material && o.material.transparent)) meshes.push(o); });
    for (const m of meshes) {
      const geo = m.geometry; if (!geo.attributes.normal) continue;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const r = geo.boundingSphere ? geo.boundingSphere.radius : 0.5;
      if (r < 0.05) continue;
      const w = Math.min(0.03, Math.max(0.012, r * 0.04));
      const og = geo.clone(), p = og.attributes.position, n = og.attributes.normal;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
      const o = new T.Mesh(og, om); o.userData.isOutline = true; o.castShadow = false;
      m.add(o);
    }
  }

  window.KestrelModels = { words: KIND_WORDS, KINDS, SPECIES, STYLES, ACCESSORIES, PART_SHAPES, COLORS: NAMES, FRONT, FINISHES, register, normalize, guess, critic, describe, variants, build, hits, fixParts };
})();
