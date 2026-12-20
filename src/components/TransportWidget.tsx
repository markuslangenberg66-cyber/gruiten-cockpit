"use client";
import { useState } from "react";
import { Train, AlertCircle, Clock, ChevronDown, Footprints } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { berlinTime, dayLabel } from "@/lib/time";
import type { Journey } from "@/lib/feeds";
import type { Resource } from "@/lib/use-resource";
import { hasTrainWarning } from "@/lib/journeys";
import { LoadingCard, Retry } from "./WidgetState";

function TrainTime({ planned, seconds, today }: { planned: string; seconds: number; today: string }) {
  const instant = Date.parse(planned);
  const scheduled = berlinTime(instant);
  const expected = berlinTime(instant + seconds * 1000);
  const delay = Math.round(seconds / 60);
  return (
    <>
      {scheduled.day !== today && <span className="text-xs text-sky-300">{dayLabel(scheduled.day, today)}</span>}
      <time dateTime={planned} className="font-bold text-xl tabular-nums">{scheduled.time}</time>
      {delay !== 0 && (
        <span className="text-xs font-semibold text-orange-300">
          {delay > 0 ? "+" : ""}{delay} Min · {expected.day !== scheduled.day && dayLabel(expected.day, today) + " "}{expected.time}
        </span>
      )}
    </>
  );
}

type Props = {
  isMorning: boolean;
  transport: Resource<{ journeys: Journey[] }>;
  journeys: Journey[];
  today: string;
};

export default function TransportWidget({ isMorning, transport, journeys, today }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (transport.loading) return <LoadingCard />;
  const label = isMorning ? "Haan-Gruiten → Düsseldorf Hbf" : "Düsseldorf Hbf → Haan-Gruiten";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="glass-panel min-w-0 p-4 sm:p-5"
    >
      <h2 className="text-xs font-bold mb-1 opacity-80 uppercase tracking-widest font-mono flex items-center gap-2">
        <Train className="w-4 h-4" /> S-Bahn Monitor
      </h2>
      <p className="text-xs opacity-70 mb-4">{label}</p>
      {!journeys.length && (
        <Retry retry={transport.retry}>
          {transport.error ? "ÖPNV-Daten momentan nicht abrufbar." : "Derzeit keine passenden S8- oder S28-Verbindungen."}
        </Retry>
      )}

      <div className="space-y-3">
        {journeys.map(journey => {
          const { plannedDeparture, plannedArrival, cancelled, legs } = journey;
          const duration = Math.round((Date.parse(plannedArrival) - Date.parse(plannedDeparture)) / 60_000);
          const id = [label, plannedDeparture, plannedArrival, ...legs.map(l => l.name + l.destination)].join("|");
          const open = expanded === id;
          const transferWarning = hasTrainWarning(journey) && !cancelled && journey.delay <= 600 && journey.arrivalDelay <= 600;
          return (
            <div key={id} className="pb-2 border-b border-white/10 last:border-0 last:pb-0">
              <button
                type="button" aria-expanded={open} aria-label={`Details ${journey.line} um ${berlinTime(Date.parse(plannedDeparture)).time}`}
                className="w-full flex justify-between gap-2 items-start text-left cursor-pointer hover:bg-white/5 py-2 rounded"
                onClick={() => setExpanded(open ? null : id)}
              >
                <span className="flex flex-col items-start gap-1">
                  <TrainTime planned={plannedDeparture} seconds={cancelled ? 0 : journey.delay} today={today} />
                  <span className="text-xs opacity-80 font-semibold flex items-center gap-1">
                    {journey.line}
                    <ChevronDown className={clsx("w-3 h-3 shrink-0 transition-transform", open && "rotate-180")} />
                  </span>
                  {cancelled && (
                    <span className="text-xs text-red-300 font-bold bg-red-500/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Ausfall
                    </span>
                  )}
                  {transferWarning && <span className="text-xs text-orange-300">Verspätung beim Umstieg</span>}
                </span>
                <span className="text-right flex flex-col items-end gap-1">
                  <TrainTime planned={plannedArrival} seconds={cancelled ? 0 : journey.arrivalDelay} today={today} />
                  <span className="text-xs opacity-70 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {duration} min
                  </span>
                </span>
              </button>
              <AnimatePresence>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }} className="overflow-hidden"
                  >
                    <div className="mt-2 pl-3 ml-2 border-l-2 border-white/10 space-y-3 py-2 text-xs">
                      {legs.map((leg, index) => (
                        <div key={index} className="relative">
                          <div className="absolute -left-[17px] top-1 w-2 h-2 rounded-full bg-slate-500 ring-4 ring-[#0b0f19]" />
                          <div className="flex justify-between flex-wrap gap-1 mb-0.5">
                            <span className="font-semibold flex items-center gap-1 text-emerald-300">
                              {leg.name === "Fußweg" ? <Footprints className="w-3 h-3" /> : <Train className="w-3 h-3" />}
                              {leg.name}
                            </span>
                            <span className="tabular-nums font-mono opacity-75">
                              {berlinTime(Date.parse(leg.plannedDeparture)).time} – {berlinTime(Date.parse(leg.plannedArrival)).time}
                            </span>
                          </div>
                          <p className="opacity-70">{leg.origin} → {leg.destination}</p>
                          {leg.cancelled ? <p className="text-red-300">Ausfall</p> : (
                            <p className="text-white/60">
                              {leg.realtime ? "Echtzeit" : "Fahrplan"}
                              {leg.departureDelay >= 30 && ` · Abfahrt +${Math.round(leg.departureDelay / 60)} Min`}
                              {leg.arrivalDelay >= 30 && ` · Ankunft +${Math.round(leg.arrivalDelay / 60)} Min`}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-white/60 mt-4">
        <a className="text-emerald-300 underline" href="https://www.vrr.de/" target="_blank" rel="noopener noreferrer">VRR</a>
        {" · "}Fahrplanauskünfte werden durch den Lizenzgeber zur Verfügung gestellt. Alle Angaben ohne Gewähr.
      </p>
    </motion.div>
  );
}
