// Kestrel V42 maths, part 2: expressions. Text or LaTeX -> tree -> simplify, print, evaluate, differentiate.
import { q, Q0, Q1, qadd, qmul, qneg, qdiv, qsub, qpow, qnum, qparse, qeq, qtex, qtxt, qroot, qint, S, P, gcd, pullPower } from "./exact.mjs";

export const FUN = ["arcsin", "arccos", "arctan", "arcctg", "arctg", "asin", "acos", "atan", "sinh", "cosh", "tanh", "sin", "cos", "tan", "cot", "sec", "csc", "ctg", "tg", "sqrt", "cbrt", "log", "ln", "lg", "exp", "abs"];
const ALIAS = { tg: "tan", ctg: "cot", arctg: "atan", arcsin: "asin", arccos: "acos", arctan: "atan", lg: "log" };
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", SUB = "₀₁₂₃₄₅₆₇₈₉";

export const N = v => ({ t: "n", v: Array.isArray(v) ? v : q(v) });
export const X = n => ({ t: "v", n });
export const C = n => ({ t: "c", n });
export const add = (...a) => ({ t: "+", a });
export const mul = (...a) => ({ t: "*", a });
export const pow = (b, e) => ({ t: "^", b, e });
export const fn = (n, a, base) => ({ t: "f", n, a, ...(base ? { base } : {}) });
export const neg = a => mul(N(-1), a);
export const sub = (a, b) => add(a, neg(b));
export const div = (a, b) => mul(a, pow(b, N(-1)));

export function clean(s) {
  s = String(s).normalize("NFC")
    .replace(/[−–—‒]/g, "-").replace(/[×·∙⋅∗]/g, "*").replace(/[÷∶]/g, "/").replace(/⁄/g, "/")
    .replace(/½/g, "(1/2)").replace(/⅓/g, "(1/3)").replace(/⅔/g, "(2/3)").replace(/¼/g, "(1/4)").replace(/¾/g, "(3/4)")
    .replace(/[≤⩽]|\\leq?(?![a-z])/g, "<=").replace(/[≥⩾]|\\geq?(?![a-z])/g, ">=").replace(/≠|\\neq?(?![a-z])/g, "!=").replace(/∞|\\infty/g, "inf")
    .replace(/\\(?:left|right|displaystyle|limits|,|;|!|quad|qquad)/g, " ").replace(/\\(?:cdot|times)/g, "*").replace(/\\div/g, "/").replace(/\\pi|π/g, " pi ").replace(/°|\\degree|\^\s*\\circ|\^\{\s*\\circ\s*\}/g, "° ")
    .replace(/\\(?:mathrm|operatorname|text)\s*\{([^{}]*)\}/g, "$1").replace(/\$\$?|\\\[|\\\]|\\\(|\\\)/g, " ").replace(/\u00a0|\u2009|\u202f/g, " ");
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => "^(" + [...m].map(c => (c === "⁻" ? "-" : SUP.indexOf(c))).join("") + ")").replace(/[₀-₉]+/g, m => "_" + [...m].map(c => SUB.indexOf(c)).join(""));
  // \frac{a}{b}, \sqrt[n]{a}: innermost first
  for (let i = 0; i < 60; i++) {
    const t = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/, "(($1)/($2))").replace(/\\sqrt\s*\[([^\][]*)\]\s*\{([^{}]*)\}/, "(($2)^(1/($1)))").replace(/\\sqrt\s*\{([^{}]*)\}/, "sqrt($1)").replace(/([\^_])\s*\{([^{}]*)\}/, "$1($2)").replace(/\\(sin|cos|tan|tg|ctg|cot|sec|csc|ln|lg|log|exp|arcsin|arccos|arctan|arctg)(?![a-z])/, " $1 ");
    if (t === s) break; s = t;
  }
  return s.replace(/[{\[]/g, c => (c === "{" ? "(" : c)).replace(/\}/g, ")").replace(/\\(?=[a-z])/g, "");
}

