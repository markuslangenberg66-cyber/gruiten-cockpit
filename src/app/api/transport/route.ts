import { api, cached, directionOf, fetchJson, type Direction } from "@/lib/server/http";
import { parseJourneys, tripUrl } from "@/lib/server/transport";

const departures = cached(30, async (direction: Direction) => {
  const data = await fetchJson(tripUrl(direction, Date.now()));
  return parseJourneys(data);
});

export function GET(request: Request) {
  return api(() => departures(directionOf(request)), "ÖPNV-Daten momentan nicht abrufbar.");
}
