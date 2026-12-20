import { berlinTime } from "../time";

export type Direction = "outbound" | "inbound";

export function directionOf(request: Request): Direction {
  return new URL(request.url).searchParams.get("direction") === "inbound" ? "inbound" : "outbound";
}

export async function fetchSource(url: string | URL, accept = "application/json", timeoutMs = 8_000) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: accept, "User-Agent": "GruitenerCockpit/1.1" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export async function fetchJson(url: string | URL, timeoutMs?: number): Promise<unknown> {
  const response = await fetchSource(url, "application/json", timeoutMs);
  return response.json();
}

/**
 * Kurze, pro Serverprozess geteilte Abfragen. Nur feste Schlüssel verwenden.
 * Fehler werden nicht gespeichert. Ab Mitternacht zählt der neue Berliner Tag.
 */
export function cached<K extends string, T>(seconds: number, load: (key: K) => Promise<T>) {
  const cache = new Map<K, { day: string; created: number; result: Promise<T> }>();
  return (key: K) => {
    const now = Date.now();
    const day = berlinTime(now).day;
    const entry = cache.get(key);
    if (entry && entry.day === day && now >= entry.created && now - entry.created < seconds * 1000) {
      return entry.result;
    }
    const result = load(key);
    const forget = () => {
      if (cache.get(key)?.result === result) cache.delete(key);
    };
    cache.set(key, { day, created: now, result });
    result.then(value => { if (value === null) forget(); }, forget);
    return result;
  };
}

export class MissingKey extends Error {}

// Störungen und HTTP-Fehler dürfen weder Schlüssel noch Anbieterantworten offenlegen.
export async function api(load: () => Promise<unknown>, message: string) {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await load(), { headers });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return Response.json({
      error: message,
      code: error instanceof MissingKey ? "MISSING_KEY" : timeout ? "TIMEOUT" : "UNAVAILABLE",
    }, { status: 503, headers });
  }
}
