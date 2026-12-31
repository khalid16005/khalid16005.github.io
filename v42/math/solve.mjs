// Kestrel V42 maths, part 3: equations, systems and inequalities.
// Method: reduce to polynomials by exact algebra, find every candidate, then test each one in the ORIGINAL problem.
import { q, Q0, Q1, qadd, qmul, qneg, qdiv, qsub, qpow, qnum, qcmp, qeq, qint, qzero, qtex, qtxt, qfrom, gcd, S, V, P, factorPoly, rootsOf, isolate } from "./exact.mjs";
import { N, X, C, add, mul, pow, fn, neg, sub, div, simp, expand, vars, has, subst, map, some, num, exact, toPoly, show, tex, isN, logQ, key } from "./expr.mjs";

/* ---------- polynomials in several variables: Map "2,0,1" -> Q ---------- */
export const M = {
  c: (a, n) => (a[0] ? new Map([[Array(n).fill(0).join(), a]]) : new Map()),
  x: (i, n) => new Map([[Array.from({ length: n }, (_, j) => +(i === j)).join(), Q1]]),
  add(a, b) { const m = new Map(a); for (const [k, v] of b) { const s = m.has(k) ? qadd(m.get(k), v) : v; s[0] ? m.set(k, s) : m.delete(k); } return m; },
  neg: a => new Map([...a].map(([k, v]) => [k, qneg(v)])), sub: (a, b) => M.add(a, M.neg(b)),
  mul(a, b) { if (a.size * b.size > 60000) throw Error("size limit"); const m = new Map(); for (const [k1, v1] of a) { const e1 = k1.split(",").map(Number); for (const [k2, v2] of b) { const k = k2.split(",").map((e, i) => +e + e1[i]).join(), v = qmul(v1, v2), s = m.has(k) ? qadd(m.get(k), v) : v; s[0] ? m.set(k, s) : m.delete(k); } } return m; },
  pow(a, n, k) { let r = M.c(Q1, k); for (let i = 0; i < n; i++) r = M.mul(r, a); return r; },
  deg(a, i) { let d = -1; for (const k of a.keys()) d = Math.max(d, +k.split(",")[i]); return d; },
  // coefficients of powers of variable i
  split(a, i) { const o = []; for (const [k, v] of a) { const e = k.split(","), d = +e[i]; e[i] = 0; (o[d] ||= new Map()).set(e.join(), v); } for (let j = 0; j < o.length; j++) o[j] ||= new Map(); return o; },
  uni(a, i) { const o = []; for (const [k, v] of a) { const e = k.split(",").map(Number); if (e.some((x, j) => x && j !== i)) return null; o[e[i]] = v; } return Array.from({ length: Math.max(1, o.length) }, (_, j) => o[j] || Q0); }
};
// tree -> [numerator, denominator] in the given names; unknown pieces go through `extra`
function ratio(a, names, extra) {
  const n = names.length, one = () => M.c(Q1, n);
  const go = x => {
    if (x.t === "n") return [M.c(x.v, n), one()];
    if (x.t === "v") { const i = names.indexOf(x.n); if (i < 0) throw Error("variable"); return [M.x(i, n), one()]; }
    if (x.t === "+") return x.a.map(go).reduce(([a, b], [c, d]) => (b.size === 1 && d.size === 1 && key1(b) && key1(d) ? [M.add(a, c), b] : [M.add(M.mul(a, d), M.mul(c, b)), M.mul(b, d)]));
    if (x.t === "*") return x.a.map(go).reduce(([a, b], [c, d]) => [M.mul(a, c), M.mul(b, d)]);
    if (x.t === "^" && x.e.t === "n" && qint(x.e.v)) { const [a, b] = go(x.b), k = Number(x.e.v[0]); if (Math.abs(k) > 60) throw Error("exponent"); return k >= 0 ? [M.pow(a, k, n), M.pow(b, k, n)] : (() => { if (!a.size) throw Error("division by zero"); return [M.pow(b, -k, n), M.pow(a, -k, n)]; })(); }
    const e = extra && extra(x, go); if (e) return e;
    throw Error("not algebraic");
  };
  const key1 = m => { const [[k, v]] = [...m]; return /^[0,]*$/.test(k) && qeq(v, Q1); };
  return go(a);
}

/* ---------- testing a candidate in the original statement ---------- */
export function defined(a, env) { // false where a root, log or division has no real value
  return Number.isFinite(num(a, env));
}
function residual(a, env) { // size-aware numeric check of a = 0
  const v = num(a, env); if (!Number.isFinite(v)) return Infinity;
  let scale = 1; const walk = x => { if (x.t === "+") for (const y of x.a) { const w = Math.abs(num(y, env)); if (Number.isFinite(w)) scale = Math.max(scale, w); walk(y); } else if (x.t === "*") x.a.forEach(walk); else if (x.t === "^") walk(x.b); else if (x.t === "f") walk(x.a); };
  walk(a); return Math.abs(v) / scale;
}
export function check(h, v, val) { // h = 0 at v = val ?  -> "exact" | "numeric" | false
  if (val.s) try { const e = exact(h, { [v]: val.s }); if (e) return e.size === 0 ? "exact" : false; } catch { return false; }
  // allow for the error of the decimal value itself
  const at = val.num, r = residual(h, { [v]: at });
  if (r < 1e-8) return "numeric";
  if (r === Infinity) { const d = 1e-12 * Math.max(1, Math.abs(at)); return [at - d, at + d].some(z => residual(h, { [v]: z }) < 1e-6) && !some(h, x => x.t === "^" && x.e.t === "n" && x.e.v[0] < 0n) ? "numeric" : false; }
  const d = 1e-7 * Math.max(1, Math.abs(at)), a = num(h, { [v]: at - d }), b = num(h, { [v]: at + d }); // steep function: look for a sign change
  return r < 1e-5 && a * b < 0 ? "numeric" : false;
}
const uniq = l => { const o = []; for (const v of l) if (!o.some(w => V.same(v, w))) o.push(v); return o.sort((a, b) => a.num - b.num); };

