import Parser from "rss-parser";
import { api, cached, fetchSource } from "@/lib/server/http";
import { latestStories, stories } from "@/lib/server/news";

const feeds = [
  ["staedte/hilden", "RP Online – Hilden & Haan"],
  ["kreis-mettmann", "RP Online – Kreis Mettmann"],
];

const news = cached(600, async () => {
  const results = await Promise.allSettled(feeds.map(async ([path, source]) => {
    const response = await fetchSource(`https://rp-online.de/nrw/${path}/feed.rss`, "application/rss+xml, application/xml, text/xml");
    const feed = await new Parser().parseString(await response.text());
    return stories(feed.items, source);
  }));
  return latestStories(results.flatMap(r => r.status === "fulfilled" ? r.value : []));
});

export function GET() {
  return api(() => news("local"), "Lokalnachrichten momentan nicht abrufbar.");
}
