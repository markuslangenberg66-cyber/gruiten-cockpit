import { api, cached, fetchJson } from "@/lib/server/http";
import { pollenTypes, weatherFor } from "@/lib/server/weather";
import { berlinTime } from "@/lib/time";

const forecast = "https://api.open-meteo.com/v1/forecast";
const air = "https://air-quality-api.open-meteo.com/v1/air-quality";
const haan = "latitude=51.196&longitude=7.009";
const dus = "latitude=51.2277&longitude=6.7735";
const current = "current=temperature_2m,weather_code&timezone=Europe%2FBerlin";
const daily = "daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=4";

const weather = cached(600, async () => {
  // Ausfall einer Stadt oder der Pollenprognose lässt die übrigen Angaben nutzbar.
  const [home, office, pollen] = await Promise.all([
    fetchJson(`${forecast}?${haan}&${current}&${daily}`).catch(() => null),
    fetchJson(`${forecast}?${dus}&${current}`).catch(() => null),
    fetchJson(`${air}?${haan}&current=${Object.keys(pollenTypes).join(",")}&timezone=Europe%2FBerlin`).catch(() => null),
  ]);
  return weatherFor(home, office, pollen, berlinTime(Date.now()).day);
});

export function GET() {
  return api(() => weather("route"), "Wetterdaten momentan nicht abrufbar.");
}
