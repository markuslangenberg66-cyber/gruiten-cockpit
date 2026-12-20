import { z } from "zod";
import type { Journey } from "../feeds";
import { berlinTime } from "../time";
import type { Direction } from "./http";

// Globale Haltestellen-IDs (DHID). Haan-Gruiten und Haan Bf sind verschiedene Bahnhöfe.
const GRUITEN = "de:05158:13970";
const DUS_HBF = "de:05111:18235";

export function tripUrl(direction: Direction, now: number) {
  const { day, time } = berlinTime(now);
  const outbound = direction === "outbound";
  const url = new URL(process.env.VRR_TRIP_URL || "https://openservice.vrr.de/openservice/XML_TRIP_REQUEST2");
  const params = {
    outputFormat: "rapidJSON", version: "11.0.6.72", language: "de",
    type_origin: "stop", name_origin: outbound ? GRUITEN : DUS_HBF,
    type_destination: "stop", name_destination: outbound ? DUS_HBF : GRUITEN,
    itdDate: day.replaceAll("-", ""), itdTime: time.replace(":", ""),
    itdTripDateTimeDepArr: "dep", useRealtime: "1", calcNumberOfTrips: "8",
    calcOneDirection: "1", ptOptionsActive: "1", itOptionsActive: "1", useProxFootSearch: "0",
    // VRR liefert nur ein kurzes Fenster. S-Bahn, Regionalzug zum Umsteigen und Ersatzverkehr.
    includedMeans: "checkbox", inclMOT_1: "1", inclMOT_13: "1", inclMOT_17: "1",
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}

const text = z.string().trim().nullish();
const timestamp = z.iso.datetime({ offset: true }).nullish();
const status = z.array(z.string()).nullish();
const location = z.object({
  name: z.string().trim().min(1),
  departureTimePlanned: timestamp, departureTimeEstimated: timestamp,
  arrivalTimePlanned: timestamp, arrivalTimeEstimated: timestamp,
  isCancelled: z.boolean().optional(), realtimeStatus: status,
  properties: z.object({ realtimeStatus: status }).nullish(),
});
const service = z.object({
  name: text, number: text, product: z.object({ name: text }).nullish(),
});
const leg = z.object({
  origin: location, destination: location, transportation: service.nullish(),
  realtimeStatus: status, isCancelled: z.boolean().optional(), isRealtimeControlled: z.boolean().optional(),
});
const trip = z.object({ legs: z.array(leg).min(1), isCancelled: z.boolean().optional() });

function cancelledStop(stop: z.infer<typeof location>, action: "ARRIVAL" | "DEPARTURE") {
  return stop.isCancelled || [...(stop.realtimeStatus ?? []), ...(stop.properties?.realtimeStatus ?? [])]
    .some(s => s === "TRIP_CANCELLED" || s === "NO_CALL_AT_STOP" || s === `${action}_CANCELLED`);
}

function readLeg(input: z.infer<typeof leg>) {
  const { origin, destination, transportation: vehicle } = input;
  const plannedDeparture = origin.departureTimePlanned ?? origin.departureTimeEstimated;
  const plannedArrival = destination.arrivalTimePlanned ?? destination.arrivalTimeEstimated;
  if (!plannedDeparture || !plannedArrival || Date.parse(plannedArrival) < Date.parse(plannedDeparture)) {
    throw new Error("Unvollständige Fahrzeiten");
  }
  const actual = origin.departureTimeEstimated ?? plannedDeparture;
  const arrival = destination.arrivalTimeEstimated ?? plannedArrival;
  const name = vehicle?.number || vehicle?.name || "Fußweg";
  const description = [name, vehicle?.name, vehicle?.product?.name].join(" ");
  const match = /\bS\s*(8|28)\b/i.exec(description);
  const line = match ? `S${match[1]}` : null;
  const cancelled = !!(input.isCancelled || input.realtimeStatus?.includes("TRIP_CANCELLED")
    || cancelledStop(origin, "DEPARTURE") || cancelledStop(destination, "ARRIVAL"));
  return {
    name, line, origin: origin.name, destination: destination.name, plannedDeparture, plannedArrival,
    replacement: /\bSEV\b|Ersatzverkehr|Ersatzbus|\bBus\s+S/i.test(description),
    cancelled, realtime: !!input.isRealtimeControlled,
    departureDelay: (Date.parse(actual) - Date.parse(plannedDeparture)) / 1000,
    arrivalDelay: (Date.parse(arrival) - Date.parse(plannedArrival)) / 1000,
  };
}

function readTrip(input: z.infer<typeof trip>) {
  const legs = input.legs.map(readLeg);
  const first = legs[0];
  const last = legs[legs.length - 1];
  if (Date.parse(last.plannedArrival) < Date.parse(first.plannedDeparture)) throw new Error("Fahrzeit ungültig");
  if (!legs.some(l => l.line)) return null;
  const lines = legs.filter(l => l.name !== "Fußweg").map(l =>
    l.line && l.replacement ? `${l.line} (Ersatzbus)` : l.line ?? l.name
  );
  return {
    plannedDeparture: first.plannedDeparture,
    plannedArrival: last.plannedArrival,
    line: lines.join(" → "),
    delay: first.departureDelay,
    arrivalDelay: last.arrivalDelay,
    cancelled: !!input.isCancelled || legs.some(l => l.cancelled),
    legs,
  };
}

export function parseJourneys(data: unknown) {
  const { journeys } = z.object({ journeys: z.array(z.unknown()) }).parse(data);
  const results: Journey[] = [];
  let valid = 0;
  for (const item of journeys) {
    const parsed = trip.safeParse(item);
    if (!parsed.success) continue;
    try {
      const row = readTrip(parsed.data);
      valid++;
      if (row) results.push(row);
    } catch {
      // Eine defekte Verbindung soll die anderen Abfahrten nicht verdecken.
    }
  }
  if (journeys.length && !valid) throw new Error("Ungültige Fahrplandaten");
  return { journeys: results };
}
