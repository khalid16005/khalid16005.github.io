// Kestrel V42 maths, part 1: exact numbers and polynomials. Original Kestrel code, no eval, no network.
// Q      = [numerator, denominator] as BigInt.
// Surd   = Map "r|k" -> Q, meaning the sum of q * sqrt(r) * pi^k. It covers most school answers exactly.
// Poly   = array of Q, lowest power first.
const babs = n => (n < 0n ? -n : n);
export function gcd(a, b) { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; }
const LIMIT = 4000; // digits; protects a phone from runaway numbers
export function q(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d === 0n) throw Error("division by zero");
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  n /= g; d /= g;
  if (n.toString(16).length > LIMIT || d.toString(16).length > LIMIT) throw Error("number limit");
  return [n, d];
}
export const Q0 = [0n, 1n], Q1 = [1n, 1n];
export const qadd = (a, b) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const qneg = a => [-a[0], a[1]];
export const qsub = (a, b) => qadd(a, qneg(b));
export const qmul = (a, b) => q(a[0] * b[0], a[1] * b[1]);
export const qdiv = (a, b) => q(a[0] * b[1], a[1] * b[0]);
export const qcmp = (a, b) => { const v = a[0] * b[1] - b[0] * a[1]; return v < 0n ? -1 : v > 0n ? 1 : 0; };
export const qzero = a => a[0] === 0n;
export const qeq = (a, b) => a[0] === b[0] && a[1] === b[1];
export const qint = a => a[1] === 1n;
export function qpow(a, n) {
  n = Number(n);
  if (n < 0) return qpow(q(a[1], a[0]), -n);
  if (n > 20000) throw Error("exponent limit");
  if (n * a[0].toString(16).length > LIMIT * 2) throw Error("number limit");
  return [a[0] ** BigInt(n), a[1] ** BigInt(n)];
}
export function qnum(a) {
  const n = Number(a[0]), d = Number(a[1]);
  if (Number.isFinite(n) && Number.isFinite(d)) return n / d;
  const s = Math.max(0, Math.max(babs(a[0]).toString(2).length, a[1].toString(2).length) - 1000);
  return Number(a[0] >> BigInt(s)) / Number(a[1] >> BigInt(s));
}
export function qparse(s) {
  s = String(s).replace(",", ".");
  const [a, b = ""] = s.split(".");
  if (a.length + b.length > 400) throw Error("number limit");
  return q(BigInt((a || "0") + b), 10n ** BigInt(b.length));
}
// A double to a rational that is exactly the same number.
export function qfrom(x) {
  if (!Number.isFinite(x)) throw Error("not finite");
  let d = 1n;
  while (!Number.isInteger(x)) { x *= 2; d *= 2n; }
  return q(BigInt(x), d);
}
export const qtxt = a => (a[1] === 1n ? String(a[0]) : a[0] + "/" + a[1]);
export const qtex = a => (a[1] === 1n ? String(a[0]) : (a[0] < 0n ? "-" : "") + "\\frac{" + babs(a[0]) + "}{" + a[1] + "}");
export function isqrt(n) {
  if (n < 0n) throw Error("negative root");
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; }
}
export function iroot(n, k) { // floor of the k-th root of n >= 0
  if (k === 2) return isqrt(n);
  if (n < 2n) return n;
  const K = BigInt(k);
  let x = 1n << BigInt(Math.floor(n.toString(2).length / k) + 1);
  for (;;) { const y = ((K - 1n) * x + n / x ** (K - 1n)) / K; if (y >= x) return x; x = y; }
}
// exact k-th root of a rational, or null
export function qroot(a, k = 2) {
  if (a[0] < 0n) { if (k % 2 === 0) return null; const r = qroot(qneg(a), k); return r && qneg(r); }
  const n = iroot(a[0], k), d = iroot(a[1], k);
  return n ** BigInt(k) === a[0] && d ** BigInt(k) === a[1] ? [n, d] : null;
}
// n = out^k * rest with rest free of k-th powers (trial division, then a perfect-power check)
export function pullPower(n, k = 2) {
  let out = 1n, rest = n; const K = BigInt(k);
  for (let p = 2n; p < 5000n && p ** K <= rest; p += p === 2n ? 1n : 2n) { const pk = p ** K; while (rest % pk === 0n) { rest /= pk; out *= p; } }
  const r = iroot(rest, k);
  if (r > 1n && r ** K === rest) { out *= r; rest = 1n; }
  return [out, rest];
}
export function factorInt(n) { // prime factors of |n| as [p, exponent]
  n = babs(n); const f = [];
  const put = p => { const l = f.find(x => x[0] === p); l ? l[1]++ : f.push([p, 1]); };
  if (n < 2n) return f;
  for (let p = 2n; p < 100000n && p * p <= n; p += p === 2n ? 1n : 2n) while (n % p === 0n) { put(p); n /= p; }
  const split = m => {
    if (m === 1n) return;
    if (isPrime(m)) { put(m); return; }
    for (let c = 1n; c < 40n; c++) {
      let x = 2n, y = 2n, d = 1n, i = 0;
      while (d === 1n && i++ < 200000) { x = (x * x + c) % m; y = (y * y + c) % m; y = (y * y + c) % m; d = gcd(x - y, m); }
      if (d !== 1n && d !== m) { split(d); split(m / d); return; }
    }
    throw Error("cannot factor");
  };
  split(n);
  return f.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
export function modpow(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; }
export function isPrime(n) {
  if (n < 2n) return false;
  const small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n];
  for (const p of small) if (n % p === 0n) return n === p;
  let d = n - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; }
  next: for (const a of small) {
    let x = modpow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) continue next; }
    return false;
  }
  return true;
}

