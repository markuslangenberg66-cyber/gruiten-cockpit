"use client";
import { useEffect, useReducer, useState } from "react";
import type { Feed } from "./feeds";
import type { Direction } from "./server/http";
import { berlinTime } from "./time";
import { notificationsEnabled } from "./notifications";

type Failure = "unavailable" | "missing-key";
type Result<T> = { key: string; data: T | null; error: Failure | null };
export type Resource<T> = Omit<Result<T>, "key"> & { loading: boolean; retry: () => void };

/** Genau eine laufende Anfrage pro Widget. Wechselnde Tage und Richtungen trennen die Ergebnisse. */
export function useResource<T>(feed: Feed<T>, day = "", direction?: Direction | null): Resource<T> {
  const { minutes, schema, forWarnings } = feed;
  const url = direction === null ? null : direction ? `${feed.url}?direction=${direction}` : feed.url;
  const [attempt, retry] = useReducer((n: number) => n + 1, 0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${url}|${day}|${attempt}`;
  useEffect(() => {
    if (!url) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let active: AbortController | null = null;
    let lastUpdate = 0;
    let failed = false;

    async function refresh() {
      if (disposed || active || !url) return;
      if (document.hidden && !(forWarnings && notificationsEnabled())) return;
      // Beim Aufwachen kann der alte Effekt vor dem neuen Uhrzeit-Render reagieren.
      const current = berlinTime(Date.now());
      if (day && day !== current.day) return;
      if (direction && (direction === "outbound") !== current.isMorning) return;
      clearTimeout(timer);
      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 15_000);
      let data: T | null = null;
      let error: Failure | null = null;
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const value = await response.json();
        const parsed = schema.safeParse(value);
        if (!response.ok || !parsed.success) {
          error = value?.code === "MISSING_KEY" ? "missing-key" : "unavailable";
        } else {
          data = parsed.data;
        }
      } catch {
        error = "unavailable";
      } finally {
        clearTimeout(timeout);
        active = null;
      }
      if (disposed) return;
      lastUpdate = Date.now();
      failed = error !== null;
      setResult({ key, data, error });
      const delay = error === "unavailable" ? 60_000 : minutes * 60_000;
      timer = setTimeout(refresh, delay);
    }

    function resume() {
      const elapsed = Date.now() - lastUpdate;
      if (failed || elapsed < 0 || elapsed >= 30_000) void refresh();
    }
    // Reacts Entwicklungsmodus kann einen Effekt sofort wieder abbauen.
    queueMicrotask(refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      disposed = true;
      active?.abort();
      clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [url, minutes, schema, key, day, direction, forWarnings]);

  if (result?.key !== key) return { data: null, error: null, loading: true, retry };
  return { data: result.data, error: result.error, loading: false, retry };
}
