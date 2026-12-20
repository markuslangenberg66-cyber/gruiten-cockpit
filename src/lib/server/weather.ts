import { z } from "zod";
import { isDay, shiftDay } from "../time";

const weatherCode = z.number().int().min(0).max(99);
const current = z.object({ temperature_2m: z.number(), weather_code: weatherCode });
const values = z.array(z.unknown());
const daily = z.object({
  time: values, weather_code: values, temperature_2m_min: values, temperature_2m_max: values,
  precipitation_sum: values.optional().catch(undefined),
});
const weather = z.object({
  current: current.nullable().catch(null),
  daily: daily.nullable().catch(null),
});

export const pollenTypes = {
  alder_pollen: "Erle",
  birch_pollen: "Birke",
  grass_pollen: "Gräser",
  mugwort_pollen: "Beifuß",
  olive_pollen: "Olive",
  ragweed_pollen: "Ambrosia",
};

function pollenForecast(raw: unknown) {
  const parsed = z.object({ current: z.record(z.string(), z.unknown()) }).safeParse(raw);
  if (!parsed.success) return null;
  const levels = Object.entries(pollenTypes).flatMap(([key, name]) => {
    const value = parsed.data.current[key];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? [{ name, value }] : [];
  });
  if (!levels.length) return null;
  return levels.sort((a, b) => b.value - a.value);
}

function forecast(daily: z.infer<typeof weather>["daily"], today: string) {
  if (!daily) return [];
  const last = shiftDay(today, 3);
  const seen = new Set<string>();
  const days = [];
  for (const [i, day] of daily.time.entries()) {
    if (!isDay(day) || day <= today || day > last || seen.has(day)) continue;
    const min = daily.temperature_2m_min[i];
    const max = daily.temperature_2m_max[i];
    const rain = daily.precipitation_sum?.[i];
    const code = weatherCode.safeParse(daily.weather_code[i]);
    if (typeof min !== "number" || typeof max !== "number" || !code.success) continue;
    seen.add(day);
    days.push({
      day, code: code.data, min: Math.round(min), max: Math.round(max),
      rain: typeof rain === "number" && rain >= 0 ? rain : null,
    });
  }
  return days.sort((a, b) => a.day.localeCompare(b.day));
}

export function weatherFor(haanData: unknown, dusData: unknown, pollen: unknown, today: string) {
  const haan = weather.safeParse(haanData).data;
  const dus = weather.safeParse(dusData).data;
  const days = forecast(haan?.daily ?? null, today);
  if (!haan?.current && !dus?.current && !days.length) throw new Error("Keine Wetterdaten");
  return {
    haan: haan?.current ?? null, dus: dus?.current ?? null,
    forecast: days, pollen: pollenForecast(pollen),
  };
}