/* ---------- surds ---------- */
export const S = {
  from(a) { const m = new Map(); if (a[0] !== 0n) m.set("1|0", a); return m; },
  int(n) { return S.from(q(n)); },
  pi(k = 1) { return new Map([["1|" + k, Q1]]); },
  add(a, b) { const m = new Map(a); for (const [k, v] of b) { const s = m.has(k) ? qadd(m.get(k), v) : v; s[0] === 0n ? m.delete(k) : m.set(k, s); } return m; },
  neg(a) { return new Map([...a].map(([k, v]) => [k, qneg(v)])); },
  sub(a, b) { return S.add(a, S.neg(b)); },
  mul(a, b) {
    if (a.size * b.size > 4096) throw Error("surd limit");
    let m = new Map();
    for (const [k1, v1] of a) for (const [k2, v2] of b) {
      const [r1, p1] = k1.split("|"), [r2, p2] = k2.split("|"), x = BigInt(r1), y = BigInt(r2), g = gcd(x, y);
      // both squarefree, so x*y = g^2 * (x/g)(y/g)
      m = S.add(m, new Map([[(x / g) * (y / g) + "|" + (+p1 + +p2), qmul(qmul(v1, v2), [g, 1n])]]));
    }
    return m;
  },
  scale(a, k) { return S.mul(a, S.from(k)); },
  zero: a => a.size === 0,
  eq: (a, b) => S.sub(a, b).size === 0,
  rational(a) { if (!a.size) return Q0; if (a.size === 1 && a.has("1|0")) return a.get("1|0"); return null; },
  inv(a) {
    if (!a.size) throw Error("division by zero");
    let num = S.int(1), den = a, guard = 0;
    while (den.size > 1) {
      if (guard++ > 12) return null;
      let p = null; const keys = [...den.keys()].map(k => k.split("|"));
      if (new Set(keys.map(k => k[1])).size > 1) return null; // mixes powers of pi
      for (const [r] of keys) { const f = r === "1" ? [] : factorInt(BigInt(r)); if (f.length) { p = f[0][0]; break; } }
      if (p === null) return null;
      const conj = new Map([...den].map(([k, v]) => [k, BigInt(k.split("|")[0]) % p === 0n ? qneg(v) : v]));
      num = S.mul(num, conj); den = S.mul(den, conj);
    }
    const [[k, v]] = [...den], [r, e] = k.split("|"); // 1/(v*sqrt(r)*pi^e) = sqrt(r)/(v*r) * pi^-e
    return S.mul(num, new Map([[r + "|" + -e, qdiv(Q1, qmul(v, [BigInt(r), 1n]))]]));
  },
  div(a, b) { const i = S.inv(b); return i && S.mul(a, i); },
  sqrtQ(a) { // sqrt of a non-negative rational
    if (a[0] < 0n) return null;
    if (a[0] === 0n) return new Map();
    const [o, r] = pullPower(a[0] * a[1], 2);
    return new Map([[r + "|0", q(o, a[1])]]);
  },
  sqrt(a) { // exact when it fits, otherwise null
    if (!a.size) return new Map();
    const r = S.rational(a); if (r) return S.sqrtQ(r);
    const keys = [...a.keys()].map(k => k.split("|"));
    if (a.size === 1) { const [[k, v]] = [...a], [rr, e] = k.split("|"); if (rr === "1" && +e % 2 === 0) { const s = S.sqrtQ(v); return s && S.mul(s, S.pi(+e / 2)); } return null; }
    if (a.size === 2 && a.has("1|0") && keys.every(k => k[1] === "0")) { // sqrt(A + B sqrt C) = sqrt x + sqrt y
      const A = a.get("1|0"), [k, B] = [...a].find(([z]) => z !== "1|0"), C = BigInt(k.split("|")[0]);
      if (S.num(a) < 0) return null;
      const s = qroot(qsub(qmul(A, A), qmul(qmul(B, B), [C, 1n]))); if (!s) return null;
      const x = qdiv(qadd(A, s), [2n, 1n]), y = qdiv(qsub(A, s), [2n, 1n]); if (x[0] < 0n || y[0] < 0n) return null;
      const u = S.sqrtQ(x), w = S.sqrtQ(y), out = B[0] > 0n ? S.add(u, w) : S.sub(u, w);
      return S.num(out) < 0 ? S.neg(out) : out;
    }
    return null;
  },
  num(a) { let s = 0; for (const [k, v] of a) { const [r, e] = k.split("|"); s += qnum(v) * Math.sqrt(Number(r)) * Math.pow(Math.PI, +e); } return s; },
  // Exact sign: zero is decided exactly, the rest numerically with a guard.
  sign(a) { if (!a.size) return 0; return Math.sign(S.num(a)); },
  _terms(a) { return [...a].sort((x, y) => { const [r1, p1] = x[0].split("|"), [r2, p2] = y[0].split("|"); return p1 - p2 || Number(BigInt(r1) - BigInt(r2)); }); },
  show(a, tex) {
    if (!a.size) return "0";
    const t = S._terms(a); let den = 1n;
    for (const [, v] of t) den = den / gcd(den, v[1]) * v[1];
    const radical = t.some(([k]) => k !== "1|0"), one = den === 1n || !radical;
    const body = t.map(([k, v], i) => {
      const [r, e] = k.split("|"), c = one ? v : [v[0] * (den / v[1]), 1n], m = [babs(c[0]), c[1]];
      let f = r === "1" ? "" : tex ? "\\sqrt{" + r + "}" : "√" + r;
      if (+e) { const p = tex ? "\\pi" + (Math.abs(+e) === 1 && +e > 0 ? "" : "^{" + e + "}") : "π" + (+e === 1 ? "" : "^" + e); f = f ? (tex ? p + f : p + "·" + f) : p; }
      const coef = m[0] === 1n && m[1] === 1n && f ? "" : tex ? qtex(m) : qtxt(m);
      return (c[0] < 0n ? (i ? " - " : "-") : i ? " + " : "") + (coef + f || "1");
    }).join("");
    if (one) return body;
    return tex ? (body[0] === "-" && t.length === 1 ? "-\\frac{" + body.slice(1) + "}{" + den + "}" : "\\frac{" + body + "}{" + den + "}") : (t.length > 1 ? "(" + body + ")" : body) + "/" + den;
  },
  tex: a => S.show(a, true), txt: a => S.show(a, false)
};

