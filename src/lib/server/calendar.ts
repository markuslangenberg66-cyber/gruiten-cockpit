import { z } from "zod";
import { isDay, shiftDay } from "../time";

const collection = z.object({
  day: z.string().refine(isDay),
  title: z.string().trim().min(1),
  description: z.string().trim().nullish().catch(null),
});

// Bei einer Neueinteilung durch die Stadt kann sich die Bezirksnummer ändern.
export function collectionArea(streets: unknown) {
  const street = z.object({ name: z.string(), area_id: z.union([z.string(), z.number()]) });
  if (!Array.isArray(streets)) throw new Error("Unbekanntes Straßenverzeichnis");
  const ids = new Set<string>();
  for (const raw of streets) {
    const entry = street.safeParse(raw);
    if (!entry.success) continue;
    const name = entry.data.name.trim().toLowerCase().replace("ß", "ss");
    const id = String(entry.data.area_id);
    if (name === "bahnstrasse" && /^\d+$/.test(id)) ids.add(id);
  }
  const [id] = ids;
  if (ids.size !== 1) throw new Error("Abfuhrbezirk nicht eindeutig");
  return id;
}

export function calendarFor(data: unknown, today: string) {
  if (!Array.isArray(data)) throw new Error("Unbekanntes Kalenderformat");
  const until = shiftDay(today, 14);
  const seen = new Set<string>();
  const years = new Set<string>();
  const events = [];
  let valid = false;
  for (const row of data) {
    const parsed = collection.safeParse(row);
    if (!parsed.success) continue;
    valid = true;
    const { day, title, description } = parsed.data;
    if (day < today) continue;
    years.add(day.slice(0, 4));
    const key = `${day}-${title}`;
    if (day > until || seen.has(key)) continue;
    seen.add(key);
    events.push({ day, summary: title, description: description ?? "" });
  }
  if (data.length && !valid) throw new Error("Keine lesbaren Abfuhrtermine");
  events.sort((a, b) => a.day.localeCompare(b.day));
  const thisYear = today.slice(0, 4);
  const endYear = until.slice(0, 4);
  // Am Jahresende kann es für das alte Jahr regulär keine Abfuhr mehr geben.
  const missingYear = !years.has(endYear) && (thisYear !== endYear || years.size === 0)
    ? endYear : null;
  return { events, missingYear };
}
