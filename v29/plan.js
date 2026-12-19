const pronoun =
  /(?:^|\s)(он[аи]?|его|ему|ей|нем|ней|них|е[её]|их|she|he|his|her|it|they|its)(?=$|[\s?,.!])/i;
const follow =
  /^(а )?(когда родил|что написал|какие (произведения|книги)|расскажи подробнее|продолжи|подробнее|when born|tell me more)/i;
const retry =
  /^(?:перепроверь|проверь (?:свой|предыдущий)|recheck|verify (?:your|last))/i;
const independent =
  /^(?:найди|покажи|find)\s+(?:мне )?(?:три|three|3) (?:независимых источника|independent sources)(?: и сравни их| and compare them)?[.?! ]*$/i;
export const ru = (s) => /[а-яё]/i.test(s);
const clean = (s) =>
  String(s)
    .trim()
    .replace(/[?!.]+$/, "")
    .replace(/^(?:ну |а |и |так |скажи[,]? |пожалуйста[,]? )+/i, "")
    .replace(/пагод|погодд/gi, "погод")
    .replace(/новасти/gi, "новости")
    .replace(/напесал/gi, "написал");
export function subject(s) {
  const t = clean(s).replace(/^а\s+/i, "");
  const match = t.match(
    /^(?:\/wiki|\/search|wiki:|кто (?:такой|такая|таков|был|это)|что такое|расскажи (?:о|про)|объясни|who (?:is|was)|what is|tell me about|explain|(?:что )?написал[аи]?|когда родил(?:ся|ась)|(?:книги|произведения|биография)|(?:нет[, ]+)?(?:я )?имел[аи]? в виду|i meant|works by|books by)\s+(.+)/i,
  );
  const raw = (
    t.match(/^(?:нет[, ]+)?не .+?[, ]+а (.+)$/i)?.[1] ||
    t.match(/^what did (.+) write$/i)?.[1] ||
    match?.[1] ||
    t.match(/^(.+?) (?:написал[аи]?|родил(?:ся|ась)|was born)$/i)?.[1] ||
    ""
  ).replace(/ (?:простыми словами|simply)$/i, "");
  if (raw && !pronoun.test(raw)) return raw.slice(0, 120);
  const names = t
    .match(/(?:^|\s)[A-ZА-ЯЁ][\p{L}-]+(?:\s+[A-ZА-ЯЁ][\p{L}-]+)*/gu)
    ?.map((x) => x.trim())
    .filter(
      (x) =>
        !/^(Что|Кто|Когда|Как|Он|Она|Его|Её|Расскажи|А|Нет|Найди|Какая|Какие|Сравни|Объясни|What|How|When|Who|He|She|Tell|Find|Explain|Compare)$/i.test(
          x,
        ),
    );
  return names?.at(-1) || "";
}
function recent(history) {
  return history
    .filter(
      (m) =>
        m.role === "user" &&
        !retry.test(m.content) &&
        !independent.test(m.content),
    )
    .slice(-8)
    .reverse();
}
export function authorTopic(t, history = []) {
  const direct = subject(t);
  if (direct) return direct;
  if (!pronoun.test(t) && !follow.test(t)) return "";
  for (const m of recent(history)) {
    const prior = subject(m.content);
    if (prior) return / и | and |, /i.test(prior) ? "" : prior;
    if (!pronoun.test(m.content) && !follow.test(m.content)) break;
  }
  return "";
}
export function cityName(q) {
  const raw = clean(q)
    .replace(
      /(?:послезавтра|сегодня|завтра|tomorrow|today|сейчас|на неделю|на выходных)/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return (
    raw.match(
      /(?:погод[аыуе]?|прогноз|weather|forecast)(?: погоды)?(?: будет)?(?: в| для| in| for)?\s+([\p{L} -]+)$/iu,
    )?.[1] || ""
  )
    .trim()
    .replace(/^Москве$/i, "Москва")
    .replace(/^Санкт-Петербурге$/i, "Санкт-Петербург");
}
export function currency(q) {
  const names = q
    .toLowerCase()
    .replace(/доллар[а-я]*/g, "usd")
    .replace(/евро/g, "eur")
    .replace(/руб[а-я]*/g, "rub")
    .replace(/юан[а-я]*/g, "cny");
  return (
    names
      .match(/\b(usd|eur|gbp|rub|jpy|chf|cny|cad|aud|inr|try|kzt)\b/g)
      ?.map((x) => x.toUpperCase()) || []
  );
}
export function factPlan(
  input,
  history = [],
  { mode = "auto", deep = false, files = false } = {},
) {
  const recheck = retry.test(input),
    repeat = recheck || independent.test(input);
  let raw = repeat ? recent(history)[0]?.content : input;
  if (!raw) return { kind: "clarify" };
  const command = raw
    .match(/^\/(wiki|search|research|site)\b\s*/i)?.[1]
    ?.toLowerCase();
  if (/^\/(?!wiki|search|research|site)/i.test(raw)) return { kind: "local" };
  let t = clean(
    raw
      .replace(/^\/(?:wiki|search|site|research)\b\s*/i, "")
      .replace(
        /^(?:wiki:|найди в википедии|поищи в википедии|search wikipedia(?: for)?)\s+/i,
        "",
      ),
  );
  const wiki =
    command === "wiki" ||
    /^(wiki:|найди в википедии|поищи в википедии|search wikipedia)/i.test(raw);
  const urls = (raw.match(/https?:\/\/[^\s<>"'«»]+/gi) || [])
    .map((s) => s.replace(/[),.?!;]+$/, ""))
    .slice(0, 4);
  if (
    !urls.length &&
    !command &&
    !repeat &&
    /(?:эту статью|этой страниц|эти сайты|переведи е[её]|на этом сайте|translate it|this page|this article)/i.test(
      input,
    )
  ) {
    for (const m of recent(history).slice(0, 3)) {
      const links = m.content.match(/https?:\/\/[^\s<>"'«»]+/gi);
      if (links) {
        urls.push(...links.slice(0, 4).map((s) => s.replace(/[),.?!;]+$/, "")));
        break;
      }
    }
  }
  const lang = ru(input) ? "ru" : "en";
  let topic = urls.length ? "" : authorTopic(t, history);
  const product = t
    .match(/\b([a-z][a-z0-9.-]{1,28})\b(?=[^a-z]*$)/i)?.[1]
    ?.toLowerCase();
  const official = /официальн|official/i.test(t);
  const refers = pronoun.test(t) || follow.test(t);
  if ((!t && !urls.length) || (command === "site" && !urls.length))
    return { kind: "clarify" };
  if (files && !command && !urls.length && mode !== "on" && !deep)
    return {
      kind: "files",
      q: t,
      lang,
      urls: [],
      files: true,
      question: input,
    };
  const news = /новост|новейш|news\b|breaking/i.test(t);
  const current =
    news ||
    /сегодня|актуальн|сейчас|вчера|завтра|последн|свеж|цен[аыу]|стоит|курс |результат|матча|характеристик|верси[ияю]|открыти[яе]|состоится|технологи|latest|recent|today|current|tomorrow|forecast|price|version|score|release|specs|upcoming|exchange rate/i.test(
      t,
    );
  const weather = /погод[аыеу]|weather|forecast/i.test(t);
  const city = weather ? cityName(t) : "";
  const pair = currency(t);
  const factual =
    /^(?:кто (?:так|был|это)|что (?:такое|написал)|как[ие].*книг|когда|где |расскажи (?:о|про)|сравни|найди|поищи|загугли|биография|нет[, ]|who |what (?:is|did|are)|when |where |find |compare |search |tell me about|i meant|я имел)/i.test(
      t,
    );
  deep =
    deep ||
    command === "research" ||
    independent.test(input) ||
    /глубокое исследование|deep research|независим.*источник|independent sources/i.test(
      input,
    );
  if (!urls.length && !topic && refers && factual && !files)
    return { kind: "clarify" };
  if (weather && !city && !command && !urls.length) return { kind: "clarify" };
  const explicit = !!command || wiki || deep || recheck || urls.length;
  if (mode === "off")
    return { kind: explicit || current || weather ? "off" : "local" };
  if (!(
    explicit ||
    mode === "on" ||
    current ||
    weather ||
    factual ||
    (refers && topic) ||
    pair.length === 2
  ))
    return { kind: "local" };
  const seed = independent.test(input) ? urls[0] : null;
  if (seed) {
    try {
      t = new URL(urls[0]).hostname.replace(/^www\./, "");
      topic = t;
      urls.length = 0;
    } catch {
      return { kind: "clarify" };
    }
  }
  const kind = urls.length
    ? "read"
    : wiki
      ? "wiki"
      : deep
        ? "research"
        : city
          ? "weather"
          : pair.length === 2
            ? "currency"
            : "search";
  if (kind === "search" && /^(?:википедия|wikipedia)$/i.test(t))
    return { kind: "clarify" };
  let q =
    refers && topic
      ? t.replace(pronoun, (match) => match.replace(/\S+/, topic))
      : t;
  if (refers && topic && !q.includes(topic)) q = topic + " " + q;
  if (
    /^кто так|^who (is|was)|^what is|^что такое|^(нет[, ]+)?(я )?имел|^не .+, а /i.test(
      t,
    ) &&
    topic
  )
    q = topic;
  if (!command && /^(?:что написал|what did .* write)/i.test(t) && topic)
    q = topic + (lang === "ru" ? " произведения" : " notable works");
  if (news)
    q = q
      .replace(/(какие|главные|сегодня|latest|today|breaking)\s+/gi, "")
      .trim();
  q = q
    .replace(/^(?:найди|поищи|загугли|find|search for)\s+/i, "")
    .slice(0, 300);
  if (recheck && topic && !urls.length && /^объясни|^explain/i.test(t))
    q = topic;
  return {
    kind,
    q,
    topic,
    product,
    official,
    urls,
    seed,
    lang,
    news,
    current,
    city,
    pair,
    deep,
    recheck,
    files,
    question: repeat ? raw : input,
  };
}
export function queries(plan) {
  const { q, lang, topic } = plan;
  if (plan.subqueries) return [...new Set([q, ...plan.subqueries])].slice(0, 3);
  const ru = lang === "ru";
  const split = q
    .replace(/^(сравни|compare)\s+/i, "")
    .split(/\s+(?:и|или|с|vs\.?|and|with|versus)\s+/i);
  const focus = topic && topic.length >= 3 ? topic : q;
  const parts =
    split.length === 2 && split.every((x) => x.length > 3)
      ? split
      : [
          q,
          focus +
            (ru
              ? " первоисточник официальные данные"
              : " official data primary source"),
        ];
  return [
    ...new Set([
      ...parts,
      focus +
        (ru
          ? " независимый анализ сравнение"
          : " independent comparison evidence"),
    ]),
  ].slice(0, 3);
}
export function rewrite({ q, topic, lang }) {
  const reduced = q
    .replace(
      /(?:сегодня|какие|главные|стабильную|последнюю|расскажи|что написал|когда|latest|today|what|when|please)/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return (
    topic && topic !== q
      ? topic
      : reduced && reduced !== q
        ? reduced
        : q + (lang === "ru" ? " источник" : " reference")
  ).slice(0, 340);
}
