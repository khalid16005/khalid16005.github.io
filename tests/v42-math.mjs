// Kestrel V42 maths engine. Tables of fixed questions, then hundreds of random ones checked by independent methods.
import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "../v42/math/index.mjs";
import { wordProblem } from "../v42/math/words.mjs";
import * as X from "../v42/math/expr.mjs";
import { q, qnum, S, P, factorPoly } from "../v42/math/exact.mjs";
import { solveOne, solveInequality, solveSystem } from "../v42/math/solve.mjs";
import { integrate, checkIntegral } from "../v42/math/calculus.mjs";
const pr = s => X.parse(X.clean(s)), get = s => { const r = solve(s, { debug: true }); return r ? r.values.join("|") : null; };

// The four mandatory questions of the V42 brief.
const MANDATORY = [["Solve (x² − 5x + 5)² − 5(x² − 5x + 5) + 5 = x.", ["1", "5", "2 - √3", "2 + √3"]], ["Solve x⁶ − 7x⁴ + 7x² − 1 = 0.", ["1", "-1", "1 + √2", "-1 - √2", "-1 + √2", "1 - √2"]], ["Solve x⁸ − 10x⁶ + 35x⁴ − 50x² + 24 = 0.", ["1", "-1", "2", "-2", "√2", "-√2", "√3", "-√3"]],
 ["A box contains 6 red balls, 5 blue balls and 4 green balls. Five balls are randomly selected without replacement. Calculate the probability that exactly two colors are represented and neither color appears fewer than twice.", ["30/143"]]];
