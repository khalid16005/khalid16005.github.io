// Kestrel V42 maths, part 4: integrals, limits and the study of a function. Every integral is differentiated back and compared.
import { q, Q0, Q1, qadd, qmul, qneg, qdiv, qsub, qnum, qeq, qint, S, V, P, factorPoly } from "./exact.mjs";
import { N, X, C, add, mul, pow, fn, neg, sub, div, simp, expand, vars, has, subst, map, some, num, exact, toPoly, fromPoly, tex, txt, isN, diff, key, show } from "./expr.mjs";
import { solveOne, solveInequality } from "./solve.mjs";

const HALF = N(q(1n, 2n));
const lin = (u, v) => { const p = toPoly(expand(u), v); return p && P.deg(p) === 1 ? p : null; };
const consts = (a, v) => { const f = a.t === "*" ? a.a : [a]; return [f.filter(x => !has(x, v)), f.filter(x => has(x, v))]; };
const prod = l => (l.length ? simp({ t: "*", a: l }) : N(1));

export function integrate(a, v, depth = 0) { // tree or null
  a = simp(a); if (depth > 7) return null;
  if (!has(a, v)) return simp(mul(a, X(v)));
  if (a.t === "+") { const r = a.a.map(x => integrate(x, v, depth)); return r.every(Boolean) ? simp({ t: "+", a: r }) : null; }
  const [c, f] = consts(a, v); if (c.length) { const r = integrate(prod(f), v, depth); return r && simp(mul(prod(c), r)); }
  // table with a linear argument
  const over = (u, F) => { const p = lin(u, v); return p && simp(div(F, N(p[1]))); };
  if (a.t === "v") return simp(div(pow(a, N(2)), N(2)));
  if (a.t === "^" && !has(a.e, v)) {
    const p = lin(a.b, v); if (p) return isN(a.e, -1) ? over(a.b, fn("ln", fn("abs", a.b))) : over(a.b, div(pow(a.b, add(a.e, N(1))), add(a.e, N(1))));
    if (a.b.t === "f" && a.e.t === "n") {
      const u = a.b.a, k = a.b.n;
      if (isN(a.e, -2) && k === "cos") return over(u, fn("tan", u)); if (isN(a.e, -2) && k === "sin") return over(u, neg(fn("cot", u)));
      if (isN(a.e, 2) && k === "sin") return integrate(add(HALF, mul(N(q(-1n, 2n)), fn("cos", mul(N(2), u)))), v, depth + 1);
      if (isN(a.e, 2) && k === "cos") return integrate(add(HALF, mul(HALF, fn("cos", mul(N(2), u)))), v, depth + 1);
      if (isN(a.e, 2) && k === "tan") return integrate(sub(pow(fn("cos", u), N(-2)), N(1)), v, depth + 1);
    }
    const w = toPoly(a.b, v); // 1/(ax^2+bx+c), 1/sqrt(...)
    if (w && P.deg(w) === 2 && isN(a.e, -1)) return quadInverse(w, v);
    if (w && P.deg(w) === 2 && qeq(a.e.t === "n" ? a.e.v : Q0, q(-1n, 2n)) && !w[1][0]) { const r = S.sqrtQ(w[0]), k = w[2][0] < 0n && w[0][0] > 0n && qdiv(qneg(w[2]), w[0]), s = k && S.rational(S.sqrtQ(k)); if (r && s) return simp(div(fn("asin", mul(N(s), X(v))), N(S.rational(S.sqrtQ(qneg(w[2]))) || Q1))).t && S.rational(S.sqrtQ(qneg(w[2]))) ? simp(div(fn("asin", mul(N(s), X(v))), N(S.rational(S.sqrtQ(qneg(w[2])))))) : null; if (w[2][0] > 0n && qeq(w[2], Q1)) return simp(fn("ln", fn("abs", add(X(v), a.b.t ? pow(a.b, HALF) : N(0))))); }
  }
  if (a.t === "^" && has(a.e, v) && !has(a.b, v)) { const r = over(a.e, a.b.t === "c" && a.b.n === "e" ? a : div(a, fn("ln", a.b))); if (r) return r; }
  if (a.t === "f") {
    const u = a.a, F = { sin: () => neg(fn("cos", u)), cos: () => fn("sin", u), tan: () => neg(fn("ln", fn("abs", fn("cos", u)))), cot: () => fn("ln", fn("abs", fn("sin", u))), sinh: () => fn("cosh", u), cosh: () => fn("sinh", u) }[a.n];
    if (F && lin(u, v)) return over(u, F());
    if (["ln", "log", "atan", "asin", "acos"].includes(a.n) && lin(u, v)) return parts(a, N(1), v, depth);
  }
  // rational functions
  const rat = rational(a, v); if (rat) { const r = rationalInt(rat, v); if (r) return r; }
  // substitution u = g(x)
  const fs = a.t === "*" ? a.a : [a], cand = [], seen = new Set(), put = x => { if (has(x, v) && x.t !== "v" && !seen.has(key(x))) { seen.add(key(x)); cand.push(x); } };
  map(a, x => { if (x.t === "f") { put(x); put(x.a); } if (x.t === "^") { put(x.b); if (has(x.e, v)) { put(x.e); put(x); } } if (x.t === "+") put(x); });
  for (const g of cand) {
    try { const d = diff(g, v); if (isN(d, 0)) continue; const rest = simp(div(a, d)); const w = map(rest, x => (key(x) === key(g) ? X("%u") : undefined)); let s = simp(w); if (has(s, v)) { const p = lin(g, v); if (p) s = simp(subst(s, v, div(sub(X("%u"), N(p[0])), N(p[1])))); else { const e = expand(rest), z = simp(map(e, x => (key(x) === key(g) ? X("%u") : undefined))); if (!has(z, v)) s = z; else { const gp = toPoly(g, v); if (gp && P.deg(gp) === 2 && !gp[1][0]) { s = simp(map(s, x => x.t === "^" && x.b.t === "v" && x.b.n === v && isN(x.e, 2) ? div(sub(X("%u"), N(gp[0])), N(gp[2])) : undefined)); } } } } if (has(s, v)) continue; if (lin(g, v) && key(simp(s)) === key(a)) continue; const r = integrate(s, "%u", depth + 1); if (r) return simp(subst(r, "%u", g)); } catch { /* try the next one */ }
  }
  if (a.t === "*") { // by parts
    const poly = fs.filter(x => toPoly(x, v)), other = fs.filter(x => !toPoly(x, v)), lg = fs.find(x => x.t === "f" && ["ln", "log", "atan"].includes(x.n)) || fs.find(x => x.t === "^" && x.b.t === "f" && x.b.n === "ln" && x.e.t === "n" && x.e.v[0] > 0n);
    if (lg) return parts(lg, prod(fs.filter(x => x !== lg)), v, depth);
    if (poly.length && other.length) return parts(prod(poly), prod(other), v, depth);
    // e^(ax) sin(bx), e^(ax) cos(bx)
    const e = fs.find(x => x.t === "^" && x.b.t === "c" && x.b.n === "e" && lin(x.e, v)), t = fs.find(x => x.t === "f" && (x.n === "sin" || x.n === "cos") && lin(x.a, v));
    if (e && t && fs.length === 2) { const m = N(lin(e.e, v)[1]), k = N(lin(t.a, v)[1]), D = add(pow(m, N(2)), pow(k, N(2))), o = fn(t.n === "sin" ? "cos" : "sin", t.a); return simp(div(mul(e, add(mul(m, t), mul(t.n === "sin" ? neg(k) : k, o))), D)); }
    const tr = fs.filter(x => x.t === "f" && (x.n === "sin" || x.n === "cos")); if (tr.length === 2 && fs.length === 2) { const [p1, q1] = tr, A = sub(p1.a, q1.a), B = add(p1.a, q1.a), F = p1.n === q1.n ? (p1.n === "sin" ? sub(fn("cos", expand(A)), fn("cos", expand(B))) : add(fn("cos", expand(A)), fn("cos", expand(B)))) : (() => { const s = p1.n === "sin" ? [p1, q1] : [q1, p1]; return add(fn("sin", expand(add(s[0].a, s[1].a))), fn("sin", expand(sub(s[0].a, s[1].a)))); })(); return integrate(mul(HALF, F), v, depth + 1); }
  }
  const e = expand(a); if (key(e) !== key(a) && e.t === "+") return integrate(e, v, depth + 1);
  return null;
}
function parts(u, dv, v, depth) { const w = integrate(dv, v, depth + 1); if (!w) return null; const r = integrate(simp(mul(w, diff(u, v))), v, depth + 1) || integrate(expand(mul(w, diff(u, v))), v, depth + 1); return r && simp(sub(mul(u, w), r)); }
function quadInverse(w, v) { // integral of 1/(a x^2 + b x + c)
  const [c, b, a] = w, D = qsub(qmul(b, b), qmul(q(4), qmul(a, c))), x = add(mul(N(qmul(q(2), a)), X(v)), N(b)); if (!D[0]) return simp(div(N(-2), x));
  if (D[0] < 0n) { const s = pow(N(qneg(D)), HALF); return simp(mul(N(2), div(fn("atan", div(x, s)), s))); }
  const s = pow(N(D), HALF); return simp(div(fn("ln", fn("abs", div(sub(x, s), add(x, s)))), s));
}
function rational(a, v) { let n = [Q1], d = [Q1]; for (const x of a.t === "*" ? a.a : [a]) { const p = toPoly(x, v); if (p) { n = P.mul(n, p); continue; } if (x.t === "^" && x.e.t === "n" && qint(x.e.v) && x.e.v[0] < 0n) { const w = toPoly(x.b, v); if (!w || x.e.v[0] < -8n) return null; d = P.mul(d, P.pow(w, Number(-x.e.v[0]))); } else return null; } return P.deg(d) > 0 ? [n, d] : null; }
function rationalInt([n, d], v) { // partial fractions over the rationals: linear powers and simple quadratics
  const g = P.gcd(n, d); if (P.deg(g) > 0) { n = P.divmod(n, g)[0]; d = P.divmod(d, g)[0]; } const [Z, r] = P.divmod(n, d), out = [integrate(fromPoly(Z, v), v)]; if (P.deg(r) < 0) return out[0]; if (P.deg(d) === 0) return simp({ t: "+", a: [out[0], integrate(fromPoly(P.scale(r, qdiv(Q1, d[0])), v), v)] });
  const { unit, factors } = factorPoly(d), un = []; for (const { f, m } of factors) { const k = f.length - 1; if (k > 2 || (k === 2 && m > 1)) return null; for (let i = 1; i <= m; i++) for (let j = 0; j < k; j++) un.push({ f: P.q(f), i, j }); }
  // solve for the unknown numerators by comparing coefficients
  const D = P.scale(d, qdiv(Q1, unit)), size = P.deg(d), rows = Array.from({ length: size }, () => Array(size + 1).fill(Q0)); un.forEach((u, c) => { const base = P.mul(P.divmod(D, P.pow(u.f, u.i))[0], u.j ? P.x() : [Q1]); base.forEach((x, i) => { if (i < size) rows[i][c] = x; }); }); P.scale(r, qdiv(Q1, unit)).forEach((x, i) => { rows[i][size] = x; });
  for (let c = 0; c < size; c++) { const k = rows.findIndex((w, i) => i >= c && w[c][0]); if (k < 0) return null; [rows[c], rows[k]] = [rows[k], rows[c]]; const t = rows[c][c]; rows[c] = rows[c].map(x => qdiv(x, t)); rows.forEach((w, i) => { if (i !== c && w[c][0]) { const z = w[c]; rows[i] = w.map((x, j) => qsub(x, qmul(z, rows[c][j]))); } }); }
  const val = rows.map(w => w[size]);
  un.forEach((u, c) => { if (P.deg(u.f) === 1) { const k = val[c]; if (!k[0]) return; const L = fromPoly(u.f, v); out.push(u.i === 1 ? mul(N(qdiv(k, u.f[1])), fn("ln", fn("abs", L))) : mul(N(qdiv(k, qmul(u.f[1], q(1 - u.i)))), pow(L, N(1 - u.i)))); } else if (u.j === 0) { const B = val[c], A = val[c + 1], a2 = u.f[2], b2 = u.f[1], h = qdiv(A, qmul(q(2), a2)); if (A[0]) out.push(mul(N(h), fn("ln", fn("abs", fromPoly(u.f, v))))); const rest = qsub(B, qmul(h, b2)); if (rest[0]) out.push(mul(N(rest), quadInverse(u.f, v))); } });
  return simp({ t: "+", a: out.map(o => o || N(0)) });
}
// Differentiates the answer and compares it with the question at many points.
export function checkIntegral(F, f, v) { let ok = 0; const d = diff(F, v); for (const x of [.137, .41, .73, 1.19, 1.77, 2.31, 3.3, -.23, -.61, -1.37, -2.2, 5.1]) { const a = num(d, { [v]: x }), b = num(f, { [v]: x }); if (!Number.isFinite(a) || !Number.isFinite(b)) continue; if (Math.abs(a - b) > 1e-7 * Math.max(1, Math.abs(b))) return false; ok++; } return ok >= 3; }

