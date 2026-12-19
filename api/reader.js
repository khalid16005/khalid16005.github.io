import { lookup } from "node:dns/promises";
import https from "node:https";
import http from "node:http";
import ipaddr from "ipaddr.js";
import { loadBuffer } from "cheerio";
import robotsParser from "robots-parser";

const bot = "KestrelReader";
export async function target(raw, resolve = lookup) {
  const url = new URL(raw);
  const host = url.hostname.replace(/\.$/, "");
  if (
    !/^https?:$/.test(url.protocol) ||
    url.port ||
    url.username ||
    url.password ||
    !host.includes(".") ||
    /(\.local|\.localhost|\.internal|\.home|\.arpa)$/.test(host) ||
    ipaddr.isValid(host) ||
    raw.length > 2048
  )
    throw Error("URL rejected");
  const ips = await resolve(host, { all: true, family: 4 });
  if (
    !ips.length ||
    ips.some(
      (ip) => ip.family !== 4 || ipaddr.parse(ip.address).range() !== "unicast",
    )
  )
    throw Error("Non-public address");
  return { url, address: ips[0].address };
}
// Pin the verified address on a fresh socket. Keep the original TLS SNI and Host.
function download({ url, address }, signal, max) {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).get(
      url,
      {
        agent: false,
        signal,
        family: 4,
        lookup: (_h, _o, cb) => cb(null, address, 4),
        headers: {
          "User-Agent": bot + "/1.0",
          "Accept-Encoding": "identity",
          Accept: "text/html,text/plain,application/pdf",
        },
      },
      async (res) => {
        try {
          const status = res.statusCode,
            headers = res.headers;
          if (status !== 200) {
            res.destroy();
            return resolve({ status, headers });
          }
          let size = 0;
          const chunks = [];
          for await (const chunk of res) {
            size += chunk.length;
            if (size > max) throw Error("Response too large");
            chunks.push(chunk);
          }
          resolve({ status, headers, bytes: Buffer.concat(chunks) });
        } catch (e) {
          reject(e);
        }
      },
    );
    req.on("error", reject);
  });
}
export function html(bytes, url) {
  const $ = loadBuffer(bytes);
  const title = $("title").first().text().trim().slice(0, 200) || url.hostname;
  const date =
    $('meta[property="article:published_time"]').attr("content") ||
    $('time[itemprop="datePublished"]').attr("datetime") ||
    "";
  $(
    "script,style,noscript,svg,iframe,form,nav,footer,aside,template,[hidden],[aria-hidden=true]",
  ).remove();
  $("p,br,li,h1,h2,h3,tr,div").after("\n");
  $("td,th").after(" | ");
  const text = (
    $("main").first().text() ||
    $("article").first().text() ||
    $("body").text()
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  if (text.length < 70) throw Error("Page unavailable");
  return {
    title,
    date,
    text: text.slice(0, 60000),
    truncated: text.length > 60000,
  };
}
export async function read(raw, signal) {
  for (let i = 0; i < 4; i++) {
    const dest = await target(raw),
      { url } = dest;
    const robots = new URL("/robots.txt", url);
    const rules = await download({ ...dest, url: robots }, signal, 512000);
    if (
      rules.status !== 404 &&
      rules.status !== 410 &&
      (rules.status !== 200 ||
        !robotsParser(robots.href, rules.bytes.toString()).isAllowed(
          url.href,
          bot,
        ))
    )
      throw Error("Access unavailable");
    const { status, headers, bytes } = await download(dest, signal, 6000000);
    if ([301, 302, 303, 307, 308].includes(status) && headers.location) {
      raw = new URL(headers.location, url).href;
      continue;
    }
    if (status !== 200) throw Error("Page unavailable");
    const type = headers["content-type"]?.split(";")[0];
    if (type === "application/pdf")
      return { url: url.href, pdf: bytes.toString("base64") };
    if (type === "text/plain")
      return {
        url: url.href,
        title: url.hostname,
        text: bytes.toString().slice(0, 60000),
        truncated: bytes.length > 60000,
      };
    if (type !== "text/html") throw Error("Unsupported content");
    return { url: url.href, ...html(bytes, url) };
  }
  throw Error("Too many redirects");
}
