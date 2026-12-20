"use client";
import { dayLabel } from "@/lib/time";
import { feeds, type WeatherData } from "@/lib/feeds";
import { useResource } from "@/lib/use-resource";
import { LoadingCard, Retry } from "./WidgetState";
import { Sun, Cloud, CloudRain, CloudSnow, CloudLightning, Droplets, Wind } from 'lucide-react';
import { motion } from 'framer-motion';

// ── WMO-Wettercode → Icon & Textbeschreibung ─────────────────────────────
function WeatherIcon({ code, size = "md" }: { code: number; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "w-10 h-10" : size === "sm" ? "w-5 h-5" : "w-7 h-7";
  if (code <= 1)  return <Sun className={`${cls} text-yellow-400`} />;
  if (code <= 3)  return <Cloud className={`${cls} text-gray-300`} />;
  if (code <= 48) return <Cloud className={`${cls} text-gray-400`} />;
  if (code <= 57) return <Droplets className={`${cls} text-blue-300`} />;  // Nieselregen
  if (code <= 67) return <CloudRain className={`${cls} text-blue-400`} />;
  if (code <= 77) return <CloudSnow className={`${cls} text-sky-200`} />;
  if (code <= 82) return <CloudRain className={`${cls} text-blue-500`} />;
  if (code <= 86) return <CloudSnow className={`${cls} text-sky-200`} />;
  if (code <= 99) return <CloudLightning className={`${cls} text-purple-400`} />;
  return <Cloud className={cls} />;
}

function weatherLabel(code: number): string {
  if (code <= 0)  return "Klar";
  if (code <= 1)  return "Sonnig";
  if (code <= 3)  return "Bewölkt";
  if (code <= 48) return "Nebel";
  if (code <= 57) return "Nieselregen";
  if (code <= 67) return "Regen";
  if (code <= 77) return "Schnee";
  if (code <= 82) return "Schauer";
  if (code <= 86) return "Schneeschauer";
  if (code <= 99) return "Gewitter";
  return "–";
}

function pollenLabel(levels: WeatherData["pollen"]) {
  if (!levels) return "Pollenprognose für Haan nicht verfügbar";
  const { name, value } = levels[0];
  if (!value) return "Haan · Keine Pollen in der Prognose für die erfassten Arten";
  const amount = value < 0.1 ? "< 0,1" : value.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return `Haan · Höchster Pollenwert für ${name} mit ${amount} Körnern/m³`;
}

export default function WeatherWidget({ isMorning, today }: { isMorning: boolean; today: string }) {
  const { data, loading, retry } = useResource(feeds.weather, today);
  if (loading) return <LoadingCard />;
  if (!data) return (
    <div className="glass-panel min-w-0 p-4 sm:p-5">
      <h2 className="text-xs font-bold uppercase tracking-widest font-mono mb-3">Wetter &amp; Pollen</h2>
      <Retry retry={retry}>Wetterdaten momentan nicht abrufbar.</Retry>
    </div>
  );
  const { forecast } = data;
  const cities = [{ label: "Haan", current: data.haan }, { label: "Düsseldorf", current: data.dus }];
  if (!isMorning) cities.reverse();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-panel p-6"
    >
      <h2 className="text-xs font-bold mb-4 opacity-80 uppercase tracking-widest font-mono flex items-center gap-2">
        <Sun className="w-4 h-4" /> Wetter &amp; Pollen
      </h2>

      {/* ── Aktuell: 2 Städte ── */}
      <div className="grid grid-cols-2 gap-4 mb-5">
        {cities.map(({ label, current }, i) => (
          <div key={label} className={`min-w-0 flex flex-col items-center ${i ? "border-l border-white/10 pl-2" : ""}`}>
            <p className="text-xs opacity-70 mb-2 text-center">{label} {i ? "(Ziel)" : "(Start)"}</p>
            {current ? (
              <>
                <WeatherIcon code={current.weather_code} size={i ? "md" : "lg"} />
                <p className={`font-light mt-2 ${i ? "text-xl" : "text-3xl"}`}>{current.temperature_2m.toLocaleString("de-DE")}°C</p>
                <p className="text-xs opacity-60 mt-1">{weatherLabel(current.weather_code)}</p>
              </>
            ) : <p className="text-xs text-amber-300">Nicht verfügbar</p>}
          </div>
        ))}
      </div>

      {/* ── 3-Tage-Prognose Haan ── */}
      {forecast.length > 0 && (
        <>
          <div className="border-t border-white/10 pt-4 mb-3">
            <p className="text-xs opacity-50 uppercase tracking-widest font-mono mb-3">Prognose · Haan</p>
            <div className="grid grid-cols-3 gap-2">
              {forecast.map(day => (
                <div
                  key={day.day}
                  className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/5 border border-white/10"
                >
                  <span className="text-xs text-center opacity-70 font-medium">{dayLabel(day.day)}</span>
                  <WeatherIcon code={day.code} size="sm" />
                  <div className="flex items-center gap-1 text-xs">
                    <span className="text-orange-300 font-semibold">{day.max}°</span>
                    <span className="opacity-30">/</span>
                    <span className="opacity-50">{day.min}°</span>
                  </div>
                  {day.rain !== null && day.rain > 0 && (
                    <span className="text-[10px] text-blue-400 opacity-80 flex items-center gap-0.5">
                      <Droplets className="w-2.5 h-2.5" />{day.rain.toLocaleString("de-DE", {maximumFractionDigits: 1})} mm
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── Pollenflug ── */}
      <div className="pt-3 border-t border-white/10 text-sm flex gap-2 items-center text-teal-300">
        <Wind className="w-4 h-4 flex-shrink-0" />
        <span>{pollenLabel(data.pollen)}</span>
      </div>
    </motion.div>
  );
}