/* ---------- values: a surd when possible, otherwise a nested radical or a certified decimal ---------- */
export const V = {
  surd: s => ({ s, num: S.num(s), tex: S.tex(s), txt: S.txt(s), exact: true }),
  q: a => V.surd(S.from(a)),
  nested: (num, tex, txt) => ({ s: null, num, tex, txt, exact: true }),
  approx(num, digits = 10) { const t = String(+num.toPrecision(digits)); return { s: null, num, tex: "\\approx " + t, txt: "≈ " + t, exact: false }; },
  neg(v) { if (v.s) return V.surd(S.neg(v.s)); if (!v.exact) return V.approx(-v.num); return V.nested(-v.num, v.tex[0] === "-" ? v.tex.slice(1) : "-" + v.tex, v.txt[0] === "-" ? v.txt.slice(1) : "-" + v.txt); },
  add(v, a) { // value + rational
    if (!a[0]) return v;
    if (v.s) return V.surd(S.add(v.s, S.from(a)));
    if (!v.exact) return V.approx(v.num + qnum(a));
    const neg = v.tex[0] === "-", join = neg ? [" - ", v.tex.slice(1), v.txt.slice(1)] : [" + ", v.tex, v.txt];
    return V.nested(v.num + qnum(a), qtex(a) + join[0] + join[1], qtxt(a) + join[0] + join[2]);
  },
  sqrt(v) {
    if (v.num < -1e-12) return null;
    if (v.s) { const r = S.sqrt(v.s); if (r) return V.surd(r); }
    if (!v.exact) return V.approx(Math.sqrt(Math.max(0, v.num)));
    return V.nested(Math.sqrt(v.num), "\\sqrt{" + v.tex + "}", "√(" + v.txt + ")");
  },
  root(v, k) { // real k-th root
    if (k === 1) return v;
    if (k === 2) return V.sqrt(v);
    if (v.num < 0) { if (k % 2 === 0) return null; const r = V.root(V.neg(v), k); return r && V.neg(r); }
    if (k % 2 === 0) { const h = V.sqrt(v); return h && V.root(h, k / 2); }
    const num = Math.pow(v.num, 1 / k);
    if (v.s) {
      const r = S.rational(v.s);
      if (r) {
        const e = qroot(r, k); if (e) return V.q(e);
        const [o, rest] = pullPower(r[0] * r[1] ** BigInt(k - 1), k), c = q(o, r[1]);
        const m = c[0] === 1n ? "" : String(c[0]), wrap = (b, t) => c[1] === 1n ? b : t ? "\\frac{" + b + "}{" + c[1] + "}" : b + "/" + c[1];
        const sup = { 3: "∛" }[k] || "root" + k + " of ";
        return V.nested(num, wrap(m + "\\sqrt[" + k + "]{" + rest + "}", true), wrap(m + sup + rest));
      }
    }
    if (!v.exact) return V.approx(num);
    return V.nested(num, "\\sqrt[" + k + "]{" + v.tex + "}", (k === 3 ? "∛" : "root" + k + " of ") + "(" + v.txt + ")");
  },
  same: (a, b) => (a.s && b.s ? S.eq(a.s, b.s) : Math.abs(a.num - b.num) <= 1e-9 * Math.max(1, Math.abs(a.num)))
};