export function quad(f, a, b) { // adaptive Gauss-Kronrod style check value (composite Gauss-Legendre)
  const X8 = [.1834346424956498, .525532409916329, .7966664774136267, .9602898564975363], W8 = [.362683783378362, .3137066458778873, .2223810344533745, .1012285362903763], g = (l, h) => { const m = (l + h) / 2, r = (h - l) / 2; let s = 0; for (let i = 0; i < 4; i++) s += W8[i] * (f(m + r * X8[i]) + f(m - r * X8[i])); return s * r; };
  const go = (l, h, w, d) => { const m = (l + h) / 2, a1 = g(l, m), b1 = g(m, h); return d > 22 || Math.abs(a1 + b1 - w) < 1e-12 * Math.max(1, Math.abs(w)) ? a1 + b1 : go(l, m, a1, d + 1) + go(m, h, b1, d + 1); }; return go(a, b, g(a, b), 0);
}
export function definite(f, v, lo, hi) {
  const F = integrate(f, v), a = num(lo), b = num(hi), cheap = Number.isFinite(a) && Number.isFinite(b); let bad = false;
  if (cheap) for (let i = 0; i <= 400; i++) { const y = num(f, { [v]: a + (b - a) * (i + .37) / 401 }); if (!Number.isFinite(y)) bad = true; }
  if (bad) return { bad: true };
  if (cheap && some(f, x => x.t === "^" && x.e.t === "n" && x.e.v[0] < 0n && has(x.b, v))) { // a pole inside the interval
    let pole = false; map(f, x => { if (x.t === "^" && x.e.t === "n" && x.e.v[0] < 0n && has(x.b, v)) { const r = solveOne(x.b, N(0), v); if (r.roots.some(z => z.num >= Math.min(a, b) - 1e-9 && z.num <= Math.max(a, b) + 1e-9)) pole = true; } }); if (pole) return { bad: true };
  }
  const nv = cheap ? quad(x => num(f, { [v]: x }), a, b) : NaN; if (!F || !checkIntegral(F, f, v)) return cheap && Number.isFinite(nv) ? { F: null, value: V.approx(nv, 9), numeric: true } : null;
  if (!cheap) return { F, value: null };
  const e = simp(sub(subst(F, v, hi), subst(F, v, lo))), s = exact(e), val = s ? V.surd(s) : V.nested(num(e), tex(e), txt(e));
  if (Math.abs(val.num - nv) > 1e-6 * Math.max(1, Math.abs(nv))) return { F: null, value: V.approx(nv, 9), numeric: true };
  return { F, value: val, at: [simp(subst(F, v, hi)), simp(subst(F, v, lo))] };
}

