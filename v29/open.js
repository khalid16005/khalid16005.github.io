export async function json(url, signal, options = {}) {
  const res = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal,
    ...options,
  });
  if (!res.ok) throw Error("HTTP " + res.status);
  return res.json();
}
export async function wikipedia(q, lang, signal, title) {
  const api = "https://" + lang + ".wikipedia.org/";
  const params = new URLSearchParams({
    origin: "*",
    format: "json",
    action: "query",
    formatversion: 2,
    prop: "extracts|info",
    explaintext: 1,
    redirects: 1,
    ...(title
      ? { titles: title, exchars: 12000 }
      : {
          exintro: 1,
          exchars: 4200,
          exlimit: 7,
          generator: "search",
          gsrsearch: q,
          gsrnamespace: 0,
          gsrlimit: 7,
        }),
  });
  const data = await json(api + "w/api.php?" + params, signal);
  if (data.error) throw Error("Wikipedia");
  return (data.query?.pages || [])
    .filter((p) => p.pageid && p.extract)
    .sort((a, b) => a.index - b.index)
    .map((p) => ({
      title: p.title,
      url: api + "?curid=" + p.pageid,
      text: p.extract,
      kind: "Wikipedia",
      truncated: true,
    }));
}
export async function papers(q, signal) {
  const data = await json(
    "https://api.crossref.org/works?rows=6&query.bibliographic=" +
      encodeURIComponent(q),
    signal,
  );
  return data.message.items
    .filter((x) => x.title?.length && x.URL)
    .map((x) => ({
      url: x.URL,
      title: x.title[0],
      date: x.published?.["date-parts"]?.[0]?.join("-"),
      text: (x.abstract || x["container-title"]?.[0] || x.title[0])
        .replace(/<[^>]+>/g, " ")
        .slice(0, 1700),
      kind: "Crossref",
      snippet: true,
    }));
}
export async function weather(city, lang, signal) {
  const geo = await json(
    "https://geocoding-api.open-meteo.com/v1/search?" +
      new URLSearchParams({ name: city, count: 3, language: lang }),
    signal,
  );
  const place = geo.results?.[0];
  if (!place) return [];
  const { name, country, latitude, longitude } = place;
  const url =
    "https://api.open-meteo.com/v1/forecast?" +
    new URLSearchParams({
      latitude,
      longitude,
      timezone: "auto",
      forecast_days: 7,
      daily:
        "temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max",
      current: "temperature_2m",
    });
  const { daily, current, timezone } = await json(url, signal);
  return [
    {
      title: name + ", " + country + " · Open-Meteo · " + timezone,
      url,
      official: true,
      kind: "Open-Meteo",
      text:
        current.time +
        " " +
        current.temperature_2m +
        " °C\n" +
        daily.time
          .map(
            (d, i) =>
              d +
              " " +
              daily.temperature_2m_min[i] +
              "…" +
              daily.temperature_2m_max[i] +
              " °C, " +
              (lang === "ru" ? "осадки " : "precipitation ") +
              (daily.precipitation_probability_max[i] ?? "—") +
              "%, " +
              (lang === "ru" ? "ветер до " : "max wind ") +
              daily.wind_speed_10m_max[i] +
              " km/h",
          )
          .join("\n"),
    },
  ];
}
export async function exchange(pair, signal) {
  const [a, b] = pair;
  const url =
    "https://api.frankfurter.dev/v1/latest?base=" + a + "&symbols=" + b;
  const data = await json(url, signal);
  if (!data.rates?.[b]) return [];
  return [
    {
      title: "Frankfurter · " + data.date,
      url,
      kind: "Frankfurter",
      date: data.date,
      text: "1 " + a + " = " + data.rates[b] + " " + b,
    },
  ];
}

