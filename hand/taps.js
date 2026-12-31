import { map } from "./plane.js";
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// A normal desktop keyboard: every row fills the full width.
const WIDE = {
  Backspace: 2,
  Tab: 1.5,
  "\\": 1.5,
  Caps: 1.75,
  Enter: 2.25,
  Lang: 2.5,
  Space: 10,
  Clear: 2.5,
};
export function layout(rows) {
  const keys = [];
  rows.forEach((row, i) => {
    const widths = row.map((k, j) =>
      k === "Shift" ? (j ? 2.75 : 2.25) : WIDE[k] || 1,
    );
    const step = 1160 / Math.max(14, widths.reduce((a, b) => a + b, 0));
    let x = 20;
    row.forEach((key, j) => {
      const w = widths[j] * step;
      keys.push({ key, x: x + 3, y: 20 + 92 * i, w: w - 6, h: 82 });
      x += w;
    });
  });
  return keys;
}
export function lookup(keys, inverse, p) {
  const [x, y] = map(inverse, p);
  return keys.find(
    (k) =>
      x * 1200 >= k.x - 2 &&
      x * 1200 <= k.x + k.w + 2 &&
      y * 500 >= k.y - 3 &&
      y * 500 <= k.y + k.h + 3,
  )?.key;
}
export function fingers() {
  let slots = [];
  return (hands, time, threshold) => {
    const pairs = [],
      next = [],
      used = new Set();
    slots.forEach((slot, i) =>
      hands.forEach((h, j) => {
        if (slot && time - slot.time < 200)
          pairs.push({ i, j, d: dist(h[0], slot.wrist) });
      }),
    );
    for (const { i, j, d } of pairs.sort((a, b) => a.d - b.d)) {
      if (d < 0.23 && !next[i] && !used.has(j)) {
        next[i] = { ...slots[i], hand: hands[j] };
        used.add(j);
      }
    }
    hands.forEach((h, j) => {
      if (!used.has(j)) next[next[0] ? 1 : 0] = { hand: h, states: [], time };
    });
    slots = next;
    const results = [];
    slots.forEach(({ hand: h, states, time: prev }, slot) => {
      slots[slot].wrist = h[0];
      slots[slot].time = time;
      const size = Math.max(0.04, dist(h[0], h[9]), dist(h[5], h[17]));
      const dt = Math.max(1, time - prev);
      for (let i = 0; i < 5; i++) {
        const index = i * 4 + 4,
          p = h[index],
          base = h[index - 3];
        const depth = (p.z - base.z) / size,
          bend = dist(base, p) / size;
        const s = (states[i] ??= {
          point: { x: p.x, y: p.y },
          depth,
          bend,
          travel: 0,
          since: time,
          down: false,
        });
        const k = 1 - Math.exp(-dt / (dist(p, s.point) > 0.02 ? 18 : 48));
        s.point.x += k * (p.x - s.point.x);
        s.point.y += k * (p.y - s.point.y);
        // MediaPipe z is relative to wrist. Increasing z moves away from the rear camera.
        const z = depth - s.depth,
          flex = s.bend - bend;
        const travel = z * 0.78 + flex * 0.55;
        const speed = (travel - s.travel) / dt;
        let hit = false;
        if (s.down) {
          if (travel < threshold * 0.36 && time - s.since > 95) {
            s.down = false;
            s.since = time;
          }
        } else if (
          time - s.since >= 85 &&
          z > threshold * 0.38 &&
          travel > threshold &&
          speed > 0.0003
        ) {
          hit = true;
          s.down = true;
          s.since = time;
        } else if (
          travel < threshold * 0.5 ||
          (time - s.since > 800 && speed < 0.0001)
        ) {
          const mix = 1 - Math.exp(-dt / 360);
          s.depth += mix * (depth - s.depth);
          s.bend += mix * (bend - s.bend);
        }
        s.travel = travel;
        results.push({
          id: slot * 5 + i,
          point: s.point,
          down: s.down,
          travel,
          hit,
        });
      }
    });
    results.wrists = slots.map((s) => (s ? [s.wrist.x, s.wrist.y] : null));
    return results;
  };
}
const words =
  "hello help hey how here have what where when why would world work want can could camera keyboard kestrel thanks thank please code create make write tell about search today tomorrow добро добрый привет как дела меня тебе спасибо пожалуйста найти напиши сделай объясни почему сегодня завтра".split(
    " ",
  );
export function suggestions(value, correct) {
  const word = value.match(/[а-яёa-z]+$/i)?.[0]?.toLowerCase();
  if (!word || words.includes(word)) return [];
  const similar = (w) =>
    w.length === word.length &&
    [...w].filter((c, i) => c !== word[i]).length === 1;
  return words
    .filter(
      (w) => w.startsWith(word) || (correct && word.length >= 4 && similar(w)),
    )
    .slice(0, 3);
}