/* limits: substitution, rational functions, L'Hopital, then a numeric cross-check */
export function limit(f, v, to, side = 0) {
  f = simp(f); const inf = to.t === "c" && to.n === "inf", ninf = !inf && some(to, x => x.t === "c" && x.n === "inf"), L = inf || ninf ? null : to, a = L ? num(L) : 0;
  const near = s => { const l = []; for (let k = 2; k <= 6; k++) { const y = num(f, { [v]: inf ? 10 ** (k / 1) : ninf ? -(10 ** k) : a + s * 10 ** -k }); if (Number.isFinite(y)) l.push(y); } return l; };
  const est = s => { const l = near(s); if (l.length < 3) return NaN; const [x, y, z] = l.slice(-3); if (Math.abs(z) > 1e3 && Math.abs(z) > 3 * Math.abs(y) && Math.abs(y) > 1.5 * Math.abs(x)) return Math.sign(z) * Infinity; if (Math.abs(z) > 50 && Math.abs(z) - Math.abs(y) > 1 && Math.abs(y) - Math.abs(x) > 1) return Math.sign(z) * Infinity; return z; };
  const numeric = inf || ninf ? est(1) : side ? est(side) : (() => { const [p1, m1] = [est(1), est(-1)]; return p1 === m1 || Math.abs(p1 - m1) < 1e-3 * Math.max(1, Math.abs(p1)) ? p1 : { l: m1, r: p1 }; })();
  if (typeof numeric === "object") return { none: true, left: numeric.l, right: numeric.r };
  const ok = val => Math.abs(val.num - numeric) <= 2e-3 * Math.max(1, Math.abs(numeric)) || !Number.isFinite(numeric) && val.num === numeric, INF = s => ({ num: s * Infinity, tex: (s < 0 ? "-" : "+") + "\\infty", txt: s < 0 ? "-∞" : "+∞", exact: true });
  if (L) try { const y = num(f, { [v]: a }), e = exact(simp(subst(f, v, L))); if (e && Number.isFinite(y) && ok(V.surd(e))) return { value: V.surd(e), how: "substitution" }; if (!e && Number.isFinite(y) && ok({ num: y })) { const z = simp(subst(f, v, L)); return { value: V.nested(y, tex(z), txt(z)), how: "substitution" }; } } catch { /* 0/0 */ }
  if (numeric === Infinity || numeric === -Infinity) return { value: INF(Math.sign(numeric)), how: "unbounded" };
  // number the limit e^k
  if (f.t === "^" && has(f.b, v) && has(f.e, v)) { const k = limit(simp(mul(f.e, fn("ln", f.b))), v, to, side); if (k && k.value && k.value.exact && Number.isFinite(k.value.num)) { const r = k.value.s && S.rational(k.value.s), t = r ? simp(pow(C("e"), N(r))) : null; const val = t ? (r[0] ? V.nested(Math.exp(k.value.num), tex(t), txt(t)) : V.q(Q1)) : V.nested(Math.exp(k.value.num), "e^{" + k.value.tex + "}", "e^(" + k.value.txt + ")"); if (ok(val)) return { value: val, how: "exponent" }; } }
  let n = [], d = []; for (const x of f.t === "*" ? f.a : [f]) x.t === "^" && x.e.t === "n" && x.e.v[0] < 0n ? d.push(simp(pow(x.b, N(qneg(x.e.v))))) : n.push(x);
  if (f.t === "+") { // common denominator
    const parts0 = f.a.map(x => { const u = [], w = []; for (const y of x.t === "*" ? x.a : [x]) y.t === "^" && y.e.t === "n" && y.e.v[0] < 0n ? w.push(simp(pow(y.b, N(qneg(y.e.v))))) : u.push(y); return [prod(u), prod(w)]; }); const D = prod(parts0.map(p => p[1])); if (!isN(D, 1)) { n = [simp({ t: "+", a: parts0.map(([u], i) => mul(u, prod(parts0.filter((_, j) => j !== i).map(p => p[1])))) })]; d = [D]; }
    else if (f.a.length === 2 && some(f, x => x.t === "^" && x.e.t === "n" && x.e.v[1] === 2n)) { const [u, w] = f.a; n = [expand(sub(pow(u, N(2)), pow(w, N(2))))]; d = [simp(sub(u, w))]; }
  }
  const nn = prod(n), dd = prod(d), pn = toPoly(expand(nn), v), pd = toPoly(expand(dd), v);
  if (pn && pd) {
    if (!L) { const k = P.deg(pn) - P.deg(pd); if (k < 0) return { value: V.q(Q0), how: "degree" }; if (k === 0) return { value: V.q(qdiv(pn.at(-1), pd.at(-1))), how: "degree", lead: [pn.at(-1), pd.at(-1)] }; }
    else { const g = P.gcd(pn, pd); if (P.deg(g) > 0) { const r = simp(div(fromPoly(P.divmod(pn, g)[0], v), fromPoly(P.divmod(pd, g)[0], v))); const e = exact(simp(subst(r, v, L))); if (e && ok(V.surd(e))) return { value: V.surd(e), how: "cancel", reduced: r, factor: fromPoly(g, v) }; } }
  }
  let A = nn, B = dd; const steps = []; if (!isN(dd, 1) && L) for (let i = 0; i < 5; i++) { try { A = diff(A, v); B = diff(B, v); steps.push([A, B]); const y = num(B, { [v]: a }), x = num(A, { [v]: a }); if (Number.isFinite(x) && Number.isFinite(y) && Math.abs(y) > 1e-12) { const z = simp(div(subst(A, v, L), subst(B, v, L))), e = exact(z), val = e ? V.surd(e) : V.nested(num(z), tex(z), txt(z)); if (ok(val)) return { value: val, how: "lhopital", steps }; break; } if (!(Math.abs(x) < 1e-12)) break; } catch { break; } }
  if (!L && !/%t/.test(v)) try { const r = limit(simp(subst(f, v, pow(X("%t"), N(-1)))), "%t", N(0), inf ? 1 : -1); if (r && r.value && r.value.exact && r.how !== "numeric") return { value: r.value, how: "reciprocal" }; } catch { /* numeric below */ }
  if (!L && Number.isFinite(numeric)) { const big = inf ? 1e8 : -1e8, y = num(f, { [v]: big }); for (const [n1, d1] of [[0, 1], [1, 1], [-1, 1], [1, 2], [-1, 2], [2, 1], [-2, 1], [3, 1], [3, 2], [-3, 2], [1, 3], [4, 1], [5, 1], [5, 2]]) if (Math.abs(y - n1 / d1) < 1e-6 || Math.abs(numeric - n1 / d1) < 1e-7) return { value: V.approx(n1 / d1), how: "numeric" }; }
  return Number.isFinite(numeric) ? { value: V.approx(numeric, 6), how: "numeric" } : null;
}

