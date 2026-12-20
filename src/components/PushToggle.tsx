"use client";
import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";
import { notificationsEnabled, notify, saveNotifications, subscribeNotifications } from "@/lib/notifications";

export default function PushToggle() {
  const enabled = useSyncExternalStore(subscribeNotifications, notificationsEnabled, () => false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      if (enabled) {
        saveNotifications(false);
        return;
      }
      if (typeof Notification === "undefined" || !Notification.requestPermission) {
        setMessage("Dieser Browser unterstützt hier keine Mitteilungen.");
        return;
      }
      const permission = Notification.permission === "granted"
        ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Bitte Mitteilungen im Browser erlauben.");
        return;
      }
      saveNotifications(true);
      const sent = await notify("Gruitener Cockpit", "Bei geöffnetem Cockpit erhältst du Hinweise zu Stau und Zugstörungen.");
      if (!sent) {
        saveNotifications(false);
        setMessage("Dieser Browser kann keine Mitteilungen anzeigen.");
      }
    } catch {
      setMessage("Mitteilungen oder Browserspeicher sind gesperrt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button" aria-pressed={enabled} disabled={busy} onClick={toggle}
        title="Mitteilungen bei geöffnetem Cockpit"
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
          enabled
            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_15px_rgba(52,211,153,0.3)]"
            : "bg-white/5 text-white/60 border border-white/10 hover:bg-white/10"
        }`}
      >
        {enabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
        {enabled ? "Push: Aktiv" : "Push"}
      </button>
      {message && <p role="status" className="max-w-40 text-right text-xs text-amber-300">{message}</p>}
    </>
  );
}
