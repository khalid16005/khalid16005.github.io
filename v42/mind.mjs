// Kestrel V42 reasoning layer. Original Kestrel code that runs around the language model (third-party weights):
//   topic()   decides whether a message continues the talk or starts a new subject, so old questions cannot leak into new answers
//   inspect() checks a finished answer: unfinished, repeating, wrong language, wrong arithmetic, contradicting itself
import { clean, parse, exact, num, vars } from "./math/expr.mjs";
import { S, q, qnum, qsub, qparse } from "./math/exact.mjs";

const STOP = new Set("the and for you what how this that with from are was can please is it in on of to do as at be or a an i me my we they he she his her its if then so but not no yes have has had will would could should just about into than there their them which who when where why does did tell give make explain solve find show write calculate question answer как что для это мне или мой моя мои меня и в на с по из у о об за к от до не ни да нет же ли бы то так там тут он она они оно мы вы ты я его её их есть был была были будет можно нужно почему когда где кто какой какая какие реши найди покажи объясни напиши вопрос ответ".split(" "));
const stem = w => (/[а-яё]/.test(w) ? w.slice(0, Math.max(4, w.length - 3)) : w.replace(/(?:ing|ed|es|s)$/, "").slice(0, 7));
export const terms = t => [...new Set((String(t || "").toLowerCase().replace(/```[\s\S]*?```/g, " ").match(/[\p{L}]{3,}/gu) || []).filter(w => !STOP.has(w)).map(stem))];
const POINT = /(?:^|\s)(?:it|its|that|those|these|this one|the same|them|he|she|him|above|previous|earlier|again|instead|last (?:one|answer|question)|you (?:said|wrote|mean)|step \d|это|этот|эту|эти|этого|этом|его|её|ему|ей|них|им|тот|та же|то же|там|выше|предыдущ\S*|ещё раз|еще раз|снова|вместо|ты (?:сказал|написал|имеешь)|шаг \d)(?=$|[\s,.?!])/i;
const LEAD = /^(?:and|but|so|also|then|why|how come|what about|how about|ok|okay|yes|no|really|continue|go on|more|shorter|longer|simpler|in (?:russian|english)|translate|rewrite|another|next|expand|explain more|give (?:me )?(?:an )?example|а|и|но|ещё|еще|почему|зачем|а если|тогда|продолж\S*|дальше|короче|подробнее|проще|переведи|перепиши|другой|ок|да|нет|пример|приведи пример)(?=$|[\s,.?!])/i;
export function topic(question, before = []) { // before: earlier messages, oldest first
  const turns = before.filter(m => m && m.content && (m.role === "user" || m.role === "assistant")); if (!turns.length) return { follow: false, why: "first" };
  const text = String(question || "").trim(), words = text.split(/\s+/).length, mine = terms(text), last = turns.slice(-2).map(m => m.content).join(" "), near = new Set(terms(last)), shared = mine.filter(w => near.has(w)).length, overlap = mine.length ? shared / mine.length : 0;
  const complete = words >= 9 && /[?.!]$/.test(text), hasOwnMath = /\d\s*[=+*/^×÷²³]|[=<>≤≥]|(?:probability|вероятност|integral|интеграл|derivative|производн)/i.test(text) && words > 3;
  if (LEAD.test(text) && words <= 12) return { follow: true, why: "lead", overlap };
  if (POINT.test(text) && !(hasOwnMath && words > 8)) return { follow: words <= 14 || overlap >= .15, why: "pointer", overlap };
  if (hasOwnMath) return { follow: false, why: "own numbers", overlap };
  if (overlap >= .34 && shared >= 2) return { follow: true, why: "same subject", overlap };
  if (words <= 3 && !complete && overlap > 0) return { follow: true, why: "short", overlap };
  return { follow: false, why: "new subject", overlap };
}
export const isolate = (history, question) => { // history ends with the question itself
  const t = topic(question, history.slice(0, -1)); return { ...t, history: t.follow ? history : history.slice(-1) };
};