/* ---------- one polynomial equation ---------- */
export function polyRoots(p) {
  const { factors } = factorPoly(p), parts = factors.map(({ f, m }) => ({ f, m, ...rootsOf(f) }));
  return { p, parts, roots: uniq(parts.flatMap(x => x.roots)), certain: true };
}

/* ---------- an equation h = 0 in one unknown ---------- */
const mentions = (a, v, names) => some(a, x => x.t === "f" && names.includes(x.n) && has(x.a, v));
const inExp = (a, v) => some(a, x => x.t === "^" && has(x.e, v));
const TR = ["sin", "cos", "tan", "cot"], INV = ["asin", "acos", "atan", "sinh", "cosh", "tanh"];

export function solveOne(lhs, rhs, v) {
  const h = simp(sub(lhs, rhs)), S1 = [];
  if (!has(h, v)) { const e = exact(h), z = e ? e.size === 0 : Math.abs(num(h)) < 1e-12; return { kind: z ? "all" : "none", roots: [], steps: S1, h }; }
  const orig = sub(lhs, rhs); // before simplification, so lost restrictions are still seen
  const verify = list => { const kept = [], out = []; for (const r of list) { const c = check(orig, v, r); c ? kept.push(Object.assign({}, r, { check: c })) : out.push(r); } return { kept: uniq(kept), out: uniq(out) }; };
  const p = toPoly(h, v);
  if (p) {
    const plain = toPoly(simp(orig), v) && !some(orig, x => (x.t === "^" && x.e.t === "n" && (x.e.v[0] < 0n || x.e.v[1] !== 1n) && has(x.b, v)) || (x.t === "f" && has(x.a, v)));
    if (P.deg(p) === 0) return { kind: "none", roots: [], steps: S1, h };
    const r = polyRoots(p); let roots = r.roots, out = [];
    if (!plain) ({ kept: roots, out } = verify(roots)); else roots = roots.map(x => Object.assign({}, x, { check: x.s ? (P.atS(p, x.s).size === 0 ? "exact" : "bad") : "sturm" }));
    if (roots.some(x => x.check === "bad")) throw Error("verification failed");
    return { kind: roots.length ? "finite" : "none", method: "polynomial", poly: p, parts: r.parts, roots, rejected: out, steps: S1, h, complete: true };
  }
  const trig = mentions(h, v, TR), logs = mentions(h, v, ["ln", "log"]), ex = inExp(h, v), odd = mentions(h, v, [...INV, "fact"]);
  let r = null;
  try {
    if (trig && !logs && !ex && !odd) r = solveTrig(h, v);
    else if (ex && !logs && !trig && !odd) r = solveExp(h, v, verify);
    else if (logs && !ex && !trig && !odd) r = solveLog(h, v, verify);
    else if (!trig && !logs && !ex && !odd) r = solveRadical(h, v, verify);
  } catch (e) { if (/verification/.test(e.message)) throw e; }
  if (r) return Object.assign({ steps: S1, h }, r);
  return Object.assign({ steps: S1, h }, numeric(orig, v));
}

/* roots, fractions and |x|: every radical s with s^k = f is removed by multiplying by its conjugates */
function eliminate(h, keep) {
  const rad = [], vs = [keep].flat(), n0 = vs.length; // {k, base: tree}
  const g = map(h, x => {
    if (x.t === "^" && x.e.t === "n" && x.e.v[1] !== 1n) { if (x.e.v[1] > 4n) throw Error("root"); const k = Number(x.e.v[1]); let i = rad.findIndex(r => r.k === k && !r.abs && key(r.base) === key(x.b)); if (i < 0) i = rad.push({ k, base: x.b }) - 1; return pow(X("#" + i), N([x.e.v[0], 1n])); }
    if (x.t === "f" && x.n === "abs") { let i = rad.findIndex(r => r.abs && key(r.base) === key(x.a)); if (i < 0) i = rad.push({ k: 2, abs: true, base: x.a }) - 1; return X("#" + i); }
  });
  if (rad.length > 5) throw Error("too many radicals");
  const names = [...vs, ...rad.map((_, i) => "#" + i)], n = names.length;
  let [num1, den] = ratio(g, names); const dens = [den];
  for (let i = rad.length - 1; i >= 0; i--) {
    const r = rad[i], idx = i + n0; let [bn, bd] = ratio(r.base, names); dens.push(bd);
    let k = r.k; if (r.abs) { bn = M.mul(bn, bn); bd = M.mul(bd, bd); }
    // s^k = bn/bd. Reduce powers of s, then multiply all conjugates (the norm).
    let co = M.split(num1, idx); const top = co.length - 1; if (top < 1) continue;
    const e = Math.floor(top / k), A = Array.from({ length: k }, () => new Map());
    co.forEach((c, d) => { const t = Math.floor(d / k); A[d % k] = M.add(A[d % k], M.mul(M.mul(c, M.pow(bn, t, n)), M.pow(bd, e - t, n))); });
    // norm = determinant of multiplication by (A0 + A1 s + ...) in the basis 1, s, ..., with s^k = bn/bd (scaled by bd)
    const mat = Array.from({ length: k }, (_, row) => Array.from({ length: k }, (_, col) => { const d = (((row - col) % k) + k) % k; return row >= col ? M.mul(A[d], bd) : M.mul(A[d], bn); }));
    num1 = det(mat, n);
  }
  return { poly: n0 === 1 ? M.uni(num1, 0) : new Map([...num1].map(([k, w]) => [k.split(",").slice(0, n0).join(), w])), rad };
}
function det(m, n) {
  if (m.length === 1) return m[0][0]; let r = new Map();
  if (m.length > 7) throw Error("size limit");
  m[0].forEach((c, j) => { if (!c.size) return; const d = M.mul(c, det(m.slice(1).map(row => row.filter((_, k) => k !== j)), n)); r = j % 2 ? M.sub(r, d) : M.add(r, d); });
  return r;
}
function solveRadical(h, v, verify) {
  const { poly, rad } = eliminate(h, v); if (!poly) return null;
  const p = P.trim(poly), kind = rad.some(r => r.abs) ? (rad.every(r => r.abs) ? "absolute" : "radical") : rad.length ? "radical" : "rational";
  if (P.deg(p) < 0) return null; // identity on part of the line: leave it to interval analysis
  if (P.deg(p) === 0) return { kind: "none", method: kind, poly: p, parts: [], roots: [], rejected: [], complete: true };
  const r = polyRoots(p), { kept, out } = verify(r.roots);
  return { kind: kept.length ? "finite" : "none", method: kind, poly: p, parts: r.parts, roots: kept, rejected: out, complete: true };
}

