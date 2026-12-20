import type Parser from "rss-parser";

export type Story = {
  title: string;
  link: string;
  pubDate: string | null;
  source: string;
};

export function stories(items: Parser.Item[], source: string): Story[] {
  return items.flatMap(item => {
    if (typeof item.title !== "string" || !item.title.trim() || typeof item.link !== "string") return [];
    if (!URL.canParse(item.link)) return [];
    const url = new URL(item.link);
    if (url.protocol !== "https:" || !/(^|\.)rp-online\.de$/i.test(url.hostname)) return [];
    url.hash = "";
    const timestamp = Date.parse(item.isoDate || item.pubDate || "");
    return [{
      title: item.title.trim(), link: url.href,
      pubDate: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null, source,
    }];
  });
}

export function latestStories(items: Story[]) {
  const links = new Map<string, Story>();
  for (const item of items) {
    const current = links.get(item.link);
    if (!current || (current.pubDate ?? "") < (item.pubDate ?? "")) links.set(item.link, item);
  }
  if (!links.size) throw new Error("Keine Nachrichten");
  return [...links.values()]
    .sort((a, b) => (b.pubDate ?? "").localeCompare(a.pubDate ?? "")).slice(0, 6);
}
