"use client";
import { useEffect } from "react";
import { useClock } from "@/lib/use-clock";
import { berlinTime } from "@/lib/time";
import { useResource } from "@/lib/use-resource";
import { notify } from "@/lib/notifications";
import { hasTrainWarning, nextJourneys } from "@/lib/journeys";
import { feeds } from "@/lib/feeds";
import WeatherWidget from '@/components/WeatherWidget';
import TrafficWidget from '@/components/TrafficWidget';
import TransportWidget from '@/components/TransportWidget';
import CalendarWidget from '@/components/CalendarWidget';
import PushToggle from '@/components/PushToggle';
import LiveClock from '@/components/LiveClock';
import BlitzerWidget from '@/components/BlitzerWidget';
import InstallButton from '@/components/InstallButton';
import GasWidget from '@/components/GasWidget';
import NewsWidget from '@/components/NewsWidget';
import { ShieldAlert, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Dashboard() {
  const now = useClock("minute");
  const time = now === null ? null : berlinTime(now);
  const isMorning = time?.isMorning ?? true;
  const direction = isMorning ? "outbound" : "inbound";
  const traffic = useResource(feeds.traffic, time?.day, time ? direction : null);
  const transport = useResource(feeds.transport, time?.day, time ? direction : null);
  const journeys = nextJourneys(transport.data?.journeys ?? [], now ?? 0);
  const trafficWarn = (traffic.data?.a46.delayMin ?? 0) >= 20;
  const trainWarn = journeys.some(hasTrainWarning);
  const hasWarning = trafficWarn || trainWarn;

  useEffect(() => {
    if (trafficWarn) void notify("Stauwarnung", "Mindestens 20 Minuten Stau auf der Strecke. Bitte Ausweichroute prüfen.");
  }, [trafficWarn]);

  useEffect(() => {
    if (trainWarn) void notify("Zugausfall oder Verspätung", "Störung im ÖPNV zwischen Haan und Düsseldorf.");
  }, [trainWarn]);

  return (
    <div className="space-y-4 sm:space-y-6">

      {/* ── Header ── */}
      <motion.header
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-start justify-between gap-3"
      >
        {/* Links: Titel + Fokus-Label */}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight
                         bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-200
                         leading-tight">
            Gruitener Cockpit
          </h1>
          <p className="text-xs sm:text-sm font-medium opacity-70 mt-1 flex items-center gap-1.5">
            {!time ? "Haan ↔ Düsseldorf" : isMorning
              ? <><Sun className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" /> Hinfahrt nach Düsseldorf</>
              : <><Moon className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" /> Rückfahrt nach Haan</>
            }
          </p>
        </div>

        {/* Rechts: Uhr + Push-Toggle */}
        <div className="flex flex-col items-end gap-2 max-w-[50%] text-right">
          <LiveClock />
          <PushToggle />
        </div>
      </motion.header>

      {/* ── Warnbanner ── */}
      <AnimatePresence>
        {hasWarning && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-red-900/40 border border-red-500/50 rounded-xl p-3 sm:p-4 flex gap-3 items-start text-red-200">
              <ShieldAlert className="w-6 h-6 flex-shrink-0 mt-0.5 text-red-400" />
              <div>
                <h3 className="font-bold text-base text-white leading-tight">Pendler-Warnung!</h3>
                <p className="text-xs sm:text-sm opacity-90 mt-1">
                  {trafficWarn && trainWarn
                    ? "Stau auf der Straße und Störungen im ÖPNV. Beide Routen sind beeinträchtigt."
                    : trafficWarn
                    ? "Mindestens 20 Min Stau auf der Strecke. Ausweichroute prüfen."
                    : "Zugausfall oder Verspätung auf der Strecke. Ggf. auf Pkw ausweichen."}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {time && now !== null && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="md:col-span-1 lg:col-span-2 min-w-0 space-y-4 sm:space-y-6">
            <TrafficWidget isMorning={isMorning} traffic={traffic} />
            <BlitzerWidget direction={direction} today={time.day} />
            <GasWidget today={time.day} />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <TransportWidget isMorning={isMorning} transport={transport} journeys={journeys} today={time.day} />
              <WeatherWidget isMorning={isMorning} today={time.day} />
            </div>
          </div>
          <div className="min-w-0 space-y-4 sm:space-y-6">
            <CalendarWidget today={time.day} />
            <NewsWidget now={now} today={time.day} />
          </div>
        </div>
      )}

      <div className="md:max-w-md mx-auto">
         <InstallButton />
      </div>

      <footer className="pt-4 pb-2 text-center text-xs text-white/60">
        TomTom · Tankerkönig · Blitzer.de · MyMüll · RP Online ·{" "}
        <a className="underline" href="https://open-meteo.com/">Open-Meteo</a> ·{" "}
        <a className="underline" href="https://confluence.ecmwf.int/spaces/CKB/pages/202173092/CAMS+Regional+European+air+quality+analysis+and+forecast+data+documentation">
          CAMS ENSEMBLE
        </a>
      </footer>
    </div>
  );
}