/* a^x: one substitution t = b^x when all bases are powers of one number */
function solveExp(h, v, verify) {
  const ps = []; map(h, x => { if (x.t === "^" && has(x.e, v)) ps.push(x); });
  if (ps.some(x => has(x.b, v))) return null;
  const lin = x => { const p = toPoly(expand(x.e), v); return p && P.deg(p) <= 1 ? [p[1] || Q0, p[0]] : null; };
  const isE = ps.every(x => x.b.t === "c" && x.b.n === "e"), bases = ps.map(x => (x.b.t === "n" ? x.b.v : null));
  if (!isE && bases.some(b => !b || b[0] <= 0n || qeq(b, Q1))) return null;
  let common = null, rate = null;
  if (isE) { rate = ps.map(() => Q1); }
  else { // the smallest base that all others are powers of
    const c0 = bases.map(b => { let best = b; for (let d = 2; d <= 24; d++) { const n = Math.round(qnum(b) ** (1 / d)); if (n > 1 && qeq(qpow([BigInt(n), 1n], d), b)) best = [BigInt(n), 1n]; const m = Math.round(qnum(b) ** (-1 / d)); if (m > 1 && qeq(qpow([BigInt(m), 1n], -d), b)) best = [BigInt(m), 1n]; } return best[0] === 1n && best[1] > 1n ? [best[1], 1n] : best; });
    for (const c of c0) { const rs = bases.map(b => logQ(b, c)); if (rs.every(Boolean)) { common = c; rate = rs; break; } }
  }
  if (rate) {
    // exponents that are not linear: a^f = a^g gives f = g
    if (ps.some(x => !lin(x))) {
      const t = h.t === "+" ? h.a : [h]; if (t.length !== 2) return null;
      const one = y => { const f = y.t === "*" ? y.a : [y]; let c = Q1, e = N(0); for (const z of f) { if (z.t === "n") c = qmul(c, z.v); else if (z.t === "^" && has(z.e, v)) { const i = ps.findIndex(w => key(w) === key(z)); e = add(e, mul(N(rate[i]), z.e)); } else return null; } return { c, e }; };
      const a = one(t[0]), b = one(t[1]); if (!a || !b) return null; const k = qneg(qdiv(b.c, a.c)); if (k[0] <= 0n) return { kind: "none", method: "exponential", roots: [], rejected: [], complete: true };
      const shift = isE ? (qeq(k, Q1) ? Q0 : null) : logQ(k, common); if (!shift) return null;
      const r = solveOne(a.e, add(b.e, N(shift)), v), w = verify(r.roots); return { kind: w.kept.length ? "finite" : "none", method: "exponential", sameBase: true, base: common, inner: r, roots: w.kept, rejected: w.out, complete: r.complete };
    }
    let L = 1n; const ks = ps.map((x, i) => { const [m, c] = lin(x); const k = qmul(m, rate[i]); L = L / gcd(L, k[1]) * k[1]; return { k, c: qmul(c, rate[i]) }; });
    let G = 0n; for (const { k } of ks) G = gcd(G, k[0] * (L / k[1])); G = G || 1n; // t = b^(G/L * v)
    const step = q(G, L);
    const g = map(h, x => { if (x.t === "^" && has(x.e, v)) { const i = ps.findIndex(w => key(w) === key(x)), { k, c } = ks[i], n = qdiv(k, step); if (isE && c[0]) return mul(pow(C("e"), N(c)), pow(X("t"), N(n))); return mul(c[0] ? pow(N(common), N(c)) : N(1), pow(X("t"), N(n))); } });
    if (has(g, v)) return null;
    const r = solveOne(simp(g), N(0), "t"); if (!r.complete) return null;
    const roots = [];
    for (const t of r.roots) {
      if (t.num <= 0) continue;
      const tr = t.s && S.rational(t.s), l = !isE && tr && logQ(tr, common);
      if (l) { roots.push(V.q(qdiv(l, step))); continue; }
      const nm = Math.log(t.num) / (isE ? 1 : Math.log(qnum(common))) / qnum(step), inv = qdiv(Q1, step);
      if (!t.exact) { roots.push(V.approx(nm)); continue; }
      const pre = qeq(inv, Q1) ? ["", ""] : [qtex(inv), qtxt(inv) + "·"];
      const arg = tr && qint(tr) ? [" " + t.tex, " " + t.txt] : ["\\left(" + t.tex + "\\right)", "(" + t.txt + ")"];
      if (isE && tr && qeq(tr, Q1)) roots.push(V.q(Q0)); else roots.push(V.nested(nm, pre[0] + (isE ? "\\ln" : "\\log_{" + qtex(common) + "}") + arg[0], pre[1] + (isE ? "ln" : "log_" + qtxt(common)) + (tr && qint(tr) ? "(" + t.txt + ")" : arg[1])));
    }
    const w = verify(roots);
    return { kind: w.kept.length ? "finite" : "none", method: "exponential", subst: { base: isE ? "e" : common, step, inner: r, g: simp(g) }, roots: w.kept, rejected: r.roots.filter(t => t.num <= 0).map(t => Object.assign({ isT: true }, t)), complete: true };
  }
  // a^(mx+c) * A = b^(nx+d) * B: take logarithms
  const t = h.t === "+" ? h.a : [h]; if (t.length !== 2) return null;
  const side = y => { let c = Q1, m = 0, k = 0; const bits = []; for (const z of y.t === "*" ? y.a : [y]) { if (z.t === "n") c = qmul(c, z.v); else if (z.t === "^" && has(z.e, v) && lin(z)) { const [a, b] = lin(z), l = Math.log(num(z.b)); m += qnum(a) * l; k += qnum(b) * l; bits.push({ a, b, base: z.b }); } else return null; } return { c, m, k, bits }; };
  const a = side(t[0]), b = side(t[1]); if (!a || !b) return null; const K = qneg(qdiv(b.c, a.c));
  if (K[0] <= 0n) return { kind: "none", method: "exponential", roots: [], rejected: [], complete: true };
  if (Math.abs(a.m - b.m) < 1e-13) return null;
  const ln = x => fn("ln", x), up = simp({ t: "+", a: [ln(N(K)), ...b.bits.map(z => mul(N(z.b), ln(z.base))), ...a.bits.map(z => mul(N(qneg(z.b)), ln(z.base)))] }), dn = simp({ t: "+", a: [N(0), ...a.bits.map(z => mul(N(z.a), ln(z.base))), ...b.bits.map(z => mul(N(qneg(z.a)), ln(z.base)))] });
  const e = simp(div(up, dn)), val = up.t === "n" && !up.v[0] ? V.q(Q0) : V.nested(num(up) / num(dn), show(e, true), show(e, false)), w = verify([val]);
  return w.kept.length ? { kind: "finite", method: "exponential", logs: true, roots: w.kept, rejected: [], complete: true } : null;
}

