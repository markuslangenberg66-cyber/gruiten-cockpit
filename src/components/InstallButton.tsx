"use client";
import { useState, useEffect } from "react";
import { Download } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<unknown> };

export default function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Ein gesperrter Speicher kann schon beim Zugriff auf navigator.serviceWorker werfen.
    async function register() {
      try {
        await navigator.serviceWorker?.register("/sw.js");
      } catch {
        // Das Cockpit funktioniert auch ohne Installation.
      }
    }
    void register();
    function offer(event: Event) {
      if (!("prompt" in event) || typeof event.prompt !== "function") return;
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (!prompt) return message ? <p role="status" className="text-sm text-amber-300">{message}</p> : null;

  async function install() {
    // Der Browser lässt jeden Installationsdialog nur einmal zu.
    setPrompt(null);
    setMessage("");
    try {
      await prompt?.prompt();
    } catch {
      setMessage("Installation momentan nicht möglich. Bitte über das Browsermenü versuchen.");
    }
  }

  return (
    <button type="button" onClick={install}
      className="flex items-center justify-center gap-2 p-3 mt-4 w-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-xl hover:bg-emerald-500/30 transition-colors font-semibold shadow-lg shadow-emerald-500/10"
    >
      <Download className="w-5 h-5" />
      Als Smartphone-App installieren
    </button>
  );
}