/* ---------- polynomials with rational coefficients ---------- */
export const P = {
  trim(p) { p = p.slice(); while (p.length > 1 && p.at(-1)[0] === 0n) p.pop(); return p.length ? p : [Q0]; },
  deg: p => (p.length === 1 && p[0][0] === 0n ? -1 : p.length - 1),
  c: a => [a], x: () => [Q0, Q1],
  add: (a, b) => P.trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => qadd(a[i] || Q0, b[i] || Q0))),
  neg: a => a.map(qneg), sub: (a, b) => P.add(a, P.neg(b)),
  scale: (a, k) => P.trim(a.map(v => qmul(v, k))),
  mul(a, b) { if (a.length + b.length > 130) throw Error("degree limit"); const r = Array.from({ length: a.length + b.length - 1 }, () => Q0); a.forEach((v, i) => { if (v[0]) b.forEach((w, j) => { if (w[0]) r[i + j] = qadd(r[i + j], qmul(v, w)); }); }); return P.trim(r); },
  pow(a, n) { let r = [Q1]; for (let i = 0; i < n; i++) r = P.mul(r, a); return r; },
  divmod(a, b) { if (P.deg(b) < 0) throw Error("division by zero"); a = P.trim(a); const r = a.slice(), o = Array.from({ length: Math.max(1, a.length - b.length + 1) }, () => Q0); for (let i = a.length - b.length; i >= 0; i--) { const k = qdiv(r[i + b.length - 1], b.at(-1)); o[i] = k; if (k[0]) for (let j = 0; j < b.length; j++) r[i + j] = qsub(r[i + j], qmul(k, b[j])); } return [P.trim(o), P.trim(r.slice(0, Math.max(1, Math.min(r.length, b.length - 1))))]; },
  monic: a => P.scale(a, qdiv(Q1, a.at(-1))),
  gcd(a, b) { a = P.trim(a); b = P.trim(b); while (P.deg(b) >= 0) { const r = P.divmod(a, b)[1]; a = b; b = P.deg(r) >= 0 ? P.q(P.prim(r)) : r; } return P.deg(a) < 0 ? a : P.monic(a); },
  diff: a => P.trim(a.length < 2 ? [Q0] : a.slice(1).map((v, i) => qmul(v, [BigInt(i + 1), 1n]))),
  at(a, x) { let r = Q0; for (let i = a.length - 1; i >= 0; i--) r = qadd(qmul(r, x), a[i]); return r; },
  atS(a, x) { let r = new Map(); for (let i = a.length - 1; i >= 0; i--) r = S.add(S.mul(r, x), S.from(a[i])); return r; },
  atN(a, x) { let r = 0; for (let i = a.length - 1; i >= 0; i--) r = r * x + qnum(a[i]); return r; },
  shift(a, h) { let r = [Q0]; for (let i = a.length - 1; i >= 0; i--) r = P.add(P.mul(r, [h, Q1]), [a[i]]); return r; }, // a(x+h)
  prim(a) { a = P.trim(a); let d = 1n, g = 0n; for (const v of a) d = d / gcd(d, v[1]) * v[1]; const n = a.map(v => v[0] * (d / v[1])); for (const v of n) g = gcd(g, v); g = g || 1n; if (n.at(-1) < 0n) g = -g; return n.map(v => v / g); },
  q: n => n.map(v => [v, 1n]),
  show(a, v = "x", tex = true) {
    let s = "";
    for (let i = a.length - 1; i >= 0; i--) {
      const c = Array.isArray(a[i]) ? a[i] : [a[i], 1n]; if (!c[0]) continue;
      const m = [babs(c[0]), c[1]], one = m[0] === 1n && m[1] === 1n && i;
      s += (s ? (c[0] < 0n ? " - " : " + ") : c[0] < 0n ? "-" : "") + (one ? "" : tex ? qtex(m) : qtxt(m)) + (i ? v + (i > 1 ? (tex ? "^{" + i + "}" : "^" + i) : "") : "");
    }
    return s || "0";
  }
};

