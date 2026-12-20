import { calendarFor, collectionArea } from "@/lib/server/calendar";
import { api, cached, fetchJson } from "@/lib/server/http";
import { berlinTime } from "@/lib/time";

const base = "https://mymuell.jumomind.com/mmapp/api.php?city_id=21804";
// Einmal pro Berliner Tag prüfen. Änderungen werden auch ohne Neustart übernommen.
const district = cached(86_400, async () => {
  const list = await fetchJson(`${base}&r=streets`, 3_000).catch(() => null);
  if (list === null) return null;
  return collectionArea(list);
});
let lastKnownArea = "40";

const calendar = cached(3600, async () => {
  const area = await district("haan");
  // Nur bei Nichterreichbarkeit zurückfallen. Bei widersprüchlicher Zuordnung keine Termine raten.
  if (area !== null) lastKnownArea = area;
  const data = await fetchJson(`${base}&r=dates&area_id=${lastKnownArea}`);
  return { ...calendarFor(data, berlinTime(Date.now()).day), areaVerified: area !== null };
});

export function GET() {
  return api(() => calendar("haan"), "Abfuhrtermine momentan nicht abrufbar.");
}