/* ---------- checking an answer ---------- */
const NUMX = "[\\d(][\\d\\s.,()+\\-−–*/×·÷^²³√%]*";
export function arithmetic(text) { // finds "expression = number" and tests it exactly
  const bad = []; let checked = 0; const src = String(text || "").replace(/```[\s\S]*?```/g, " ").replace(/\\(?:cdot|times)/g, "*").replace(/\\div/g, "/").replace(/\\(?:left|right)/g, "").replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "(($1)/($2))").replace(/\*\*/g, "").replace(/\$/g, " ");
  for (const m of src.matchAll(new RegExp("(?<![\\wа-яё^_.,)])(" + NUMX + ")\\s*(=|≈)\\s*(-?\\d[\\d ]*(?:[.,]\\d+)?(?:\\/\\d+)?)(?![\\d%]|\\s*[+\\-*/×÷^(a-zа-я])", "gi"))) {
    const left = m[1].trim().replace(/[.,]\s+.*$/, x => x), l = left.replace(/(\d)\s(?=\d{3}(?!\d))/g, "$1"), r = m[3].trim().replace(/\s/g, ""); if (!/[+\-−*/×÷^²³√]/.test(l) || /\d\s+\d/.test(l) || /^\(?-?\d+\)?$/.test(l) || l.length > 90) continue;
    try { const a = parse(clean(l)); if (vars(a).size) continue; const e = exact(a), [p, d] = r.split("/"), v = d ? q(qparse(p.replace("-", ""))[0] * (p[0] === "-" ? -1n : 1n), qparse(d)[0]) : (() => { const z = qparse(p.replace("-", "")); return p[0] === "-" ? [-z[0], z[1]] : z; })(), real = e ? S.num(e) : num(a), places = d ? 0 : (p.split(/[.,]/)[1] || "").length; if (!Number.isFinite(real)) continue; checked++;
      const er = e && S.rational(e); if (er && qsub(er, v)[0] === 0n) continue; const tol = m[2] === "≈" || places ? .6 * 10 ** -places : 1e-9; if (Math.abs(real - qnum(v)) <= tol) continue; bad.push({ claim: (left + " " + m[2] + " " + m[3].trim()).replace(/\s+/g, " "), right: e ? S.txt(e) : String(+real.toPrecision(8)), index: m.index }); } catch { /* not plain arithmetic */ }
  }
  return { checked, bad };
}
const sentences = t => String(t).split(/(?<=[.!?…])\s+|\n+/).map(x => x.trim()).filter(x => x.length > 18);
export function tidy(text) { // removes sentences and paragraphs that were already said
  if (/```/.test(text)) return text; const seen = new Set(), key = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return String(text).split("\n").map(line => { if (/^\s*\||\$/.test(line)) return line; const parts = line.split(/(?<=[.!?…])\s+/).filter(s => { const k = key(s); if (k.length < 24) return true; if (seen.has(k)) return false; seen.add(k); return true; }); return parts.join(" "); }).filter((l, i, a) => l.trim() || (a[i - 1] || "").trim()).join("\n").trim();
}
export function inspect(question, answer, { ru = false, finish = "stop" } = {}) {
  const a = String(answer || "").trim(), issues = []; if (!a) return { ok: false, issues: ["empty"], bad: [], checked: 0 };
  const fences = (a.match(/```/g) || []).length % 2 === 1, tail = a.slice(-1), prose = a.replace(/```[\s\S]*?(?:```|$)/g, "").trim();
  if (fences || finish === "length" || (prose.length > 80 && /[,:;(\-–]$|(?:^|\s)(?:and|or|the|a|to|of|because|is|и|или|а|что|потому|для|это)$/i.test(prose))) issues.push("unfinished"); void tail;
  const s = sentences(prose.replace(/\$[^$]*\$/g, "")), k = s.map(x => x.toLowerCase()); if (s.length >= 4 && new Set(k).size / k.length < .75) issues.push("repeats");
  if (ru && prose.length > 60 && !/translate|английск|перевед|english/i.test(question)) { const cyr = (prose.match(/[а-яё]/gi) || []).length, lat = (prose.replace(/\$[^$]*\$|`[^`]*`/g, "").match(/[a-z]/gi) || []).length; if (cyr < lat * .5) issues.push("language"); }
  if (/[\u4e00-\u9fff]{2}/.test(prose) && !/[\u4e00-\u9fff]|chinese|китай/i.test(question)) issues.push("language");
  const m = arithmetic(prose); if (m.bad.length) issues.push("arithmetic");
  const finals = [...prose.matchAll(/(?:final answer|the answer|answer|ответ)\s*(?:is|:|=|—|-)?\s*\$?\\?(?:boxed\{)?\s*(-?\d+(?:[.,]\d+)?(?:\/\d+)?)(?![\d.,]*\s*[+*/^x-])/gi)].map(x => x[1].replace(",", ".")); if (new Set(finals).size > 1) issues.push("contradiction");
  return { ok: !issues.length, issues: [...new Set(issues)], bad: m.bad, checked: m.checked };
}
export function repairHint(r, ru) {
  const h = []; for (const i of r.issues) h.push({ empty: "Give a direct answer.", unfinished: "Finish the answer. Be shorter.", repeats: "Say each point once.", language: ru ? "Отвечай только по-русски." : "Use the language of the question.", arithmetic: "Correct these calculations: " + r.bad.slice(0, 4).map(b => b.claim.replace(/\s*[=≈].*$/, "") + " = " + b.right).join("; ") + ".", contradiction: "Your draft gives two different final answers. Work it out again and give one." }[i]); return h.filter(Boolean).join(" ");
}
