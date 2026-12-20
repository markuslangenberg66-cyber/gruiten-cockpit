"use client";
import { useState } from "react";
import type { TrafficData } from "@/lib/feeds";
import type { Resource } from "@/lib/use-resource";
import { LoadingCard, Retry } from "./WidgetState";
import { Car, AlertTriangle, Map, Clock, ChevronDown, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

export default function TrafficWidget({ isMorning, traffic }: { isMorning: boolean; traffic: Resource<TrafficData> }) {
  const [expanded, setExpanded] = useState(false);
  const { data, loading, error, retry } = traffic;
  if (loading) return <LoadingCard />;
  if (!data) return (
    <div className="glass-panel p-6">
      <h2 className="text-xs font-bold uppercase tracking-widest font-mono mb-3">Autofahrt</h2>
      <Retry retry={retry}>{error === "missing-key" ? "TomTom-Schlüssel fehlt." : "Fahrzeiten momentan nicht abrufbar."}</Retry>
    </div>
  );

  const { a46, alternative } = data;
  const hasHeavyDelay = a46.delayMin >= 20;
  const hasLightDelay = a46.delayMin >= 5;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={clsx(
        "glass-panel p-6 border transition-colors duration-500",
        hasHeavyDelay ? "border-red-500/50 bg-red-950/20" : "border-white/10"
      )}
    >
      <div 
        className="cursor-pointer group flex flex-col"
        role="button" tabIndex={0} aria-expanded={expanded}
        onKeyDown={event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setExpanded(value => !value);
          }
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xs font-bold opacity-80 uppercase tracking-widest font-mono flex items-center gap-2 group-hover:text-emerald-400 transition-colors">
            <Car className="w-4 h-4" />
            Autofahrt {data.viaA46 && "via A46 "}{isMorning ? '→ Düsseldorf' : '→ Haan'}
            <ChevronDown className={clsx("w-3 h-3 transition-transform ml-1", expanded && "rotate-180")} />
          </h2>
          {hasLightDelay && (
            <div className={clsx(
              "flex items-center gap-1 text-xs px-2 py-1 rounded font-bold border",
              hasHeavyDelay
                ? "bg-red-500/20 text-red-400 border-red-500/30"
                : "bg-orange-500/20 text-orange-400 border-orange-500/30"
            )}>
              <AlertTriangle className="w-3 h-3" /> +{a46.delayMin} Min Stau
            </div>
          )}
        </div>

        {/* Hauptzeit */}
        <div className="flex items-end gap-3 mb-1">
          <span className="text-5xl font-extralight tabular-nums">{a46.travelTimeMin}</span>
          <span className="text-lg opacity-60 mb-1">min</span>
        </div>
        <p className="text-xs opacity-60 mb-1">
          Regulär: {a46.baseTimeMin} min · {a46.lengthKm.toLocaleString("de-DE")} km
        </p>
        <p className="text-xs opacity-60">
          {isMorning ? 'Bahnstr. 56, Haan → Kavalleriestr. 22, Düsseldorf' : 'Kavalleriestr. 22, Düsseldorf → Bahnstr. 56, Haan'}
        </p>

        {/* Ausweichroute – nur bei starkem Stau (≥ 20 Min) */}
        {hasHeavyDelay && alternative && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-5 p-4 rounded-xl bg-amber-950/40 border border-amber-500/30"
          >
            <div className="flex items-center gap-2 text-amber-400 mb-2 font-bold text-xs uppercase tracking-wider">
              <Map className="w-3.5 h-3.5" /> {alternative.travelTimeMin < a46.travelTimeMin ? "Ausweichroute empfohlen" : "Ausweichroute"}
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-amber-200 font-semibold">{alternative.via}</p>
                <p className="text-xs opacity-60 mt-0.5">{alternative.lengthKm.toLocaleString("de-DE")} km ohne Autobahn</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-light text-amber-300 tabular-nums">{alternative.travelTimeMin}</span>
                <span className="text-sm text-amber-300 opacity-70"> min</span>
                {alternative.travelTimeMin < a46.travelTimeMin && (
                  <p className="text-xs text-emerald-400 font-bold mt-0.5">
                    {a46.travelTimeMin - alternative.travelTimeMin} Min schneller
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {hasHeavyDelay && !alternative && (
          <p className="mt-4 text-sm text-amber-300">Ausweichroute momentan nicht abrufbar.</p>
        )}

        {/* Leichte Verzögerung – kleiner Hinweis */}
        {hasLightDelay && !hasHeavyDelay && (
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-xs text-orange-400/80">
            <Clock className="w-3 h-3" />
            Leichte Verzögerung – Ausweichroute wird ab +20 Min angezeigt.
          </div>
        )}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mt-4 pt-4 border-t border-white/10"
          >
            <iframe 
              title="Karte der Pendelstrecke"
              width="100%" 
              height="240" 
              style={{ border: 0, borderRadius: '12px', opacity: 0.8 }} 
              src={`https://maps.google.com/maps?saddr=${encodeURIComponent(isMorning ? 'Bahnstr. 56, 42781 Haan' : 'Kavalleriestraße 22, 40213 Düsseldorf')}&daddr=${encodeURIComponent(isMorning ? 'Kavalleriestraße 22, 40213 Düsseldorf' : 'Bahnstr. 56, 42781 Haan')}&output=embed`}
              allowFullScreen
            />
            <a 
              href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(isMorning ? 'Bahnstr. 56, 42781 Haan' : 'Kavalleriestraße 22, 40213 Düsseldorf')}&destination=${encodeURIComponent(isMorning ? 'Kavalleriestraße 22, 40213 Düsseldorf' : 'Bahnstr. 56, 42781 Haan')}&travelmode=driving`} 
              target="_blank" 
              rel="noopener noreferrer"
              className="mt-3 flex items-center justify-center gap-2 p-3 bg-emerald-500/20 text-emerald-400 rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/10 hover:bg-emerald-500/30 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Live-Route in Navi App starten
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