function tokens(src) {
  const t = []; let i = 0;
  const names = [...FUN, "inf", "pi"].sort((a, b) => b.length - a.length);
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = src.slice(i).match(/^(?:\d+(?:[.,]\d+)?|\.\d+)/);
    if (num) { t.push({ k: "n", v: num[0] }); i += num[0].length; continue; }
    if (/[a-zа-я]/i.test(c)) {
      const rest = src.slice(i), low = rest.toLowerCase(), f = names.find(n => low.startsWith(n) && !(n.length < 3 && /^[a-z]/.test(low.slice(n.length)) && n !== "pi" && n !== "ln" && n !== "lg" && n !== "tg"));
      if (f) { t.push(f === "pi" ? { k: "c", v: "pi" } : f === "inf" ? { k: "c", v: "inf" } : { k: "f", v: ALIAS[f] || f, lg: f === "lg" }); i += f.length; continue; }
      if (/[а-я]/i.test(c)) throw Error("letter");
      if (c === "e" || c === "E") { t.push({ k: "c", v: "e" }); i++; continue; }
      let v = c; i++; const sb = src.slice(i).match(/^_\(?(\w+)\)?/); if (sb) { v += "_" + sb[1]; i += sb[0].length; }
      t.push({ k: "v", v }); continue;
    }
    if (c === "√") { t.push({ k: "f", v: "sqrt" }); i++; continue; }
    if (c === "∛") { t.push({ k: "f", v: "cbrt" }); i++; continue; }
    if (src.slice(i, i + 2) === "**") { t.push({ k: "^" }); i += 2; continue; }
    if ("+-*/^()|!%°_,".includes(c)) { t.push({ k: c }); i++; continue; }
    throw Error("symbol " + c);
  }
  return t;
}
export function parse(src) {
  if (src.length > 1200) throw Error("too long");
  const t = tokens(src); let p = 0, bars = 0, depth = 0;
  if (!t.length) throw Error("empty");
  const pk = k => t[p] && t[p].k === k, eat = k => (pk(k) ? (p++, true) : false);
  const startsAtom = () => t[p] && (["n", "v", "c", "f", "("].includes(t[p].k) || (pk("|") && !bars));
  function atom() {
    const x = t[p++]; if (!x) throw Error("end"); if (++depth > 400) throw Error("too deep");
    try {
      if (x.k === "n") return N(qparse(x.v));
      if (x.k === "v") return X(x.v);
      if (x.k === "c") return C(x.v);
      if (x.k === "(") { const b = bars; bars = 0; const r = sum(); if (!eat(")")) throw Error("parenthesis"); bars = b; return r; }
      if (x.k === "|") { bars++; const r = sum(); if (!eat("|")) throw Error("bar"); bars--; return fn("abs", r); }
      if (x.k === "f") return call(x);
      throw Error("unexpected " + x.k);
    } finally { depth--; }
  }
  function call(x) {
    let base = null, e = null, n = x.v;
    if (n === "log" && eat("_")) { base = atom(); }
    else if (n === "log" && pk("n") && t[p + 1] && t[p + 1].k === "(") base = N(qparse(t[p++].v)); // log2(x)
    if (eat("^")) e = expo(); // sin^2 x
    let a;
    if (pk("(")) { p++; const b = bars; bars = 0; a = sum(); if (n === "log" && eat(",")) { base = sum(); } if (!eat(")")) throw Error("parenthesis"); bars = b; }
    else { // sin 2x, ln x, √3: a tight product
      const sg = eat("-"); if (n === "sqrt" || n === "cbrt") a = post(atom()); else { a = power(); while (startsAtom() && !pk("f")) a = mul(a, power()); } if (sg) a = neg(a);
    }
    let r;
    if (n === "sqrt") r = pow(a, N(q(1n, 2n))); else if (n === "cbrt") r = pow(a, N(q(1n, 3n)));
    else if (n === "exp") r = pow(C("e"), a);
    else if (n === "ln") r = fn("ln", a); else if (n === "log") r = fn("log", a, base || N(10));
    else if (n === "sec") r = pow(fn("cos", a), N(-1)); else if (n === "csc") r = pow(fn("sin", a), N(-1));
    else r = fn(n, a);
    if (e) { if (e.t === "n" && qeq(e.v, q(-1)) && ["sin", "cos", "tan"].includes(n)) return fn("a" + n, a); r = pow(r, e); }
    return r;
  }
  const post = a => { for (;;) { if (eat("!")) a = fn("fact", a); else if (eat("°")) a = mul(a, C("pi"), N(q(1n, 180n))); else if (pk("%") ) { p++; a = mul(a, N(q(1n, 100n))); } else return a; } };
  function expo() { if (eat("-")) return neg(expo()); if (eat("+")) return expo(); const a = post(atom()); return eat("^") ? pow(a, expo()) : a; }
  function power() { const a = post(atom()); return eat("^") ? post(pow(a, expo())) : a; }
  function unary() { if (eat("-")) return neg(unary()); if (eat("+")) return unary(); return implicit(); }
  function implicit() { let a = power(); while (startsAtom()) { if (pk("n")) throw Error("two numbers in a row"); a = mul(a, power()); } return a; }
  function product() { let a = unary(); for (;;) { if (eat("*")) a = mul(a, unary()); else if (eat("/")) {
    // "1/2x" is read as one half of x, the way it is written in school books
    if (a.t === "n" && pk("n") && t[p + 1] && ["v", "c", "f", "("].includes(t[p + 1].k)) { a = mul(div(a, N(qparse(t[p++].v))), implicit()); } else a = div(a, unary()); } else return a; } }
  function sum() { let a = product(); for (;;) { if (eat("+")) a = add(a, product()); else if (eat("-")) a = sub(a, product()); else return a; } }
  const r = sum(); if (p !== t.length) throw Error("trailing " + (t[p] && t[p].k)); return r;
}