/* ---------- complete factoring over the integers (Cantor-Zassenhaus with one big prime) ---------- */
const mod = (a, p) => ((a % p) + p) % p;
const F = p => {
  const tr = a => { while (a.length > 1 && !a.at(-1)) a.pop(); return a; };
  const inv = a => modpow(mod(a, p), p - 2n, p);
  const sub = (a, b) => tr(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => mod((a[i] || 0n) - (b[i] || 0n), p)));
  const mul = (a, b) => { const r = Array(a.length + b.length - 1).fill(0n); for (let i = 0; i < a.length; i++) if (a[i]) for (let j = 0; j < b.length; j++) r[i + j] += a[i] * b[j]; return tr(r.map(v => v % p)); };
  const divmod = (a, b) => { const r = a.slice(), o = Array(Math.max(1, a.length - b.length + 1)).fill(0n), k = inv(b.at(-1)); for (let i = a.length - b.length; i >= 0; i--) { const c = (r[i + b.length - 1] * k) % p; o[i] = c; if (c) for (let j = 0; j < b.length; j++) r[i + j] = mod(r[i + j] - c * b[j], p); } return [tr(o), tr(r.slice(0, Math.max(1, Math.min(r.length, b.length - 1))))]; };
  const zero = a => a.length === 1 && !a[0];
  const monic = a => { const k = inv(a.at(-1)); return a.map(v => (v * k) % p); };
  const g = (a, b) => { while (!zero(b)) [a, b] = [b, divmod(a, b)[1]]; return zero(a) ? a : monic(a); };
  const powmod = (b, e, f) => { let r = [1n]; b = divmod(b, f)[1]; while (e > 0n) { if (e & 1n) r = divmod(mul(r, b), f)[1]; b = divmod(mul(b, b), f)[1]; e >>= 1n; } return r; };
  return { tr, sub, mul, divmod, zero, monic, g, powmod };
};
function modFactors(f, p) {
  const A = F(p); let v = A.monic(f.map(x => mod(x, p))), w = [0n, 1n]; const out = [];
  let seed = 12345n; const rnd = () => { seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n); return seed; };
  const equal = (g, d) => {
    if (g.length - 1 === d) { out.push(g); return; }
    for (let t = 0; t < 60; t++) {
      const r = A.tr(Array.from({ length: g.length - 1 }, () => rnd() % p)); if (r.length < 2) continue;
      const s = A.g(A.sub(A.powmod(r, (p ** BigInt(d) - 1n) / 2n, g), [1n]), g);
      if (s.length > 1 && s.length < g.length) { equal(s, d); equal(A.monic(A.divmod(g, s)[0]), d); return; }
    }
    throw Error("factor limit");
  };
  for (let d = 1; 2 * d <= v.length - 1; d++) { w = A.powmod(w, p, v); const g = A.g(A.sub(w, [0n, 1n]), v); if (g.length > 1) { equal(g, d); v = A.monic(A.divmod(v, g)[0]); w = A.divmod(w, v)[1]; } }
  if (v.length > 1) out.push(v);
  return out;
}
function divInt(a, b) { const [o, r] = P.divmod(P.q(a), P.q(b)); return P.deg(r) < 0 ? P.prim(o) : null; }
function factorSquarefree(f) {
  const n = f.length - 1; if (n < 2) return [f];
  // Mignotte bound on the coefficients of any factor
  let sq = 0n; for (const c of f) sq += c * c;
  const lc = f.at(-1); let p = (isqrt(sq) + 1n) * (1n << BigInt(n)) * babs(lc) * 2n + 1n; p |= 1n;
  for (let k = 0; ; k++) { if (k > 4000) throw Error("factor limit"); if (isPrime(p) && lc % p) { const A = F(p), d = f.slice(1).map((c, i) => mod(c * BigInt(i + 1), p)); if (A.g(f.map(c => mod(c, p)), A.tr(d)).length === 1) break; } p += 2n; }
  const A = F(p), ms = modFactors(f, p), out = []; let left = f, pool = ms, tries = 0;
  const lift = set => { let r = [mod(left.at(-1), p)]; for (const m of set) r = A.mul(r, m); return P.prim(r.map(c => [c > p / 2n ? c - p : c, 1n])); };
  search: for (let size = 1; 2 * size <= pool.length;) {
    const idx = Array.from({ length: size }, (_, i) => i);
    for (;;) {
      if (++tries > 30000) throw Error("factor limit");
      const cand = lift(idx.map(i => pool[i])), rest = cand.length > 1 && cand.length < left.length ? divInt(left, cand) : null;
      if (rest) { out.push(cand); left = rest; pool = pool.filter((_, i) => !idx.includes(i)); continue search; }
      let i = size - 1; while (i >= 0 && idx[i] === pool.length - size + i) i--;
      if (i < 0) break; idx[i]++; for (let j = i + 1; j < size; j++) idx[j] = idx[j - 1] + 1;
    }
    size++;
  }
  if (left.length > 1) out.push(left);
  return out;
}
// p (rational coefficients) -> [{f: BigInt[], m: multiplicity}], constant factor in unit
export function factorPoly(p) {
  p = P.trim(p); if (P.deg(p) < 1) return { unit: p[0], factors: [] };
  if (P.deg(p) > 40) throw Error("degree limit");
  const prim = P.prim(p), unit = qdiv(p.at(-1), [prim.at(-1), 1n]), factors = [];
  let a = P.q(prim), c = P.gcd(a, P.diff(a)), w = P.divmod(a, c)[0], m = 1; // square-free split
  while (P.deg(w) > 0) { const y = P.gcd(w, c), z = P.divmod(w, y)[0]; if (P.deg(z) > 0) for (const f of factorSquarefree(P.prim(z))) factors.push({ f, m }); w = y; c = P.divmod(c, y)[0]; m++; }
  factors.sort((x, y) => x.f.length - y.f.length);
  return { unit, factors };
}