test("mandatory questions, in order and mixed", () => { for (const order of [[0, 1, 2, 3], [3, 0, 2, 1, 3, 0]]) for (const i of order) { const r = solve(MANDATORY[i][0], { debug: true }); assert.deepEqual(r.values.slice().sort(), MANDATORY[i][1].slice().sort()); assert.ok(r.complete && r.exact); } });
const TABLE = [["Solve (x² − 5x + 5)² − 5(x² − 5x + 5) + 5 = x.","2 - √3|1|2 + √3|5"],["Solve x⁶ − 7x⁴ + 7x² − 1 = 0.","-1 - √2|-1|1 - √2|-1 + √2|1|1 + √2"],["Solve x⁸ − 10x⁶ + 35x⁴ − 50x² + 24 = 0.","-2|-√3|-√2|-1|1|√2|√3|2"],
["Solve x^6 - 7x^4 + 7x^2 - 1 = 0 over the real numbers. Find all real solutions exactly. Show every step, verify the solutions, and prove that there are no other real roots. Do not use numerical approximations.","-1 - √2|-1|1 - √2|-1 + √2|1|1 + √2"],
["реши уравнение х² - 5х + 6 = 0","2|3"],["x+y=5, x-y=1","x=3, y=2"],["Solve the system: 2x + 3y = 13 and x - y = -1","x=2, y=3"],["Solve |2x-1| < 5","(-2; 3)"],["1 < 2x+3 <= 7","(-1; 2]"],["x^2=4; x>0","2"],["Find the positive root of x^2 - 7 = 0","√7"],["2+2*2","6"],["what is 3/4 + 5/6","19/12"],["0.1+0.2","0.3"],["sqrt(50)","5√2"],["sin(30°)","1/2"],
["Find the derivative of x^3 sin(x)","x^3·cos(x) + 3x^2·sin(x)"],["производная x^2 в точке x = 3","6"],["integrate x^2 from 0 to 3","9"],["∫ x e^x dx","xe^x - e^x"],["\\int_0^1 x^2 dx","1/3"],["limit of sin(x)/x as x approaches 0","1"],["lim x→∞ (3x^2+1)/(2x^2-5)","3/2"],["предел (x^2-4)/(x-2) при x стремится к 2","4"],["factor x^4 - 5x^2 + 4","(x - 1)(x - 2)(x + 1)(x + 2)"],["expand (x+1)^3","x^3 + 3x^2 + 3x + 1"],["simplify (x^2-1)/(x-1)","x + 1"],["Find the maximum and minimum of x^3 - 3x on [0; 2]","2|-2"],["2sin(x) = 1, x ∈ [0; 2π]","π/6|5π/6"],["cos x = 0 for 0 <= x < 2pi","π/2|3π/2"],["tangent line to y = x^2 at x = 1","y = 2x - 1"],["Find the extrema of x^3-3x+1","max -1 3|min 1 -1"],
["If a number is increased by 5 and the result is 12, find the number","7"],["3 times a number minus 4 equals 11. What is the number?","5"],["Solve for y: 2x + 3y = 6","-2x/3 + 2"],["2^x = 32","5"],["log_2(x) + log_2(x-2) = 3","4"],["решите неравенство x^2 - 9 >= 0","(-∞; -3] ∪ [3; +∞)"],["x^5 - x + 1 = 0","≈ -1.167303978"],["Is 2^10 > 1000?","true"],["НОД 24 и 36","12"],["sqrt(-4)","undefined"],["1/0","undefined"],
["What is the capital of France",null],["Write a story about 3 dragons",null],["x+1",null],["2020-2021",null],["I am 12 years old",null],["Solve x^2=4 and tell me a joke",null],["12",null],["Find 3 facts about Mars",null],["What happened in 1812?",null],["x^2 + 1 = 0 in complex numbers",null],["make a game with 5 levels",null],["Сколько лет Москве в 2024 году?",null],["How many days are in 3 weeks?",null],["a = b",null]];
const WORDS = [["A box contains 6 red balls, 5 blue balls and 4 green balls. Five balls are randomly selected without replacement. Calculate the probability that exactly two colors are represented and neither color appears fewer than twice.","30/143"],
["A bag has 4 red marbles and 6 blue marbles. Two marbles are drawn without replacement. What is the probability that both are red?","2/15"],
["A bag contains 3 red, 4 blue and 5 white balls. Three balls are drawn at random. Find the probability that all are of different colors.","3/11"],
["В коробке 5 красных, 3 синих и 2 зелёных шара. Наугад вынимают 3 шара. Какова вероятность того, что все шары одного цвета?","11/120"],
["В урне 10 шаров: 4 белых и 6 чёрных. Наугад достают два шара. Найдите вероятность того, что хотя бы один белый","2/3"],
["A box contains 7 red and 3 green balls. A ball is drawn at random. What is the probability that it is green?","3/10"],
["An urn contains 5 red and 5 blue balls. 3 balls are drawn with replacement. What is the probability that exactly 2 are red?","3/8"],
["Two dice are rolled. What is the probability that the sum is 7?","1/6"],["Two dice are rolled. Probability that the sum is greater than 9?","1/6"],["A die is rolled. What is the probability of getting an even number?","1/2"],
["A coin is tossed 5 times. What is the probability of getting exactly 3 heads?","5/16"],["Монету бросают 4 раза. Какова вероятность, что орёл выпадет хотя бы 2 раза?","11/16"],
["Two cards are drawn from a standard deck of 52 cards. What is the probability that both are aces?","1/221"],
["How many ways can 3 students be chosen from 10?","120"],["How many distinct arrangements of the letters in the word MISSISSIPPI?","34650"],["In how many ways can 6 people sit around a round table?","120"],["How many three-digit numbers can be formed from the digits 1, 2, 3, 4, 5 without repetition?","60"],["Сколькими способами можно выбрать 4 книги из 9?","126"],["C(10,3)","120"],
["Find the gcd of 84 and 126","42"],["НОК 12 и 18","36"],["What is the remainder when 2^100 is divided by 7?","2"],["Prime factorization of 360","2^3 × 3^2 × 5"],["Is 97 prime?","prime"],["sum of integers from 1 to 100","5050"],["mean of 3, 5, 10","6"],["median of 7, 1, 3, 9","5"],
["Find the area of a circle with radius 5 cm","25π"],["A right triangle has legs 5 and 12. Find the hypotenuse.","13"],["Find the area of a triangle with sides 13, 14 and 15","84"],["Площадь прямоугольника со сторонами 7 и 9","63"],["Volume of a sphere with radius 3","36π"],["Find the distance between (1,2) and (4,6)","5"],["Катеты прямоугольного треугольника равны 6 и 8. Найдите гипотенузу","10"],["area of a triangle with sides 6 and 8 and angle 60 between them","12√3"],["Equation of the line through (1,2) and (3,8)","y = 3x - 1"],["Volume of a cylinder with radius 2 and height 7","28π"],
["What is 15% of 240?","36"],["30 is what percent of 120?","25"],["A $80 jacket is on sale with a 25% discount. What is the final price?","60"],["After a 20% discount a shirt costs $40. What was the original price?","50"],["The sum of 3 consecutive integers is 72. Find them.","23, 24, 25"],["A farm has chickens and rabbits: 35 heads and 94 legs. How many of each?","rabbits: 12, chickens: 23"],["A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost?","1/20"],["Anna can paint a room in 6 hours and Ben in 3 hours. How long will it take them together?","2"],["A car travels 240 km in 3 hours. What is its speed?","80"],["Two trains 300 km apart travel toward each other at 60 km/h and 90 km/h. When will they meet?","2"],["If 3 pens cost $6, how much do 7 pens cost?","14"],["Из двух городов, расстояние между которыми 480 км, навстречу друг другу выехали два автомобиля со скоростями 70 км/ч и 90 км/ч. Через сколько часов они встретятся?","3"],["Куртка стоила 4000 рублей. Цену снизили на 15%. Сколько стоит куртка теперь?","3400"],
// must refuse:
["A box contains 6 red balls and 5 blue balls. Two are drawn. What is the probability that the first is red given that the second is blue?",null],["How many ways can 5 people sit in a row if Anna and Bob must sit together?",null],["A boat goes 30 km downstream in 2 hours and returns in 3 hours. Find the speed of the current.",null],["tell me about 3 famous cities",null],["A triangle has sides 3 and 4. What is the third side?",null]];
test("equations, inequalities, systems, calculus, refusals", () => { for (const [s, e] of TABLE) assert.equal(get(s), e, s); });
test("word problems in English and Russian, refusals", () => { for (const [s, e] of WORDS) assert.equal(wordProblem(s)?.value.txt ?? null, e, s); });