export const isN = (a, v) => a.t === "n" && (v === undefined || qeq(a.v, q(v)));
export function vars(a, out = new Set()) { if (a.t === "v") out.add(a.n); else if (a.a && Array.isArray(a.a)) a.a.forEach(x => vars(x, out)); else if (a.t === "^") { vars(a.b, out); vars(a.e, out); } else if (a.t === "f") { vars(a.a, out); if (a.base) vars(a.base, out); } return out; }
export const has = (a, v) => vars(a).has(v);
export const key = a => a.t === "n" ? qtxt(a.v) : a.t === "v" || a.t === "c" ? a.n : a.t === "^" ? "(" + key(a.b) + ")^(" + key(a.e) + ")" : a.t === "f" ? a.n + (a.base ? "_" + key(a.base) : "") + "(" + key(a.a) + ")" : "(" + a.a.map(key).join(a.t) + ")";
export const same = (a, b) => key(simp(a)) === key(simp(b));
export function subst(a, v, r) { return a.t === "v" ? (a.n === v ? r : a) : a.t === "+" || a.t === "*" ? { t: a.t, a: a.a.map(x => subst(x, v, r)) } : a.t === "^" ? pow(subst(a.b, v, r), subst(a.e, v, r)) : a.t === "f" ? fn(a.n, subst(a.a, v, r), a.base && subst(a.base, v, r)) : a; }
export function map(a, f) { const b = a.t === "+" || a.t === "*" ? { t: a.t, a: a.a.map(x => map(x, f)) } : a.t === "^" ? pow(map(a.b, f), map(a.e, f)) : a.t === "f" ? fn(a.n, map(a.a, f), a.base && map(a.base, f)) : a; const r = f(b); return r === undefined ? b : r; }
export function some(a, f) { return f(a) || (Array.isArray(a.a) ? a.a.some(x => some(x, f)) : a.t === "^" ? some(a.b, f) || some(a.e, f) : a.t === "f" ? some(a.a, f) || (a.base ? some(a.base, f) : false) : false); }

