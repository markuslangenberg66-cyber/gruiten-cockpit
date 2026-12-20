"use client";
import { useSyncExternalStore } from "react";

// Der statische HTML-Build hat keine gültige Uhrzeit für den späteren Aufruf.
// Auch nach einer Pause im Hintergrund immer die echte Systemzeit ablesen.
function subscribe(refresh: () => void, interval: number) {
  let timer: ReturnType<typeof setTimeout>;
  function sync() {
    clearTimeout(timer);
    refresh();
    // Die Fahrtrichtung gilt auch für aktivierte Warnungen im Hintergrund.
    if (interval === 60_000 || !document.hidden) timer = setTimeout(sync, interval - Date.now() % interval);
  }
  sync();
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  window.addEventListener("focus", sync);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pageshow", sync);
    window.removeEventListener("focus", sync);
  };
}

const watchSeconds = (refresh: () => void) => subscribe(refresh, 1000);
const watchMinutes = (refresh: () => void) => subscribe(refresh, 60_000);
const second = () => Math.floor(Date.now() / 1000) * 1000;
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;
const serverTime = () => null;

export function useClock(precision: "second" | "minute") {
  return useSyncExternalStore(
    precision === "second" ? watchSeconds : watchMinutes,
    precision === "second" ? second : minute,
    serverTime,
  );
}
