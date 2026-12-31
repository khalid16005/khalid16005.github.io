// Kestrel V42: keeps the board still, and decides which finger movements are real key presses.
// Pure functions of the measurements, so they are tested without a camera (tests/v42-ar.mjs).

// One-euro filter for the four corners: strong smoothing while the phone is still, almost none while it moves.
export function steady({ min = 0.3, beta = 17, rest = 0.0011 } = {}) {
  let last = null, speed = null, at = 0;
  const alpha = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    reset() { last = speed = null; },
    push(quad, now) {
      if (!last || now - at > 900) { last = quad.map((p) => [...p]); speed = 0; at = now; return last; }
      const dt = Math.max(0.008, (now - at) / 1000);
      at = now;
      // All four corners belong to one rigid table, so they share one speed.
      const move = quad.map((p, i) => [p[0] - last[i][0], p[1] - last[i][1]]),
        mx = move.reduce((s, m) => s + m[0], 0) / 4, my = move.reduce((s, m) => s + m[1], 0) / 4,
        far = Math.max(...move.map((m) => Math.hypot(m[0], m[1])));
      const v = Math.max(Math.hypot(mx, my), far * 0.45) / dt;
      speed += alpha(1.6, dt) * (v - speed);
      if (far < rest) return last; // sensor noise: the board does not move at all
      const k = far > 0.03 ? 1 : alpha(min + beta * speed, dt);
      last = last.map((p, i) => [p[0] + k * move[i][0], p[1] + k * move[i][1]]);
      return last;
    },
  };
}

// Learns how deep this person's taps are. A press that is erased at once was probably an accident.
export function tuner(saved = null) {
  let peaks = Array.isArray(saved) ? saved.filter((x) => x > 0.05 && x < 0.6).slice(-24) : [], strict = 0, lastHit = -1e9;
  return {
    peak(value) { if (value > 0.05 && value < 0.6) { peaks.push(value); if (peaks.length > 24) peaks.shift(); } },
    hit(now) { lastHit = now; strict = Math.max(0, strict - 0.01); },
    erase(now) { if (now - lastHit < 1400) strict = Math.min(0.12, strict + 0.03); },
    threshold(base) {
      let t = base;
      if (peaks.length >= 8) { const s = [...peaks].sort((a, b) => a - b), usual = s[s.length >> 1]; t = base * 0.5 + usual * 0.58 * 0.5; }
      return Math.max(base * 0.72, Math.min(base * 1.3, t)) * (1 + strict);
    },
    save: () => peaks.slice(),
  };
}

// struck: [{hand, finger, key, travel}], all: every finger [{hand, finger, travel}], wrists: [[x, y] | null, ...]
export function guard() {
  const wrist = [null, null], last = [null, null];
  return (struck, all, wrists, now) => {
    const out = [];
    for (const side of [0, 1]) {
      const w = wrists[side], old = wrist[side];
      let speed = 0;
      if (w && old && now > old.t) speed = Math.hypot(w[0] - old.x, w[1] - old.y) / ((now - old.t) / 1000);
      wrist[side] = w ? { x: w[0], y: w[1], t: now } : null;
      const best = struck.filter((s) => s.hand === side).sort((a, b) => b.travel - a.travel)[0];
      if (!best) continue;
      if (speed > 1.5) continue; // the hand is flying over the keys
      // Resting the whole hand: nearly every finger goes down by the same amount.
      const together = all.filter((f) => f.hand === side && f.finger !== best.finger && f.travel > best.travel * 0.82).length;
      if (together >= 3) continue;
      // A neighbour is dragged along a moment after the real press.
      const prev = last[side];
      if (prev && now - prev.t < 85 && Math.abs(prev.finger - best.finger) === 1 && best.travel < prev.travel * 1.6) continue;
      last[side] = { t: now, finger: best.finger, travel: best.travel };
      out.push(best);
    }
    return out;
  };
}
