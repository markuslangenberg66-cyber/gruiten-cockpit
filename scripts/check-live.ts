// Freiwilliger, einmaliger Live-Test. Keine Schlüssel oder Rohantworten ausgeben.
import { GET as calendar } from "../src/app/api/calendar/route";
import { GET as traffic } from "../src/app/api/traffic/route";
import { GET as blitzer } from "../src/app/api/blitzer/route";
import { GET as gas } from "../src/app/api/gas/route";
import { GET as transport } from "../src/app/api/transport/route";
import { GET as weather } from "../src/app/api/weather/route";
import { GET as news } from "../src/app/api/news/route";
import { feeds, type Feed } from "../src/lib/feeds";
import { nextJourneys } from "../src/lib/journeys";
import { berlinTime } from "../src/lib/time";

const now = Date.now();
const time = berlinTime(now);
const direction = time.isMorning ? "outbound" : "inbound";

async function check<T>(
  feed: Feed<T>, get: (request: Request) => Promise<Response>, describe: (data: T) => string,
) {
  try {
    const response = await get(new Request(`http://localhost${feed.url}?direction=${direction}`));
    const data = await response.json();
    if (!response.ok) {
      console.error(feed.url, data.code === "MISSING_KEY" ? "Schlüssel fehlt" : "Quelle nicht verfügbar");
      process.exitCode = 1;
      return;
    }
    const result = feed.schema.parse(data);
    console.log(feed.url, "–", describe(result));
  } catch {
    console.error(feed.url, "– unerwartetes Antwortformat oder Fehler beim Abruf");
    process.exitCode = 1;
  }
}

console.log("Live-Prüfung", time.day, time.time, time.isMorning ? "Hinfahrt" : "Rückfahrt");
void Promise.all([
  check(feeds.calendar, calendar, d => [
    `${d.events.length} Abfuhrtermine`,
    d.areaVerified ? "Bezirk bestätigt" : "Zuordnung ungeprüft",
    d.missingYear ? `keine Termine für ${d.missingYear}` : "",
  ].filter(Boolean).join(" · ")),
  check(feeds.traffic, traffic, d => d.alternative ? "beide Routen abrufbar" : "nur Hauptroute abrufbar"),
  check(feeds.blitzer, blitzer, d => d.incomplete ? "teilweise geprüft" : "Streckenabgleich vollständig"),
  check(feeds.gas, gas, d => d.status === "open" ? "geöffnet" : "geschlossen"),
  check(feeds.transport, transport, d => `${nextJourneys(d.journeys, now).length} passende Abfahrten`),
  check(feeds.weather, weather, d => `${Number(!!d.haan) + Number(!!d.dus)} Orte · ${d.forecast.length} Tage · ${d.pollen?.length ?? 0} Pollenarten`),
  check(feeds.news, news, d => `${d.length} Meldungen`),
]);
