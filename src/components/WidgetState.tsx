import type { ReactNode } from "react";

export function LoadingCard() {
  return <div role="status" aria-label="Daten werden geladen" className="glass-panel p-6 animate-pulse bg-white/5 h-40 rounded-xl" />;
}

export function Retry({ children, retry }: { children: ReactNode; retry: () => void }) {
  return (
    <div>
      <p className="text-sm text-orange-300 mb-2">{children}</p>
      <button type="button" onClick={retry} className="text-xs text-white/70 hover:text-white underline underline-offset-2 py-1">
        Jetzt erneut versuchen
      </button>
    </div>
  );
}
