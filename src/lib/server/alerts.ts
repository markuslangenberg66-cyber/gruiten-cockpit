import { z } from "zod";
import { berlinTime, isDay } from "../time";
import type { Route } from "./routes";

export const alertTypes = new Map([
  [1, "Mobiler Blitzer"], [7, "Blitzer-Anhänger"], [20, "Stauende"],
  [21, "Unfall"], [22, "Tagesbaustelle"], [23, "Hindernis"],
]);

// Kleine Ausschnitte vermeiden Sammelmarker. Feste Grenzen geben keine exakten Start- oder Zielorte weiter.
const south = 51.15, north = 51.25, west = 6.75, east = 7.05, middle = 6.9;
export const boxes = [[south, west, north, middle], [south, middle, north, east]].map(b => b.join(","));
const response = z.object({ pois: z.array(z.unknown()).nullable(), message: z.string().nullish() });

const numeric = z.union([z.number(), z.string().trim().min(1)]).pipe(z.coerce.number());
const marker = z.object({
  id: z.union([z.string().min(1), z.number()]).transform(String),
  type: numeric, lat: numeric, lng: numeric,
  address: z.object({ street: z.string().trim().nullish() }).nullish().catch(null),
  street: z.string().trim().nullish().catch(null),
  vmax: numeric.pipe(z.number().int().positive()).nullable().catch(null),
  create_date: z.string().nullish().catch(null),
  confirm_date: z.string().nullish().catch(null),
});

type Point = { latitude: number; longitude: number };

// Näherung in Metern für kurze Segmente im Raum Haan/Düsseldorf.
// Verbindungen zwischen den Endpunkten zweier verschiedener Routen sind keine Straßen.
function nearPath(points: Point[], lat: number, lon: number) {
  const scale = 111_320 * Math.cos(lat * Math.PI / 180);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const x = (lon - a.longitude) * scale, y = (lat - a.latitude) * 111_320;
    const dx = (b.longitude - a.longitude) * scale, dy = (b.latitude - a.latitude) * 111_320;
    const length2 = dx * dx + dy * dy;
    const t = length2 ? Math.min(1, Math.max(0, (x * dx + y * dy) / length2)) : 0;
    if (Math.hypot(x - t * dx, y - t * dy) < 100) return true;
  }
  return false;
}

function reportTime(value?: string | null) {
  if (!value) return null;
  // Die Karte sendet Ortszeit ohne Offset, z. B. „YYYY-MM-DD HH:mm:ss“.
  const day = value.slice(0, 10);
  if (!isDay(day)) return null;
  if (/^[ T]([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value.slice(10))) {
    return `${day} ${value.slice(11, 16)}`;
  }
  if (!z.iso.datetime({ offset: true }).safeParse(value).success) return null;
  const local = berlinTime(Date.parse(value));
  return `${local.day} ${local.time}`;
}

export function alertsFor(data: unknown[], main: Route, alternative: Route | null) {
  const areas = data.flatMap(raw => {
    const parsed = response.safeParse(raw);
    if (!parsed.success || (parsed.data.message?.trim() && !parsed.data.pois?.length)) return [];
    return [parsed.data];
  });
  if (!areas.length) throw new Error("Keine Meldedaten");
  const paths = (route: Route | null) => (route?.legs ?? []).map(l => l.points).filter(p => p.length >= 2);
  const primary = paths(main);
  const secondary = paths(alternative);
  if (!primary.length) throw new Error("Kein Streckenverlauf");
  const routes = [...primary, ...secondary];
  // Randabstand schließt den Suchradius von 100 m mit ein.
  const outside = routes.some(path => path.some(p =>
    p.latitude < south + 0.001 || p.latitude > north - 0.001
    || p.longitude < west + 0.0015 || p.longitude > east - 0.0015
  ));
  let incomplete = !secondary.length || outside || areas.length !== boxes.length || areas.some(area => area.message?.trim());
  const blitzers = [];
  const seen = new Set<string>();
  for (const raw of areas.flatMap(area => area.pois ?? [])) {
    const parsed = marker.safeParse(raw);
    if (!parsed.success) { incomplete = true; continue; }
    const p = parsed.data;
    const typeText = alertTypes.get(p.type);
    // Zusammengefasste Marker (1000+) haben keine exakte Position.
    if (!typeText || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) { incomplete = true; continue; }
    if (seen.has(p.id) || !routes.some(points => nearPath(points, p.lat, p.lng))) continue;
    seen.add(p.id);
    blitzers.push({
      id: p.id, type: p.type, typeText,
      street: p.address?.street || p.street || "Unbekannte Straße",
      vmax: p.vmax,
      confirmDate: reportTime(p.confirm_date) ?? reportTime(p.create_date),
    });
  }
  blitzers.sort((a, b) => (b.confirmDate ?? "").localeCompare(a.confirmDate ?? ""));
  return { blitzers, incomplete };
}