const rank = a => (a.t === "^" && a.b.t !== "v" ? (a.b.t === "n" && a.e.t === "n" ? 1 : 4.5) : { n: 0, c: 1, v: 3, "^": 3, "+": 4, "*": 4, f: 5 }[a.t]);
const degOf = a => (a.t === "v" ? 1 : a.t === "^" && a.b.t === "v" && a.e.t === "n" ? qnum(a.e.v) : a.t === "*" ? a.a.reduce((s, x) => s + degOf(x), 0) : 0);
// Collects like terms and like powers. Keeps the value the same wherever the original is defined.
export function simp(a) {
  switch (a.t) {
    case "n": case "v": case "c": return a;
    case "f": {
      const x = simp(a.a), base = a.base && simp(a.base);
      if (a.n === "ln") { if (isN(x, 1)) return N(0); if (x.t === "c" && x.n === "e") return N(1); if (x.t === "^" && x.b.t === "c" && x.b.n === "e") return x.e; }
      if (a.n === "log") { if (isN(x, 1)) return N(0); if (base.t === "c" && base.n === "e") return simp(fn("ln", x)); if (x.t === "n" && base.t === "n") { const v = logQ(x.v, base.v); if (v) return N(v); } }
      if (a.n === "abs" && !vars(x).size && x.t !== "n") { const w = num(x); if (w > 1e-9) return x; if (w < -1e-9) return simp(neg(x)); }
      if (a.n === "abs" && x.t === "n") return N(x.v[0] < 0n ? qneg(x.v) : x.v);
      if (isN(x, 0)) { if (["sin", "tan", "asin", "atan", "sinh", "tanh"].includes(a.n)) return N(0); if (["cos", "cosh"].includes(a.n)) return N(1); }
      if (["sin", "tan", "asin", "atan"].includes(a.n) && x.t === "*" && x.a[0].t === "n" && x.a[0].v[0] < 0n) return simp(neg(fn(a.n, neg(x))));
      if (a.n === "cos" && x.t === "*" && x.a[0].t === "n" && x.a[0].v[0] < 0n) return simp(fn("cos", neg(x)));
      if (a.n === "fact" && x.t === "n" && qint(x.v) && x.v[0] >= 0n && x.v[0] <= 1000n) { let r = 1n; for (let i = 2n; i <= x.v[0]; i++) r *= i; return N([r, 1n]); }
      return fn(a.n, x, base);
    }
    case "^": {
      const b = simp(a.b), e = simp(a.e);
      if (e.t === "n") {
        if (e.v[0] === 0n) return N(1);
        if (qeq(e.v, Q1)) return b;
        if (b.t === "n") {
          if (qint(e.v)) { if (b.v[0] === 0n && e.v[0] < 0n) throw Error("division by zero"); const k = Number(e.v[0]); if (Math.abs(k) <= 5000) return N(qpow(b.v, k)); return pow(b, e); }
          const r = b.v[0] >= 0n || e.v[1] % 2n === 1n ? qroot(b.v, Number(e.v[1])) : null; if (r) return N(qpow(r, Number(e.v[0])));
          if (b.v[0] > 0n && qeq(e.v, q(1n, 2n))) { const [o, rest] = pullPower(b.v[0] * b.v[1], 2), c = q(o, b.v[1]); if (!qeq(c, Q1)) return { t: "*", a: [N(c), pow(N([rest, 1n]), e)] }; }
          if (b.v[0] > 0n && qeq(e.v, q(-1n, 2n))) return simp(mul(N(qdiv(Q1, b.v)), pow(b, N(q(1n, 2n)))));
          return pow(b, e);
        }
        if (b.t === "^" && (qint(e.v) || (b.e.t === "n" && !(b.e.v[0] % 2n === 0n)) )) { if (qint(e.v) || (b.b.t === "c")) return simp(pow(b.b, mul(b.e, e))); }
        if (b.t === "*" && qint(e.v)) return simp({ t: "*", a: b.a.map(x => pow(x, e)) });
        if (b.t === "f" && b.n === "abs" && qint(e.v) && e.v[0] % 2n === 0n) return simp(pow(b.a, e));
      }
      if (isN(b, 1)) return N(1);
      if (b.t === "c" && b.n === "e" && e.t === "f" && e.n === "ln") return e.a;
      return pow(b, e);
    }
    case "*": {
      const fl = []; (function go(z) { for (const x of z) { const s = x.t === "*" ? x : simp(x); s.t === "*" ? go(s.a) : fl.push(s); } })(a.a);
      let c = Q1; const m = new Map();
      for (const x of fl) {
        if (x.t === "n") { c = qmul(c, x.v); continue; }
        const [b, e] = x.t === "^" ? [x.b, x.e] : [x, N(1)], k = key(b);
        m.has(k) ? (m.get(k).e = add(m.get(k).e, e)) : m.set(k, { b, e });
      }
      if (c[0] === 0n) return N(0);
      let r = []; for (const { b, e } of m.values()) { const s = simp(pow(b, e)); if (s.t === "n") c = qmul(c, s.v); else if (s.t === "*") for (const y of s.a) y.t === "n" ? (c = qmul(c, y.v)) : r.push(y); else r.push(s); }
      if (c[0] === 0n) return N(0);
      r.sort((x, y) => rank(x) - rank(y) || (key(x) < key(y) ? -1 : 1));
      if (!r.length) return N(c); if (r.length === 1 && r[0].t === "+" && !qeq(c, Q1)) return simp({ t: "+", a: r[0].a.map(x => mul(N(c), x)) });
      return qeq(c, Q1) ? (r.length === 1 ? r[0] : { t: "*", a: r }) : { t: "*", a: [N(c), ...r] };
    }
    case "+": {
      const fl = []; (function go(z) { for (const x of z) { const s = x.t === "+" ? x : simp(x); s.t === "+" ? go(s.a) : fl.push(s); } })(a.a);
      let c = Q0; const m = new Map();
      for (const x of fl) {
        if (x.t === "n") { c = qadd(c, x.v); continue; }
        const k0 = x.t === "*" && x.a[0].t === "n" ? x.a[0].v : Q1, body = x.t === "*" && x.a[0].t === "n" ? (x.a.length === 2 ? x.a[1] : { t: "*", a: x.a.slice(1) }) : x, k = key(body);
        m.has(k) ? (m.get(k).c = qadd(m.get(k).c, k0)) : m.set(k, { c: k0, body });
      }
      const r = []; for (const { c: k, body } of m.values()) if (k[0]) r.push(qeq(k, Q1) ? body : simp(mul(N(k), body)));
      r.sort((x, y) => degOf(y) - degOf(x) || (key(x) < key(y) ? -1 : 1));
      if (c[0]) r.push(N(c));
      return r.length === 0 ? N(0) : r.length === 1 ? r[0] : { t: "+", a: r };
    }
  }
  throw Error("node");
}
export function logQ(x, b) { // log_b x as a rational, or null
  if (x[0] <= 0n || b[0] <= 0n || qeq(b, Q1)) return null; if (qeq(x, Q1)) return Q0;
  const v = Math.log(qnum(x)) / Math.log(qnum(b)); if (!Number.isFinite(v)) return null;
  for (let d = 1; d <= 24; d++) { const n = Math.round(v * d); if (Math.abs(v * d - n) < 1e-9 && Math.abs(n) < 5000 && qeq(qpow(x, d), qpow(b, n))) return q(n, d); }
  return null;
}
export function expand(a) {
  a = simp(a);
  const go = x => {
    if (x.t === "+") return simp({ t: "+", a: x.a.map(go) });
    if (x.t === "^" && x.e.t === "n" && qint(x.e.v) && x.e.v[0] > 1n && x.e.v[0] <= 12n) { const b = go(x.b); if (b.t !== "+") return simp(pow(b, x.e)); let r = b; for (let i = 1n; i < x.e.v[0]; i++) r = times(r, b); return r; }
    if (x.t === "*") return x.a.map(go).reduce(times);
    if (x.t === "f") return simp(fn(x.n, go(x.a), x.base)); return x;
  };
  const times = (u, v) => { const A = u.t === "+" ? u.a : [u], B = v.t === "+" ? v.a : [v]; if (A.length * B.length > 600) throw Error("size"); return simp({ t: "+", a: A.flatMap(i => B.map(j => mul(i, j))) }); };
  return go(a);
}