export function study(f, v, dom) { // monotonic intervals and extrema; dom = {lo, hi} values for the closed-interval version
  const d = simp(diff(f, v)), z = solveOne(d, N(0), v); if (z.kind !== "all" && !z.complete) return null; if (z.kind === "family") return null;
  const at = p => { const e = p.s && (() => { try { return exact(f, { [v]: p.s }); } catch { return null; } })(); if (e) return V.surd(e); const y = num(f, { [v]: p.num }); if (!Number.isFinite(y)) return null; if (p.exact && !p.s) return V.approx(y); const ex = p.s && S.rational(p.s); if (ex) { const w = simp(subst(f, v, N(ex))); return V.nested(y, tex(w), txt(w)); } return V.approx(y); };
  const crit = z.roots; if (dom) { const pts = [dom.lo, ...crit.filter(r => r.num > dom.lo.num + 1e-12 && r.num < dom.hi.num - 1e-12), dom.hi].map(p => ({ x: p, y: at(p) })); if (pts.some(p => !p.y)) return null; const s = pts.slice().sort((a, b) => a.y.num - b.y.num); return { d, crit, pts, min: s[0], max: s.at(-1) }; }
  const sg = (x, dir) => { const h = 1e-4 * Math.max(1, Math.abs(x)); return Math.sign(num(d, { [v]: x + dir * h })); }, ext = crit.map(p => { const l = sg(p.num, -1), r = sg(p.num, 1); return { x: p, y: at(p), type: l > 0 && r < 0 ? "max" : l < 0 && r > 0 ? "min" : "none" }; });
  let up = null, dn = null; try { up = solveInequality([{ l: d, op: ">", r: N(0) }], v); dn = solveInequality([{ l: d, op: "<", r: N(0) }], v); } catch { /* intervals stay out */ }
  return { d, crit, ext, up: up && up.complete ? up.intervals : null, down: dn && dn.complete ? dn.intervals : null };
}
export { show };