// random but repeatable
let seed = 20270101; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
test("250 random polynomials built from known roots", () => {
  for (let k = 0; k < 250; k++) {
    let p = [q(int(1, 4))]; const want = new Set(); const n = int(1, 4);
    for (let i = 0; i < n; i++) if (rnd() < .6) { const a = int(1, 4), b = int(-9, 9); p = P.mul(p, [q(-b), q(a)]); want.add(+(b / a).toFixed(9)); } else { const h = int(-4, 4), d = int(-5, 12); p = P.mul(p, [q(h * h - d), q(-2 * h), q(1)]); if (d >= 0) { want.add(+(h - Math.sqrt(d)).toFixed(9)); want.add(+(h + Math.sqrt(d)).toFixed(9)); } }
    const r = solve(P.show(p, "x", false) + " = 0", { debug: true }), w = [...want].map(v => v + 0).sort((a, b) => a - b), o = solveOne(X.fromPoly(p, "x"), X.N(0), "x").roots.map(z => +z.num.toFixed(9) + 0);
    assert.ok(r, P.show(p)); assert.deepEqual(o, w, P.show(p, "x", false)); assert.equal(r.values.length, w.length);
  }
});
test("factors always multiply back", () => { for (let k = 0; k < 120; k++) { const p = P.trim(Array.from({ length: int(3, 9) }, () => q(int(-20, 20)))); if (P.deg(p) < 1) continue; const { unit, factors } = factorPoly(p); let b = [unit]; for (const { f, m } of factors) b = P.mul(b, P.pow(P.q(f), m)); assert.equal(P.deg(P.sub(b, p)), -1); } });
test("150 random inequalities agree with sampling", () => {
  for (let k = 0; k < 150; k++) {
    const a = int(-6, 6), b = int(-6, 6), c = int(-6, 6), op = ["<", "<=", ">", ">="][int(0, 3)], s = [`(x-(${a}))*(x-(${b}))`, `(x-(${a}))/(x-(${b}))`, `abs(x-(${a}))-${Math.abs(b)}`, `(x-(${a}))*(x-(${b}))*(x-(${c}))`, `x^2+(${a})x+(${b})`][k % 5];
    const o = solveInequality([{ l: pr(s), op, r: X.N(0) }], "x"), f = { "<": v => v < 0, "<=": v => v <= 0, ">": v => v > 0, ">=": v => v >= 0 }[op], inside = x => o.intervals.some(i => (!i.lo || x > i.lo.num || (i.loIn && x === i.lo.num)) && (!i.hi || x < i.hi.num || (i.hiIn && x === i.hi.num)));
    for (let x = -12.0625; x < 12; x += .375) assert.equal(inside(x), f(X.num(pr(s), { x })), s + op + " at " + x);
  }
});
test("80 random linear systems", () => { for (let k = 0; k < 80; k++) { const x = int(-9, 9), y = int(-9, 9), z = int(-9, 9), rows = [0, 1, 2].map(() => [int(-5, 5), int(-5, 5), int(-5, 5)]), [a, b, c] = rows, det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); if (!det) continue; const e = rows.map(r => [pr(`(${r[0]})x+(${r[1]})y+(${r[2]})z`), X.N(r[0] * x + r[1] * y + r[2] * z)]); if (!rows.every(r => r.some(Boolean))) continue; const o = solveSystem(e, ["x", "y", "z"]); assert.deepEqual([o.sols[0].x.num, o.sols[0].y.num, o.sols[0].z.num].map(v => v + 0), [x, y, z]); } });
test("200 random fractions agree with floating point", () => { for (let k = 0; k < 200; k++) { const s = `(${int(-20, 20)}/${int(1, 12)} + ${int(1, 9)}*${int(-9, 9)}) / ${int(1, 7)} - ${int(0, 5)}^${int(0, 4)}`, e = S.rational(X.exact(pr(s))); assert.ok(Math.abs(qnum(e) - Function("return " + s.replace(/\^/g, "**").replace(/(-\d+)\*\*/g, "($1)**"))()) < 1e-9, s); } });
test("random drawing problems agree with listing every hand", () => {
  for (let k = 0; k < 40; k++) {
    const c = [int(1, 4), int(1, 4), int(1, 3)], n = c[0] + c[1] + c[2], d = int(2, Math.min(4, n)), all = [...Array(c[0]).fill(0), ...Array(c[1]).fill(1), ...Array(c[2]).fill(2)], ev = [["exactly two colors are represented", h => new Set(h).size === 2], ["at least one is red", h => h.includes(0)], ["all are the same color", h => new Set(h).size === 1], ["exactly 1 is blue", h => h.filter(x => x === 1).length === 1]][k % 4];
    let g = 0, t = 0; for (let m = 0; m < 1 << n; m++) { const h = all.filter((_, i) => m >> i & 1); if (h.length !== d) continue; t++; if (ev[1](h)) g++; }
    const r = wordProblem(`A box contains ${c[0]} red balls, ${c[1]} blue balls and ${c[2]} green balls. ${d} balls are drawn at random without replacement. What is the probability that ${ev[0]}?`); assert.ok(r, ev[0]); assert.ok(Math.abs(r.value.num - g / t) < 1e-12);
  }
});
test("radical, modulus, exponential, logarithmic and trigonometric equations", () => {
  for (const [l, r, w] of [["sqrt(x+7)", "x+1", [2]], ["abs(x-3)+abs(x+2)", "7", [-3, 4]], ["1/x+1/(x+1)", "3/2", [-2 / 3, 1]], ["4^x-6*2^x+8", "0", [1, 2]], ["3^x", "5", [Math.log(5) / Math.log(3)]], ["x^2-2√2x+2", "0", [Math.SQRT2]], ["log(x)^2-3log(x)+2", "0", [10, 100]], ["(x^2-1)/(x-1)", "2", []]]) { const o = solveOne(pr(l), pr(r), "x"); assert.ok(o.complete, l); assert.equal(o.roots.length, w.length, l); o.roots.forEach((z, i) => assert.ok(Math.abs(z.num - w[i]) < 1e-9, l)); }
  for (const s of ["sin(x)-√3cos(x)", "2cos(x)^2-3cos(x)+1", "sin(2x)-cos(x)", "tan(3x)-1", "3sin(x)+4cos(x)-5", "cos(2x)+sin(x)"]) { const o = solveOne(pr(s), X.N(0), "x"); assert.equal(o.kind, "family", s); // count the solutions in one turn by sign changes and touching points
    const f = x => X.num(pr(s), { x }), got = new Set(); for (const g of o.families) for (let i = -40; i < 40; i++) { const x = g.v.num + i * qnum(g.T) * Math.PI; if (x > .05 && x < .05 + 2 * Math.PI) { assert.ok(Math.abs(f(x)) < 1e-8, s); got.add(x.toFixed(6)); } } let n = 0; const h = 2 * Math.PI / 20011; for (let i = 0; i < 20011; i++) { const x = .05 + i * h, a = Math.abs(f(x - h)), b = Math.abs(f(x)), c = Math.abs(f(x + h)); if (b <= a && b < c && b < 1e-2) n++; } assert.equal(got.size, n, s); }
});
test("integrals differentiate back", () => { for (const s of ["x^2 e^x", "x^2 sin x", "x ln x", "1/(x^2-1)", "1/(x^2+4)", "sin²x", "e^x sin x", "x sqrt(x^2+1)", "1/(x(x+1)^2)", "x^3/(x^2+1)", "sin(3x)cos(2x)", "arctan x", "1/sqrt(1-x^2)"]) { const f = X.simp(pr(s)), F = integrate(f, "x"); assert.ok(F && checkIntegral(F, f, "x"), s); } assert.equal(integrate(pr("e^(x^2)"), "x"), null); });