// The public reader runs at its own origin. Never send intranet names, literals or credentials.
export async function publicReader(u, signal) {
  if (
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
    /\.(internal|local|localhost|test|home|arpa)$/i.test(u.hostname) ||
    u.port ||
    u.username ||
    u.password
  )
    throw Error("URL");
  const response = await fetch("https://r.jina.ai/" + u.href, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let raw = "";
  try {
    while (raw.length < 150000) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  if (
    !raw.includes("Markdown Content:") ||
    /Warning: Target URL returned error|Access Denied|Just a moment\.\.\./i.test(
      raw.slice(0, 700),
    )
  )
    throw Error("Unavailable");
  const text = raw
    .split("Markdown Content:")
    .slice(1)
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)\n]*\)/g, "")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/^ *[*-] +.*$/gm, "")
    .replace(/\n{3,}/g, "\n")
    .trim();
  if (text.length < 70) throw Error("No text");
  return [
    {
      title: raw.match(/^Title: (.*)/m)?.[1]?.slice(0, 160) || u.hostname,
      url: u.href,
      text: text.slice(0, 60000),
      date: raw.match(/^Published Time: (.*)/m)?.[1],
      kind: "Jina Reader",
      truncated: text.length > 60000,
    },
  ];
}
export async function releases(slug, signal) {
  const url = "https://endoflife.date/api/v1/products/" + slug + "/";
  const { result } = await json(url, signal);
  const rows = result.releases.filter(
    (r) => Date.parse(r.releaseDate) <= Date.now(),
  );
  const latest = rows.find(
    (r) =>
      r.latest &&
      /^\d+(\.\d+)*$/.test(r.latest.name) &&
      Date.parse(r.latest.date) <= Date.now(),
  )?.latest;
  const text = latest
    ? result.label + " · " + latest.name + " · " + latest.date
    : rows
        .slice(0, 8)
        .map((r) => result.label + " " + r.label + " · " + r.releaseDate)
        .join("\n");
  return [
    {
      title: result.label + " · endoflife.date",
      url,
      date: latest?.date || rows[0]?.releaseDate,
      text,
      kind: "endoflife.date",
      releaseURL: latest?.link,
    },
  ];
}

export async function science(signal) {
  const day = new Date().toISOString().slice(0, 10);
  const data = await json(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?" +
      new URLSearchParams({
        query: "FIRST_PDATE:[" + day + " TO " + day + "]",
        format: "json",
        pageSize: 8,
      }),
    signal,
  );
  return data.resultList.result
    .filter((r) => r.id && r.title && r.firstPublicationDate)
    .map((r) => ({
      title: r.title,
      url:
        "https://europepmc.org/article/" +
        encodeURIComponent(r.source) +
        "/" +
        encodeURIComponent(r.id),
      date: r.firstPublicationDate,
      text: r.title + " — " + r.journalTitle,
      kind: "Europe PMC",
      snippet: true,
    }));
}

// Resolve the selected Wikipedia article, never a hard-coded author or bibliography.
export async function notableWorks(title, lang, signal) {
  const get = (params) =>
    json(
      "https://www.wikidata.org/w/api.php?" +
        new URLSearchParams({
          origin: "*",
          format: "json",
          action: "wbgetentities",
          languages: lang,
          ...params,
        }),
      signal,
    );
  const info = await get({
    sites: lang + "wiki",
    titles: title,
    props: "claims|labels",
  });
  const author = Object.values(info.entities || {})[0];
  if (!author?.claims?.P800) return [];
  const ids = [
    ...new Set(
      author.claims.P800.filter((x) => x.rank !== "deprecated")
        .map((x) => x.mainsnak?.datavalue?.value?.id)
        .filter((x) => /^Q\d+$/.test(x)),
    ),
  ].slice(0, 20);
  if (!ids.length) return [];
  const data = await get({ ids: ids.join("|"), props: "labels" });
  const labels = ids
    .map((id) => data.entities?.[id]?.labels?.[lang]?.value)
    .filter(Boolean);
  if (!labels.length) return [];
  const name = author.labels?.[lang]?.value || title;
  return [
    {
      title:
        name +
        (lang === "ru" ? " · Известные произведения" : " · Notable works"),
      url: "https://www.wikidata.org/wiki/" + author.id + "#P800",
      kind: "Wikidata",
      text: name + " — " + labels.join(", "),
      truncated: true,
    },
  ];
}