/* ---------- printing ---------- */
export function show(a, tex = true) {
  const par = (x, need) => need ? (tex ? "\\left(" + x + "\\right)" : "(" + x + ")") : x;
  const isNeg = x => (x.t === "n" && x.v[0] < 0n) || (x.t === "*" && x.a[0].t === "n" && x.a[0].v[0] < 0n);
  const go = x => {
    switch (x.t) {
      case "n": return tex ? qtex(x.v) : qtxt(x.v);
      case "v": return tex ? x.n.replace(/_(\w+)/, "_{$1}") : x.n;
      case "c": return x.n === "pi" ? (tex ? "\\pi " : "π") : x.n === "inf" ? (tex ? "\\infty " : "∞") : x.n;
      case "+": return x.a.map((y, i) => { if (!i) return go(y); if (isNeg(y)) return " - " + go(simp(neg(y))); return " + " + go(y); }).join("");
      case "f": {
        const u = go(x.a);
        if (x.n === "abs") return tex ? "\\left|" + u + "\\right|" : "|" + u + "|";
        if (x.n === "fact") return par(u, x.a.t !== "n" && x.a.t !== "v") + "!";
        const nm = { asin: "arcsin", acos: "arccos", atan: "arctan" }[x.n] || x.n, simple = x.a.t === "v" || (x.a.t === "n" && x.a.v[0] >= 0n && qint(x.a.v)) || x.a.t === "c";
        const head = x.n === "log" ? (tex ? "\\log_{" + go(x.base) + "}" : "log_" + (x.base.t === "n" && qint(x.base.v) ? go(x.base) : "(" + go(x.base) + ")")) : (tex ? "\\" + nm : nm);
        return head + (tex ? (simple ? " " + u : "\\left(" + u + "\\right)") : "(" + u + ")");
      }
      case "^": {
        if (x.e.t === "n" && x.e.v[0] < 0n) return frac([], [simp(pow(x.b, N(qneg(x.e.v))))]);
        if (x.e.t === "n" && x.e.v[1] !== 1n && x.e.v[1] <= 9n) { const inner = x.e.v[0] === 1n ? go(x.b) : go(pow(x.b, N([x.e.v[0], 1n]))), k = x.e.v[1]; return tex ? "\\sqrt" + (k === 2n ? "" : "[" + k + "]") + "{" + inner + "}" : k === 2n ? "√" + (x.b.t === "n" && x.e.v[0] === 1n || x.b.t === "v" && x.e.v[0] === 1n ? inner : "(" + inner + ")") : "(" + inner + ")^(1/" + k + ")"; }
        if (x.b.t === "f" && ["sin", "cos", "tan", "cot", "ln"].includes(x.b.n) && x.e.t === "n" && tex) { const s = go(x.b); return s.replace(/^\\(\w+)/, "\\$1^{" + go(x.e) + "}"); }
        const b = go(x.b), wrap = !(x.b.t === "v" || x.b.t === "c" || (x.b.t === "n" && x.b.v[0] >= 0n && qint(x.b.v)) || (x.b.t === "f" && x.b.n === "abs")), e = go(x.e);
        return par(b, wrap) + (tex ? "^{" + e + "}" : "^" + (/^(?:\d+|[a-z]|π)$/.test(e) ? e : "(" + e + ")"));
      }
      case "*": {
        const up = [], dn = []; let c = Q1;
        for (const y of x.a) { if (y.t === "n") c = qmul(c, y.v); else if (y.t === "^" && y.e.t === "n" && y.e.v[0] < 0n) dn.push(simp(pow(y.b, N(qneg(y.e.v))))); else up.push(y); }
        const sg = c[0] < 0n; if (sg) c = qneg(c);
        if (dn.length || (c[1] !== 1n && up.length)) return (sg ? "-" : "") + frac([...(c[0] !== 1n ? [N([c[0], 1n])] : []), ...up], [...(c[1] !== 1n ? [N([c[1], 1n])] : []), ...dn]);
        return (sg ? "-" : "") + prod([...(qeq(c, Q1) && up.length ? [] : [N(c)]), ...up]);
      }
    }
  };
  const prod = l => { let s = ""; l.forEach((y, i) => { const g = par(go(y), y.t === "+" || (i && isNeg(y))); const dot = i && (/^[\d]/.test(g) || (!tex && /\^\S*$/.test(s) && !/[)]$/.test(s)) || (/\d$/.test(s) && /^\\frac/.test(g)) || (!tex && /[a-zπ)]$/.test(s) && /^[a-z√]{2}|^√/.test(g))); s += (dot ? (tex ? " \\cdot " : "·") : tex && i && /[a-z]$/.test(s) && /^\\/.test(g) ? " " : "") + g; }); return s; };
  const frac = (u, d) => { const n = u.length ? (u.length === 1 ? go(u[0]) : prod(u)) : "1", m = d.length === 1 ? go(d[0]) : prod(d); return tex ? "\\frac{" + n + "}{" + m + "}" : (u.length === 1 && u[0].t === "+" ? "(" + n + ")" : n) + "/" + (d.length === 1 && ["v", "n", "c"].includes(d[0].t) ? m : "(" + m + ")"); };
  return go(a);
}
export const tex = a => show(a, true), txt = a => show(a, false);