function solveLog(h, v, verify) {
  const ls = []; map(h, x => { if (x.t === "f" && (x.n === "ln" || x.n === "log") && has(x, v) && !ls.some(l => key(l) === key(x))) ls.push(x); });
  if (ls.some(l => l.base && has(l.base, v))) return null;
  const isLn = ls.every(l => l.n === "ln"), b0 = isLn ? null : ls[0].base && ls[0].base.t === "n" ? ls[0].base.v : null; if (!isLn && (!b0 || ls.some(l => l.n === "ln" || l.base.t !== "n"))) return null;
  const rate = ls.map(l => { if (isLn) return Q1; const r = logQ(l.base.v, b0); return r && qdiv(Q1, r); }); if (rate.some(r => !r)) return null;
  const base = isLn ? C("e") : N(b0), args = [...new Set(ls.map(l => key(l.a)))];
  const finish = (r, extra) => { const w = verify(r.roots); return { kind: w.kept.length ? "finite" : "none", method: "logarithmic", inner: r, roots: w.kept, rejected: w.out, complete: r.complete, ...extra }; };
  if (args.length === 1) { // t = log(f)
    const g = map(h, x => { const i = x.t === "f" ? ls.findIndex(l => key(l) === key(x)) : -1; if (i >= 0) return mul(N(rate[i]), X("t")); });
    if (!has(g, v)) {
      const r = solveOne(simp(g), N(0), "t"); if (!r.complete) return null; let all = [], done = true; const inner = [];
      for (const t of r.roots) {
        const tr = t.s && S.rational(t.s); if (!t.exact) return null;
        const val = tr ? simp(pow(base, N(tr))) : null;
        if (!val) { // irrational exponent: only for plain x
          if (ls[0].a.t !== "v") return null; all.push(V.nested(Math.pow(num(base), t.num), show(base) + "^{" + t.tex + "}", show(base, false) + "^(" + t.txt + ")")); continue;
        }
        if (isLn && tr[0]) { if (ls[0].a.t === "v") { all.push(V.nested(Math.exp(qnum(tr)), show(val), show(val, false))); continue; } const lp = toPoly(expand(ls[0].a), v); if (!lp || P.deg(lp) !== 1) return null; const e = simp(div(sub(val, N(lp[0])), N(lp[1]))); all.push(V.nested(num(e), show(e), show(e, false))); continue; }
        const k = solveOne(ls[0].a, val, v); inner.push({ t, k, val }); done &&= !!k.complete; all.push(...k.roots);
      }
      if (!done) return null; const w = verify(uniq(all)); return { kind: w.kept.length ? "finite" : "none", method: "logarithmic", subst: { inner: r, arg: ls[0].a, base, list: inner }, roots: w.kept, rejected: w.out, complete: true };
    }
  }
  // sum of k_i log(f_i) = c  ->  product f_i^k_i = b^c
  const terms = h.t === "+" ? h.a : [h]; let c = Q0; const pr = []; let L = 1n;
  for (const y of terms) { if (y.t === "n") { c = qsub(c, y.v); continue; } let k = Q1, l = null; for (const z of y.t === "*" ? y.a : [y]) { if (z.t === "n") k = qmul(k, z.v); else if (!l && z.t === "f") l = z; else return null; } if (!l) return null; let r = Q1; if (has(l, v)) { const i = ls.findIndex(w => key(w) === key(l)); r = rate[i]; } else if (!isLn) { const w = l.base && l.base.t === "n" && logQ(l.base.v, b0); if (!w) return null; r = qdiv(Q1, w); } else if (l.n !== "ln") return null; k = qmul(k, r); L = L / gcd(L, k[1]) * k[1]; pr.push([l.a, k]); }
  let left = N(1), right = N(1); for (const [f, k] of pr) { const e = k[0] * (L / k[1]); if (e > 0n) left = mul(left, pow(f, N([e, 1n]))); else right = mul(right, pow(f, N([-e, 1n]))); }
  c = qmul(c, [L, 1n]); if (isLn && c[0]) return null;
  if (c[0]) right = mul(right, pow(base, N(c)));
  const r = solveOne(simp(left), simp(right), v); if (!r.complete) return null;
  return finish(r, { product: [simp(left), simp(right)] });
}