test("colour wordings agree with an independent count", () => {
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return k > n ? 0 : Math.round(r); }, d = c => c.filter(Boolean).length, mx = c => Math.max(...c), W = ["", "one", "two", "three", "four"], T = ["", "once", "twice", "three times"];
  const first = [["", c => true, false]]; for (const a of [2, 3, 4]) first.push([`exactly ${W[a]} colors are represented and `, c => d(c) === a, true], [`at least ${W[a]} colors are represented and `, c => d(c) >= a, true]);
  const second = few => { const pres = f => c => c.every(x => (few && !x) || f(x)), out = [["at least two are red", c => c[0] >= 2], ["no red balls are drawn", c => !c[0]], ["exactly one ball is blue", c => c[1] === 1], ["there are more red balls than blue balls", c => c[0] > c[1]], ["all balls are red or blue", c => c.slice(2).every(x => !x)]];
    for (const b of [1, 2, 3]) out.push([`each color appears at least ${T[b]}`, pres(x => x >= b)], [`each represented color appears at least ${T[b]}`, c => c.every(x => !x || x >= b)], [`no color appears fewer than ${T[b]}`, pres(x => x >= b)], [`no color appears more than ${T[b]}`, c => mx(c) <= b], [`each color appears exactly ${T[b]}`, pres(x => x === b)], [`at least one color appears at least ${T[b]}`, c => mx(c) >= b], [`exactly one color appears exactly ${T[b]}`, c => c.filter(x => x === b).length === 1], [`there are at least ${W[b]} balls of each color`, pres(x => x >= b)], [`at least ${W[b + 1]} balls are the same color`, c => mx(c) >= b + 1]); return out; };
  let n = 0, asked = 0; for (const N of [[6, 5, 5], [7, 5, 4], [5, 4, 4, 3], [6, 4, 4, 2]]) for (const k of [5, 6]) for (const [s1, f1, few] of first) for (const [s2, f2] of second(few)) {
    asked++; const names = ["red", "blue", "green", "yellow"], list = N.map((x, i) => `${x} ${names[i]}`); const text = `A box contains ${list.slice(0, -1).join(", ")} and ${list.at(-1)} balls. ${k} balls are randomly selected without replacement. Calculate the probability that ${s1}${s2}.`;
    const r = solve(text); if (!r) continue; let g = 0; const go = (i, l, c, w) => { if (i === N.length - 1) { if (l <= N[i] && f1([...c, l]) && f2([...c, l])) g += w * C(N[i], l); return; } for (let x = 0; x <= Math.min(l, N[i]); x++) go(i + 1, l - x, [...c, x], w * C(N[i], x)); }; go(0, k, [], 1);
    const m = r.md.match(/P = \\frac\{(\d+)\}\{(\d+)\}/); n++; assert.equal(Number(m[1]), g, text);
  }
  console.log(`  ${n} of ${asked} wordings answered, all correct`); assert.ok(n > asked * 0.9);
});
test("a statement about some of the balls is never read as a statement about all of them", () => {
  const ask = e => solve(`A box contains 6 red, 5 blue and 5 green balls. Six balls are drawn without replacement. Find the probability that ${e}.`);
  for (const e of ["three balls are the same color", "two balls are of different colors", "one ball of each color is drawn", "three are red and three are different colors"]) assert.equal(ask(e), null, e);
  assert.match(ask("exactly four balls are the same color").md, /frac\{1225\}\{8008\}/); assert.match(ask("every color appears at least once").md, /frac\{6875\}\{8008\}/); assert.match(ask("exactly three colors are represented and each appears at least three times").md, /impossible/);
});