/* ---------- values ---------- */
export function num(a, env = {}) {
  switch (a.t) {
    case "n": return qnum(a.v);
    case "v": { const v = env[a.n]; return v === undefined ? NaN : v; }
    case "c": return a.n === "pi" ? Math.PI : a.n === "e" ? Math.E : Infinity;
    case "+": { let s = 0; for (const x of a.a) s += num(x, env); return s; }
    case "*": { let s = 1; for (const x of a.a) s *= num(x, env); return s; }
    case "^": { const b = num(a.b, env); if (a.e.t === "n") { const [n, d] = a.e.v; if (b === 0 && n < 0n) return NaN; if (d === 1n) return Math.pow(b, Number(n)); if (d === 2n) return b < 0 ? NaN : Math.pow(Math.sqrt(b), Number(n)); if (b < 0) return d % 2n ? Math.pow(-Math.pow(-b, 1 / Number(d)), Number(n)) : NaN; if (d === 3n) return Math.pow(Math.cbrt(b), Number(n)); } return Math.pow(b, num(a.e, env)); }
    case "f": { const x = num(a.a, env); switch (a.n) { case "sin": return Math.sin(x); case "cos": return Math.cos(x); case "tan": return Math.abs(Math.cos(x)) < 1e-13 ? NaN : Math.tan(x); case "cot": return Math.abs(Math.sin(x)) < 1e-13 ? NaN : Math.cos(x) / Math.sin(x); case "asin": return Math.asin(x); case "acos": return Math.acos(x); case "atan": return Math.atan(x); case "sinh": return Math.sinh(x); case "cosh": return Math.cosh(x); case "tanh": return Math.tanh(x); case "ln": return x > 0 ? Math.log(x) : NaN; case "log": { const b = num(a.base, env); return x > 0 && b > 0 && b !== 1 ? Math.log(x) / Math.log(b) : NaN; } case "abs": return Math.abs(x); case "fact": { if (!Number.isInteger(x) || x < 0 || x > 170) return NaN; let r = 1; for (let i = 2; i <= x; i++) r *= i; return r; } } return NaN; }
  }
  return NaN;
}
const TRIG = (() => { // sin(k*pi/12) for k = 0..6 as surds
  const s = (...t) => new Map(t.map(([r, n, d]) => [r + "|0", q(BigInt(n), BigInt(d))]));
  return [new Map(), s([6, 1, 4], [2, -1, 4]), s([1, 1, 2]), s([2, 1, 2]), s([3, 1, 2]), s([6, 1, 4], [2, 1, 4]), s([1, 1, 1])];
})();
function sinK(k) { k = ((k % 24) + 24) % 24; if (k > 12) return S.neg(sinK(24 - k)); if (k > 6) return sinK(12 - k); return TRIG[k]; }
// Exact value as a surd, or null. env gives surds for the variables.
export function exact(a, env = {}) {
  switch (a.t) {
    case "n": return S.from(a.v);
    case "v": return env[a.n] || null;
    case "c": return a.n === "pi" ? S.pi() : null;
    case "+": { let s = new Map(); for (const x of a.a) { const v = exact(x, env); if (!v) return null; s = S.add(s, v); } return s; }
    case "*": { let s = S.int(1), dead = false; for (const x of a.a) { const v = exact(x, env); if (!v) { dead = true; continue; } s = S.mul(s, v); } return dead ? null : s; }
    case "^": {
      const b = exact(a.b, env); if (!b || a.e.t !== "n" && !(b && exact(a.e, env))) return null;
      const er = a.e.t === "n" ? a.e.v : S.rational(exact(a.e, env)); if (!er) return null;
      const [n, d] = er, k = Number(n < 0n ? -n : n);
      if (n < 0n && !b.size) throw Error("division by zero");
      if (k > 200 && b.size > 1) return null;
      let r = b;
      if (d === 2n) { if (S.num(b) < 0) throw Error("root of a negative number"); r = S.sqrt(b); } else if (d !== 1n) { const z = S.rational(b); r = z && qroot(z, Number(d)); r = r && S.from(r); }
      if (!r) return null;
      const z = S.rational(r); let o; if (z) o = S.from(qpow(z, k)); else { o = S.int(1); for (let i = 0; i < k; i++) o = S.mul(o, r); }
      return n < 0n ? S.inv(o) : o;
    }
    case "f": {
      const x = exact(a.a, env); if (!x) return null;
      if (a.n === "abs") return S.num(x) < 0 ? S.neg(x) : x;
      if (["sin", "cos", "tan", "cot"].includes(a.n)) {
        let k = x.size === 0 ? Q0 : x.size === 1 && x.has("1|1") ? x.get("1|1") : null; if (!k) return null; k = qmul(k, [12n, 1n]); if (!qint(k)) return null;
        const m = Number(k[0] % 24n), s = sinK(m), c = sinK(m + 6);
        if (a.n === "sin") return s; if (a.n === "cos") return c; const [u, w] = a.n === "tan" ? [s, c] : [c, s]; if (!w.size) throw Error("undefined value"); return S.div(u, w);
      }
      if (["asin", "acos", "atan"].includes(a.n)) { const v = num(fn(a.n, N(0)), {}), w = { asin: Math.asin, acos: Math.acos, atan: Math.atan }[a.n](S.num(x)); if (!Number.isFinite(w)) throw Error("undefined value"); const k = Math.round(w / Math.PI * 12); if (Math.abs(k * Math.PI / 12 - w) > 1e-9) return null; const back = { asin: sinK(k), acos: sinK(k + 6), atan: k % 12 === 6 || k % 12 === -6 ? null : S.div(sinK(k), sinK(k + 6)) }[a.n]; void v; return back && S.eq(back, x) ? S.scale(S.pi(), q(k, 12)) : null; }
      const r = S.rational(x);
      if (a.n === "fact") { if (!r || !qint(r) || r[0] < 0n) throw Error("factorial needs a whole number"); if (r[0] > 1500n) return null; let o = 1n; for (let i = 2n; i <= r[0]; i++) o *= i; return S.from([o, 1n]); }
      if (a.n === "ln") { if (S.num(x) <= 0) throw Error("logarithm of a non-positive number"); return r && qeq(r, Q1) ? new Map() : null; }
      if (a.n === "log") { const b = exact(a.base, env); if (S.num(x) <= 0) throw Error("logarithm of a non-positive number"); const br = b && S.rational(b); if (r && br) { const v = logQ(r, br); return v ? S.from(v) : null; } if (br && x.size === 1) { const x2 = S.rational(S.mul(x, x)); const v = x2 && logQ(x2, br); return v ? S.from(qdiv(v, [2n, 1n])) : null; } return null; }
      return null;
    }
  }
  return null;
}