/* trigonometry: families of answers x = a + T*n */
function solveTrig(h, v) {
  const us = []; map(h, x => { if (x.t === "f" && TR.includes(x.n) && has(x.a, v)) us.push(x.a); });
  const lins = us.map(u => { const w = expand(u); const t = w.t === "+" ? w.a : [w]; let k = null, c = N(0); for (const y of t) { if (has(y, v)) { const p = toPoly(y, v); if (!p || P.deg(p) !== 1 || k) return null; k = p[1]; } else c = add(c, y); } return k && { k, c: simp(c) }; });
  if (lins.some(l => !l)) return null;
  // reduce to one angle u; double and triple angles are expanded
  const kmin = lins.reduce((m, l) => (qcmp(l.k[0] < 0n ? qneg(l.k) : l.k, m) < 0 ? (l.k[0] < 0n ? qneg(l.k) : l.k) : m), lins[0].k[0] < 0n ? qneg(lins[0].k) : lins[0].k);
  const same = lins.every(l => key(l.c) === key(lins[0].c)); const c0 = same && lins.every(l => qeq(l.k, lins[0].k)) ? lins[0].c : N(0); if (!same || (c0.t === "n" && lins.some(l => key(l.c) !== "0") && !lins.every(l => qeq(l.k, lins[0].k)))) return null;
  const s = X("s"), c = X("c");
  const mult = m => { let a = [s, c]; for (let i = 1; i < m; i++) a = [add(mul(a[0], c), mul(a[1], s)), sub(mul(a[1], c), mul(a[0], s))]; return a; };
  const g = map(h, x => { if (x.t === "f" && TR.includes(x.n) && has(x.a, v)) { const i = us.findIndex(u => key(u) === key(x.a)); let m = qdiv(lins[i].k, kmin); if (!qint(m) || m[0] > 4n || m[0] < -4n) throw Error("angle"); const neg1 = m[0] < 0n, [a, b] = mult(Math.abs(Number(m[0]))), A = neg1 ? neg(a) : a; return x.n === "sin" ? A : x.n === "cos" ? b : x.n === "tan" ? div(A, b) : div(b, A); } });
  if (has(g, v)) return null;
  const names = ["s", "c"]; const nu = eliminate(simp(g), names).poly; // irrational coefficients are cleared the same way as radicals
  const red = (m, i, j) => { let co = M.split(m, i), r = new Map(); const f = M.sub(M.c(Q1, 2), M.pow(M.x(j, 2), 2, 2)); co.forEach((k, d) => { r = M.add(r, M.mul(M.mul(k, M.pow(f, d >> 1, 2)), d & 1 ? M.x(i, 2) : M.c(Q1, 2))); }); return r; };
  const fam = [], how = []; let ok = true;
  const ang = (val, name) => { // inverse value as {num, tex, txt}
    const e = val.s && exact(fn({ s: "asin", c: "acos", t: "atan" }[name], X("z")), { z: val.s });
    if (e) return { s: e, num: S.num(e), tex: S.tex(e), txt: S.txt(e) };
    const w = { s: ["arcsin", Math.asin], c: ["arccos", Math.acos], t: ["arctan", Math.atan] }[name];
    return { s: null, num: w[1](val.num), tex: "\\" + w[0] + "\\left(" + val.tex.replace("\\approx ", "") + "\\right)", txt: w[0] + "(" + val.txt.replace("≈ ", "") + ")", exact: val.exact };
  };
  const PI = S.pi(), put = (a, period, src) => fam.push({ a, period, src });
  const minus = (A, b) => (b.s ? { s: S.sub(A, b.s), num: S.num(A) - b.num, tex: S.tex(S.sub(A, b.s)), txt: S.txt(S.sub(A, b.s)) } : { s: null, num: S.num(A) - b.num, tex: (A.size ? S.tex(A) + " - " : "-") + b.tex, txt: (A.size ? S.txt(A) + " - " : "-") + b.txt });
  const fromS = val => { if (Math.abs(val.num) > 1 + 1e-12) return; const a = ang(val, "s"); if (Math.abs(Math.abs(val.num) - 1) < 1e-12) put(a, 2, ["s", val]); else if (val.s && !val.s.size) put({ s: new Map(), num: 0, tex: "0", txt: "0" }, 1, ["s", val]); else { put(a, 2, ["s", val]); put(minus(PI, a), 2, ["s", val]); } };
  const fromC = val => { if (Math.abs(val.num) > 1 + 1e-12) return; const a = ang(val, "c"); if (Math.abs(Math.abs(val.num) - 1) < 1e-12) put(a, 2, ["c", val]); else if (val.s && !val.s.size) put(a, 1, ["c", val]); else { put(a, 2, ["c", val]); put(minus(new Map(), a), 2, ["c", val]); } };
  const fromT = val => put(ang(val, "t"), 1, ["t", val]);
  const part = m => { // zeros of one factor
    const ds = M.deg(m, 0), dc = M.deg(m, 1);
    if (ds <= 0 && dc <= 0) return !m.size ? false : true;
    // common factor s or c
    for (const i of [0, 1]) if ([...m.keys()].every(k => +k.split(",")[i] > 0)) { (i ? fromC : fromS)(V.q(Q0)); how.push([i ? "c" : "s", polyRoots([Q0, Q1])]); return part(new Map([...m].map(([k, w]) => { const e = k.split(",").map(Number); e[i]--; return [e.join(), w]; }))); }
    for (const [i, j] of [[0, 1], [1, 0]]) { const w = red(m, i, j); if (M.deg(w, i) <= 0) { const p = P.trim(M.uni(w, j)); if (P.deg(p) < 0) return false; if (P.deg(p) === 0) return true; const r = polyRoots(p); how.push([j ? "c" : "s", r]); r.roots.forEach(j ? fromC : fromS); return true; } }
    // homogeneous (after using s^2 + c^2 = 1): divide by a power of c, t = tan u
    const tot = Math.max(...[...m.keys()].map(k => k.split(",").reduce((a, b) => a + +b, 0))); let hm = new Map(), even = true;
    for (const [k, w] of m) { const e = k.split(",").map(Number), d = tot - e[0] - e[1]; if (d % 2) { even = false; break; } hm = M.add(hm, M.mul(new Map([[k, w]]), M.pow(M.add(M.pow(M.x(0, 2), 2, 2), M.pow(M.x(1, 2), 2, 2)), d / 2, 2))); }
    if (even) { const p = []; for (const [k, w] of hm) p[+k.split(",")[0]] = w; const pp = P.trim(Array.from({ length: p.length }, (_, i) => p[i] || Q0)); if (P.deg(pp) < tot) fromC(V.q(Q0)); if (P.deg(pp) > 0) { const r = polyRoots(pp); how.push(["t", r]); r.roots.forEach(fromT); } return true; }
    // A s + B c = D: half-angle t = tan(u/2)
    const T = M.x(0, 2), t2 = M.pow(T, 2, 2), one = M.c(Q1, 2), D2 = M.add(one, t2), Ss = M.mul(M.c(q(2), 2), T), Cc = M.sub(one, t2); let w = new Map();
    for (const [k, z] of m) { const e = k.split(",").map(Number); w = M.add(w, M.mul(M.c(z, 2), M.mul(M.mul(M.pow(Ss, e[0], 2), M.pow(Cc, e[1], 2)), M.pow(D2, tot - e[0] - e[1], 2)))); }
    const p = P.trim(M.uni(w, 0)); if (P.deg(p) < 1) return false; const r = polyRoots(p); how.push(["h", r]);
    let atPi = 0; for (const [k, z] of m) { const e = k.split(",").map(Number); if (!e[0]) atPi += qnum(z) * (e[1] % 2 ? -1 : 1); } if (Math.abs(atPi) < 1e-12) put({ s: PI, num: Math.PI, tex: "\\pi", txt: "π" }, 2, ["h", null]);
    for (const x of r.roots) { const a = ang(x, "t"); put(a.s ? { s: S.scale(a.s, q(2)), num: 2 * a.num, tex: S.tex(S.scale(a.s, q(2))), txt: S.txt(S.scale(a.s, q(2))) } : { s: null, num: 2 * a.num, tex: "2" + a.tex, txt: "2" + a.txt, exact: a.exact }, 2, ["h", x]); }
    return true;
  };
  if (!nu.size) return null; ok = part(nu); if (!ok) return null;
  // u = k*v + c  ->  v, and drop families where the original is undefined
  const k = kmin, out = [], lead = c0;
  for (const f of fam) {
    const cs = exact(lead), T = qdiv([BigInt(f.period), 1n], k); let val;
    if (f.a.s && cs) { const e = S.scale(S.sub(f.a.s, cs), qdiv(Q1, k)); let r = e; const m = r.size <= 1 && (r.has("1|1") || !r.size) ? r.get("1|1") || Q0 : null; // main value in (-T/2, T/2]
      if (m) { let z = m; const half = qdiv(T, [2n, 1n]); let g2 = 0; while (qcmp(z, half) > 0 && g2++ < 99) z = qsub(z, T); while (qcmp(z, qneg(half)) <= 0 && g2++ < 99) z = qadd(z, T); r = S.scale(S.pi(), z); } val = V.surd(r); }
    else { const nm = (f.a.num - num(lead)) / qnum(k), kk = qeq(k, Q1), w = [f.a.tex + (isN(lead, 0) ? "" : " - \\left(" + show(lead) + "\\right)"), f.a.txt + (isN(lead, 0) ? "" : " - (" + show(lead, false) + ")")]; val = V.nested(nm, kk ? w[0] : "\\frac{" + w[0] + "}{" + qtex(k) + "}", kk ? w[1] : "(" + w[1] + ")/" + (qint(k) ? qtxt(k) : "(" + qtxt(k) + ")")); }
    const Tn = qnum(T) * Math.PI, good = [0, 1, 2, -1].map(i => residual(h, { [v]: val.num + i * Tn }) < 1e-7);
    if (good.every(Boolean)) out.push({ v: val, T }); else if (good.some(Boolean)) return null;
  }
  // merge equal families and pairs that differ by half a period
  const list = []; for (const f of out) if (!list.some(g2 => qeq(g2.T, f.T) && Math.abs(((g2.v.num - f.v.num) / (qnum(f.T) * Math.PI)) - Math.round((g2.v.num - f.v.num) / (qnum(f.T) * Math.PI))) < 1e-9)) list.push(f);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (qeq(list[i].T, list[j].T)) { const d = Math.abs(list[i].v.num - list[j].v.num) / (qnum(list[i].T) * Math.PI); if (Math.abs(d - Math.round(d - .5) - .5) < 1e-9) { list[i] = { v: list[i].v.num >= 0 && (list[j].v.num < 0 || list[i].v.num <= list[j].v.num) ? list[i].v : list[j].v, T: qdiv(list[i].T, [2n, 1n]) }; list.splice(j, 1); j = i; } }
  const cover = list.filter((f, i) => !list.some((g2, j) => j !== i && qcmp(g2.T, f.T) < 0 && qint(qdiv(f.T, g2.T)) && Math.abs(((f.v.num - g2.v.num) / (qnum(g2.T) * Math.PI)) - Math.round((f.v.num - g2.v.num) / (qnum(g2.T) * Math.PI))) < 1e-9));
  cover.sort((a, b) => a.v.num - b.v.num);
  return { kind: cover.length ? "family" : "none", method: "trigonometric", families: cover, how, angle: { k, c: lead }, roots: [], rejected: [], complete: true };
}
export function familyIn(fams, lo, hi, openLo, openHi) { // members of the families inside an interval
  const o = []; for (const f of fams) { const T = qnum(f.T) * Math.PI; for (let i = Math.ceil((lo - f.v.num) / T - 1e-9); f.v.num + i * T <= hi + 1e-9 && o.length < 200; i++) { const x = f.v.num + i * T; if ((openLo && x <= lo + 1e-9) || (openHi && x >= hi - 1e-9)) continue; const add1 = qmul(f.T, [BigInt(i), 1n]); o.push(f.v.s ? V.surd(S.add(f.v.s, S.scale(S.pi(), add1))) : i ? V.nested(x, f.v.tex + " + " + S.tex(S.scale(S.pi(), add1)), f.v.txt + " + " + S.txt(S.scale(S.pi(), add1))) : f.v); } } return uniq(o);
}