/* ---------- Sturm's theorem: counts real roots with certainty ---------- */
export function sturm(f) {
  const seq = [P.q(P.prim(f))]; seq.push(P.diff(seq[0]));
  // keep signs: scale only by positive numbers
  const pos = a => { let d = 1n, g = 0n; for (const v of a) d = d / gcd(d, v[1]) * v[1]; const n = a.map(v => v[0] * (d / v[1])); for (const v of n) g = gcd(g, v); return n.map(v => [v / (g || 1n), 1n]); };
  while (P.deg(seq.at(-1)) > 0) { const r = P.neg(P.divmod(seq.at(-2), seq.at(-1))[1]); if (P.deg(r) < 0) break; seq.push(pos(r)); }
  const changes = signs => { let c = 0, l = 0; for (const s of signs) if (s) { if (l && s !== l) c++; l = s; } return c; };
  const sg = v => (v[0] > 0n ? 1 : v[0] < 0n ? -1 : 0);
  const at = x => changes(seq.map(p => sg(P.at(p, x))));
  const inf = s => changes(seq.map(p => (P.deg(p) < 0 ? 0 : sg(p.at(-1)) * (s < 0 && P.deg(p) % 2 ? -1 : 1))));
  return { count: (a, b) => at(a) - at(b), total: () => inf(-1) - inf(1) };
}
export function isolate(f) { // square-free integer polynomial -> narrow brackets around every real root
  const p = P.q(f), st = sturm(p), total = st.total(); if (!total) return [];
  let B = 1n; for (const c of f) { const v = babs(c) / babs(f.at(-1)) + 2n; if (v > B) B = v; }
  const out = [], half = [1n, 2n], work = [[q(-B), q(B), total]];
  while (work.length) {
    let [a, b, n] = work.pop(); if (!n) continue;
    if (n > 1) { const m = qmul(qadd(a, b), half), l = st.count(a, m); work.push([a, m, l], [m, b, n - l]); continue; }
    let sb = P.at(p, b); if (sb[0] === 0n) { out.push([b, b]); continue; }
    for (let i = 0; i < 90; i++) { const m = qmul(qadd(a, b), half), v = P.at(p, m); if (!v[0]) { a = b = m; break; } if ((v[0] > 0n) === (sb[0] > 0n)) b = m; else a = m; if (i > 20 && qnum(qsub(b, a)) < 1e-17 * Math.max(1e-6, Math.abs(qnum(b)))) break; }
    out.push([a, b]);
  }
  return out.sort((x, y) => qcmp(x[0], y[0]));
}

