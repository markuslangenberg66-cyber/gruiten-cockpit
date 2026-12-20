"use client";
import { Camera, MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { dayLabel } from "@/lib/time";
import { useResource } from "@/lib/use-resource";
import { feeds } from "@/lib/feeds";
import type { Direction } from "@/lib/server/http";
import { LoadingCard, Retry } from "./WidgetState";

export default function BlitzerWidget({ direction, today }: { direction: Direction; today: string }) {
  const { data, loading, retry } = useResource(feeds.blitzer, today, direction);
  if (loading) return <LoadingCard />;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="glass-panel p-6"
    >
      <h2 className="text-xs font-bold mb-4 opacity-80 uppercase tracking-widest font-mono flex items-center gap-2">
        <Camera className="w-4 h-4 text-rose-400" /> Blitzer- &amp; Gefahren-Melder
      </h2>
      {!data && <Retry retry={retry}>Streckenmeldungen momentan nicht abrufbar.</Retry>}
      {data?.incomplete && (
        <p className="text-sm text-amber-300 mb-2">Strecke nur teilweise geprüft. Die Angaben können unvollständig sein.</p>
      )}
      {data && !data.incomplete && !data.blitzers.length && (
        <p className="text-emerald-300 text-sm">Keine aktuellen Meldungen auf der Strecke.</p>
      )}
      <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
        {data?.blitzers.slice(0, 5).map(report => (
          <div key={report.id} className="p-3 rounded-lg border flex flex-col gap-1 bg-rose-950/20 border-rose-500/20">
            <div className="flex justify-between items-start">
              <span className="text-sm font-semibold text-rose-300">{report.typeText}</span>
              {report.vmax && (
                <span className="flex items-center justify-center font-bold text-xs ring-2 ring-rose-500 rounded-full w-6 h-6 bg-white text-black">
                  {report.vmax}
                </span>
              )}
            </div>
            <span className="text-xs opacity-80 flex items-center gap-1.5 mt-0.5">
              <MapPin className="w-3 h-3 opacity-60 flex-shrink-0" />
              <span className="truncate">{report.street}</span>
            </span>
            {report.confirmDate && (
              <span className="text-xs opacity-60 mt-1">
                {dayLabel(report.confirmDate.slice(0, 10), today)} · {report.confirmDate.slice(11)} Uhr
              </span>
            )}
          </div>
        ))}
      </div>
    </motion.div>
  );
}