/* last resort: a numerical search. It is labelled as such and never called complete. */
function numeric(h, v) {
  const f = x => num(h, { [v]: x }), roots = [], bis = (a, b) => { let fa = f(a); for (let i = 0; i < 90; i++) { const m = (a + b) / 2, fm = f(m); if (!Number.isFinite(fm)) return null; if (fm === 0) return m; if (fa * fm < 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; };
  const grid = []; for (let i = -4000; i <= 4000; i++) grid.push(i / 200); for (let e = 20; e <= 1000; e *= 1.01) grid.push(e, -e); for (let e = 1e-6; e < .01; e *= 1.6) grid.push(e, -e); grid.sort((a, b) => a - b);
  let px = null, pv = NaN; for (const x of grid) { const y = f(x); if (y === 0) roots.push(x); else if (Number.isFinite(y) && Number.isFinite(pv) && pv * y < 0) { const r = bis(px, x); if (r !== null && residual(h, { [v]: r }) < 1e-8) roots.push(r); } px = x; pv = y; }
  const l = uniq(roots.map(r => { const n = Math.round(r); return Math.abs(n - r) < 1e-11 && check(h, v, V.q(q(n))) ? Object.assign(V.q(q(n)), { check: "exact" }) : Object.assign(V.approx(r), { check: "numeric" }); }));
  return { kind: l.length ? "finite" : "unknown", method: "numeric", roots: l.slice(0, 40), rejected: [], complete: false, range: [-1000, 1000] };
}

/* ---------- systems ---------- */
export function linearSystem(rows, names) { // rows: [coefficients..., constant] meaning sum = constant
  const m = rows.map(r => r.slice()), n = names.length, piv = [], steps = []; let r = 0;
  for (let c = 0; c < n && r < m.length; c++) {
    const k = m.findIndex((row, i) => i >= r && row[c][0]); if (k < 0) continue; [m[r], m[k]] = [m[k], m[r]];
    const d = m[r][c]; m[r] = m[r].map(x => qdiv(x, d));
    m.forEach((row, i) => { if (i !== r && row[c][0]) { const f = row[c]; m[i] = row.map((x, j) => qsub(x, qmul(f, m[r][j]))); } });
    piv.push(c); steps.push(m.map(x => x.slice())); r++;
  }
  if (m.slice(r).some(row => row[n][0])) return { kind: "none", steps };
  if (piv.length < n) { const free = names.map((_, i) => i).filter(i => !piv.includes(i)); return { kind: "infinite", steps, free: free.map(i => names[i]), expr: piv.map((c, i) => ({ name: names[c], e: simp({ t: "+", a: [N(m[i][n]), ...free.map(f => mul(N(qneg(m[i][f])), X(names[f])))] }) })) }; }
  return { kind: "finite", linear: true, steps, sols: [Object.fromEntries(names.map((nm, i) => [nm, V.q(m[i][n])]))], complete: true };
}
export function solveSystem(eqs, names) { // eqs: [lhs, rhs]
  const hs = eqs.map(([a, b]) => simp(sub(a, b))), n = names.length, polys = [];
  for (const h of hs) { const [a] = ratio(h, names); polys.push(a); }
  const deg = p => Math.max(0, ...[...p.keys()].map(k => k.split(",").reduce((s, e) => s + +e, 0)));
  if (polys.every(p => deg(p) <= 1) && hs.every(h => names.every(v => { const p = toPoly(h, v); return true || p; })) && !eqs.some(([a, b]) => some(sub(a, b), x => x.t === "^" && x.e.t === "n" && x.e.v[0] < 0n && vars(x.b).size))) {
    const rows = polys.map(p => [...names.map((_, i) => p.get(names.map((_, j) => +(i === j)).join()) || Q0), qneg(p.get(names.map(() => 0).join()) || Q0)]);
    return Object.assign({ method: "linear", rows }, linearSystem(rows, names));
  }
  if (n !== 2 || polys.length !== 2) return null;
  // substitution when possible, otherwise a resultant; both keep every solution
  let best = null; polys.forEach((p, i) => [1, 0].forEach(j => { const c = M.split(p, j); if (c.length === 2 && c[1].size === 1 && /^[0,]*$/.test([...c[1].keys()][0]) && !best) best = { i, j, c }; }));
  const sols = []; let res, elim, how;
  if (best) { const { i, j, c } = best, k = [...c[1].values()][0], e = M.neg(M.mul(c[0], M.c(qdiv(Q1, k), 2))); let r = new Map(); M.split(polys[1 - i], j).forEach((q1, d) => { r = M.add(r, M.mul(q1, M.pow(e, d, 2))); }); res = P.trim(M.uni(r, 1 - j)); elim = j; how = { type: "substitution", name: names[j], e: fromUni(M.uni(e, 1 - j), names[1 - j]) }; }
  else { elim = 1; const A = M.split(polys[0], 1), B = M.split(polys[1], 1), a = A.length - 1, b = B.length - 1; if (a < 1 && b < 1) return null; if (a + b > 7) return null; const mat = Array.from({ length: a + b }, () => Array.from({ length: a + b }, () => new Map())); for (let i = 0; i < b; i++) A.forEach((c, d) => { mat[i][i + a - d] = c; }); for (let i = 0; i < a; i++) B.forEach((c, d) => { mat[b + i][i + b - d] = c; }); res = P.trim(M.uni(det(mat, 2), 0)); how = { type: "resultant", name: names[1] }; }
  if (P.deg(res) < 0) return null; const keep = 1 - elim, r = P.deg(res) === 0 ? { roots: [], parts: [] } : polyRoots(res); let exactAll = true;
  for (const x of r.roots) {
    let ys = [];
    if (how.type === "substitution") { const p = toPoly(how.e, names[keep]); ys = [x.s ? V.surd(P.atS(p, x.s)) : V.approx(P.atN(p, x.num))]; }
    else for (const p of polys) { // coefficients in y at this x
      const co = M.split(p, elim).map(c => P.trim(M.uni(c, keep))), cs = x.s && co.map(c => P.atS(c, x.s)); if (cs) { while (cs.length && !cs.at(-1).size) cs.pop(); if (cs.length === 2) { const d = S.div(S.neg(cs[0]), cs[1]); if (d) ys.push(V.surd(d)); continue; } if (cs.length === 3) { const D = S.sub(S.mul(cs[1], cs[1]), S.scale(S.mul(cs[0], cs[2]), q(4))), i2 = S.inv(S.scale(cs[2], q(2))); if (S.num(D) < -1e-12) continue; const rt = S.sqrt(D); if (rt && i2) { for (const s of [1, -1]) ys.push(V.surd(S.mul(S.add(S.neg(cs[1]), s > 0 ? rt : S.neg(rt)), i2))); continue; } } if (cs.every(c => S.rational(c)) && cs.length > 1) { ys.push(...polyRoots(cs.map(S.rational)).roots); continue; } }
      const cn = co.map(c => P.atN(c, x.num)); ys.push(...realRootsN(cn).map(z => V.approx(z, 9)));
    }
    for (const y of uniq(ys)) { const env = { [names[keep]]: x, [names[elim]]: y }, bothS = x.s && y.s; let good; if (bothS) { try { good = eqs.every(([a, b]) => { const e = exact(sub(a, b), { [names[0]]: env[names[0]].s, [names[1]]: env[names[1]].s }); return e ? e.size === 0 : residual(sub(a, b), { [names[0]]: env[names[0]].num, [names[1]]: env[names[1]].num }) < 1e-9; }); } catch { good = false; } } else { exactAll = false; good = eqs.every(([a, b]) => residual(sub(a, b), { [names[0]]: env[names[0]].num, [names[1]]: env[names[1]].num }) < 1e-6); } if (good && !sols.some(z => names.every(m => V.same(z[m], env[m])))) sols.push(env); }
  }
  sols.sort((a, b) => a[names[0]].num - b[names[0]].num || a[names[1]].num - b[names[1]].num);
  return { kind: sols.length ? "finite" : "none", method: how.type, how, res, resVar: names[keep], parts: r.parts, sols, complete: true, exactAll };
}
const fromUni = (p, v) => simp({ t: "+", a: [N(0), ...p.map((c, i) => mul(N(c), pow(X(v), N(i))))] });
function realRootsN(c) { while (c.length > 1 && Math.abs(c.at(-1)) < 1e-12) c.pop(); if (c.length < 2) return []; if (c.length === 2) return [-c[0] / c[1]]; if (c.length === 3) { const D = c[1] * c[1] - 4 * c[0] * c[2]; return D < -1e-9 ? [] : [1, -1].map(s => (-c[1] + s * Math.sqrt(Math.max(0, D))) / (2 * c[2])); } try { return polyRoots(c.map(qfrom)).roots.map(r => r.num); } catch { return []; } }

/* ---------- inequalities: exact critical points, then a sign test in every gap ---------- */
const OPS = { "<": (a) => a < 0, "<=": a => a <= 0, ">": a => a > 0, ">=": a => a >= 0, "=": a => a === 0, "!=": a => a !== 0 };
export function solveInequality(conds, v) { // conds: [{l, op, r}] joined by "and"
  const crit = [], methods = new Set(); let complete = true;
  const note = e => { if (!has(e, v)) return; const r = solveOne(e, N(0), v); if (r.kind === "family" || r.kind === "unknown" || !r.complete) complete = false; if (r.kind === "family") throw Error("periodic"); crit.push(...r.roots, ...(r.rejected || []).filter(x => !x.isT)); if (r.method) methods.add(r.method); };
  for (const { l, r } of conds) {
    const h = sub(l, r); note(h);
    map(h, x => { if (x.t === "^" && x.e.t === "n" && has(x.b, v) && (x.e.v[0] < 0n || x.e.v[1] % 2n === 0n)) note(x.b); if (x.t === "f" && (x.n === "ln" || x.n === "log")) { note(x.a); if (x.base && has(x.base, v)) { note(x.base); note(sub(x.base, N(1))); } } if (x.t === "f" && x.n === "tan") complete = false; if (x.t === "f" && (x.n === "asin" || x.n === "acos")) { note(sub(x.a, N(1))); note(add(x.a, N(1))); } });
  }
  const pts = uniq(crit), test = x => conds.every(({ l, op, r }) => { const y = num(sub(l, r), { [v]: x }); return Number.isFinite(y) && defined(l, { [v]: x }) && defined(r, { [v]: x }) && OPS[op](y); });
  const at = p => conds.every(({ l, op, r }) => { const h = sub(l, r); let z; if (p.s) try { const e = exact(h, { [v]: p.s }); if (e) z = e.size ? S.num(e) : 0; } catch { return false; } if (z === undefined) { const c = check(h, v, p); if (c) z = 0; else { z = num(h, { [v]: p.num }); if (!Number.isFinite(z)) return false; } } return OPS[op](z); });
  const probe = i => { if (!pts.length) return 0; if (i === 0) return pts[0].num - Math.max(1, Math.abs(pts[0].num)); if (i === pts.length) return pts.at(-1).num + Math.max(1, Math.abs(pts.at(-1).num)); return (pts[i - 1].num + pts[i].num) / 2; };
  const gap = Array.from({ length: pts.length + 1 }, (_, i) => { // a second sample guards against a point where the sign test is unlucky
    const x = probe(i), a = test(x); return a; }), dot = pts.map(at), out = []; let cur = null;
  for (let i = 0; i <= pts.length; i++) {
    if (gap[i]) cur ||= { lo: i ? pts[i - 1] : null, loIn: i ? dot[i - 1] : false };
    if (i < pts.length) { if (cur && !(dot[i] && gap[i + 1])) { if (gap[i]) { out.push(Object.assign(cur, { hi: pts[i], hiIn: dot[i] })); cur = null; } } else if (!cur && dot[i] && !gap[i + 1]) out.push({ lo: pts[i], hi: pts[i], loIn: true, hiIn: true }); else if (!gap[i] && dot[i] && !gap[i + 1] && !cur) out.push({ lo: pts[i], hi: pts[i], loIn: true, hiIn: true }); }
    else if (cur) out.push(Object.assign(cur, { hi: null, hiIn: false }));
  }
  return { intervals: out, points: pts, signs: gap, probes: gap.map((_, i) => probe(i)), dot, complete, methods: [...methods] };
}
export function intervalsText(l, t) {
  if (!l.length) return t ? "\\varnothing" : "∅";
  return l.map(i => i.lo && i.hi && i.lo === i.hi ? (t ? "\\left\\{" + i.lo.tex + "\\right\\}" : "{" + i.lo.txt + "}") : (i.loIn ? "[" : "(") + (i.lo ? (t ? i.lo.tex : i.lo.txt) : t ? "-\\infty" : "-∞") + ";\\ ".replace(/\\ /, t ? "\\ " : " ") + (i.hi ? (t ? i.hi.tex : i.hi.txt) : t ? "+\\infty" : "+∞") + (i.hiIn ? "]" : ")")).join(t ? "\\cup " : " ∪ ");
}