/* ---------- polynomials in one variable ---------- */
export function toPoly(a, v) { // Q[] or null
  if (!has(a, v)) { const e = vars(a).size ? null : exact(a); const r = e && S.rational(e); return r ? [r] : null; }
  if (a.t === "v") return P.x();
  if (a.t === "+") { let r = [Q0]; for (const x of a.a) { const p = toPoly(x, v); if (!p) return null; r = P.add(r, p); } return r; }
  if (a.t === "*") { let r = [Q1]; for (const x of a.a) { const p = toPoly(x, v); if (!p) return null; r = P.mul(r, p); } return r; }
  if (a.t === "^" && a.e.t === "n" && qint(a.e.v) && a.e.v[0] >= 0n && a.e.v[0] <= 60n) { const p = toPoly(a.b, v); return p && P.pow(p, Number(a.e.v[0])); }
  return null;
}
export const fromPoly = (p, v) => simp({ t: "+", a: [N(0), ...p.map((c, i) => mul(N(c), pow(X(v), N(i))))] });

/* ---------- derivative ---------- */
export function diff(a, v) {
  if (!has(a, v)) return N(0);
  switch (a.t) {
    case "v": return N(1);
    case "+": return simp({ t: "+", a: a.a.map(x => diff(x, v)) });
    case "*": return simp({ t: "+", a: a.a.map((x, i) => ({ t: "*", a: [diff(x, v), ...a.a.filter((_, j) => j !== i)] })) });
    case "^":
      if (!has(a.e, v)) return simp(mul(a.e, pow(a.b, sub(a.e, N(1))), diff(a.b, v)));
      if (!has(a.b, v)) return simp(mul(a, a.b.t === "c" && a.b.n === "e" ? N(1) : fn("ln", a.b), diff(a.e, v)));
      return simp(mul(a, add(mul(diff(a.e, v), fn("ln", a.b)), mul(a.e, diff(a.b, v), pow(a.b, N(-1))))));
    case "f": {
      const u = a.a, d = diff(u, v), o = {
        sin: () => fn("cos", u), cos: () => neg(fn("sin", u)), tan: () => pow(fn("cos", u), N(-2)), cot: () => neg(pow(fn("sin", u), N(-2))),
        asin: () => pow(sub(N(1), pow(u, N(2))), N(q(-1n, 2n))), acos: () => neg(pow(sub(N(1), pow(u, N(2))), N(q(-1n, 2n)))), atan: () => pow(add(N(1), pow(u, N(2))), N(-1)),
        sinh: () => fn("cosh", u), cosh: () => fn("sinh", u), tanh: () => pow(fn("cosh", u), N(-2)),
        ln: () => pow(u, N(-1)), log: () => pow(mul(u, fn("ln", a.base)), N(-1)), abs: () => div(u, fn("abs", u))
      }[a.n];
      if (!o || (a.base && has(a.base, v))) throw Error("no derivative rule");
      return simp(mul(o(), d));
    }
  }
  throw Error("no derivative rule");
}