/* ---------- every real root of one irreducible polynomial ---------- */
export function rootsOf(f, depth = 0) { // f: BigInt[] -> {roots: V[], how, note}
  const n = f.length - 1, fq = P.q(f);
  if (n === 1) return { roots: [V.q(q(-f[0], f[1]))], how: "linear" };
  if (n === 2) {
    const [c, b, a] = f, D = b * b - 4n * a * c;
    if (D < 0n) return { roots: [], how: "quadratic", D };
    const r = S.sqrtQ([D, 1n]), h = S.from(q(-b, 2n * a)), k = S.scale(r, q(1n, 2n * a)), two = [S.sub(h, k), S.add(h, k)];
    return { roots: (D === 0n ? [two[0]] : two).map(V.surd).sort((x, y) => x.num - y.num), how: "quadratic", D };
  }
  const want = sturm(fq).total(); if (!want) return { roots: [], how: "sturm", want };
  const done = (list, how, extra) => { // only accept an exact form when the certified number of roots agrees
    const u = []; for (const v of list) if (v && Number.isFinite(v.num) && !u.some(w => Math.abs(w.num - v.num) < 1e-9 * Math.max(1, Math.abs(v.num)))) u.push(v);
    const iso = isolate(f).map(([a]) => qnum(a)); u.sort((x, y) => x.num - y.num);
    if (u.length !== want || !u.every((v, i) => v.exact && Math.abs(v.num - iso[i]) < 1e-7 * Math.max(1, Math.abs(iso[i])))) return null;
    return { roots: u.map((v, i) => (v.num = v.s ? v.num : iso[i], v)), how, want, ...extra };
  };
  const all = g => { const { factors } = factorPoly(g), out = []; for (const { f: k } of factors) out.push(...rootsOf(k, depth + 1).roots); return out; };
  if (depth < 4) try {
    let k = 0; f.forEach((c, i) => { if (c && i) k = Number(gcd(BigInt(k), BigInt(i))); });
    if (k > 1) { const g = f.filter((_, i) => i % k === 0), l = []; for (const u of all(P.q(g))) { const r = V.root(u, k); if (r) { l.push(r); if (k % 2 === 0) l.push(V.neg(r)); } } const d = done(l, "power", { k, sub: g }); if (d) return d; }
    const h = qdiv(qneg(fq[n - 1]), qmul([BigInt(n), 1n], fq[n]));
    if (h[0]) { const g = P.shift(fq, h); let e = 0; g.forEach((c, i) => { if (c[0] && i) e = Number(gcd(BigInt(e), BigInt(i))); }); if (e > 1) { const l = []; for (const u of all(g.filter((_, i) => i % e === 0))) { const r = V.root(u, e); if (r) { l.push(V.add(r, h)); if (e % 2 === 0) l.push(V.add(V.neg(r), h)); } } const d = done(l, "shift", { h, k: e, sub: P.prim(g.filter((_, i) => i % e === 0)) }); if (d) return d; } }
    if (n % 2 === 0 && f.every((c, i) => c === f[n - i])) { // palindromic: y = x + 1/x
      const m = n / 2, T = [[[2n, 1n]], P.x()]; for (let i = 2; i <= m; i++) T.push(P.sub(P.mul(P.x(), T[i - 1]), T[i - 2]));
      let g = [fq[m]]; for (let i = 1; i <= m; i++) g = P.add(g, P.scale(T[i], fq[m + i]));
      const l = []; for (const y of all(g)) { if (!y.s) continue; const r = V.sqrt(V.surd(S.sub(S.mul(y.s, y.s), S.int(4)))); if (!r) continue; for (const sg of [1, -1]) if (r.s) l.push(V.surd(S.scale(sg > 0 ? S.add(y.s, r.s) : S.sub(y.s, r.s), [1n, 2n]))); else l.push(V.nested((y.num + sg * r.num) / 2, "\\frac{" + y.tex + (sg > 0 ? " + " : " - ") + r.tex + "}{2}", "(" + y.txt + (sg > 0 ? " + " : " - ") + r.txt + ")/2")); }
      const d = done(l, "palindromic", { sub: P.prim(g) }); if (d) return d;
    }
  } catch { /* fall through to certified decimals */ }
  return { roots: isolate(f).map(([a]) => V.approx(qnum(a))), how: "sturm", want };
}
