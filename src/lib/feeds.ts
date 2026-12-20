import * as z from "zod/mini";
import { isDay } from "./time";

// Ein lange geöffneter Tab kann nach einem Serverupdate ein anderes Antwortformat sehen.
// Diese Grenzen gelten für die schlanken Cockpit-Antworten, unabhängig vom Format der Anbieter.
const timestamp = z.iso.datetime({ offset: true });
const day = z.iso.date();
const times = { plannedDeparture: timestamp, plannedArrival: timestamp };
const journey = z.object({
  ...times, delay: z.number(), arrivalDelay: z.number(), cancelled: z.boolean(), line: z.string(),
  legs: z.array(z.object({
    ...times, name: z.string(), origin: z.string(), destination: z.string(),
    departureDelay: z.number(), arrivalDelay: z.number(), cancelled: z.boolean(), realtime: z.boolean(),
  })).check(z.minLength(1)),
});
const duration = { travelTimeMin: z.number(), lengthKm: z.number() };
const traffic = z.object({
  viaA46: z.boolean(),
  a46: z.object({ ...duration, delayMin: z.number(), baseTimeMin: z.number() }),
  alternative: z.nullable(z.object({ ...duration, via: z.string() })),
});
const alerts = z.object({
  incomplete: z.boolean(),
  blitzers: z.array(z.object({
    id: z.string(), typeText: z.string(), street: z.string(), vmax: z.nullable(z.number()),
    confirmDate: z.nullable(z.string().check(
      z.regex(/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/), z.refine(value => isDay(value.slice(0, 10))),
    )),
  })),
});
const calendar = z.object({
  events: z.array(z.object({ day, summary: z.string(), description: z.string() })),
  missingYear: z.nullable(z.string()), areaVerified: z.boolean(),
});
const gas = z.object({
  status: z.enum(["open", "closed"]), e5: z.nullable(z.number()), e10: z.nullable(z.number()),
});
const current = z.nullable(z.object({ temperature_2m: z.number(), weather_code: z.number() }));
const weather = z.object({
  haan: current, dus: current,
  forecast: z.array(z.object({
    day, min: z.number(), max: z.number(), code: z.number(), rain: z.nullable(z.number()),
  })),
  pollen: z.nullable(z.array(z.object({ name: z.string(), value: z.number() })).check(z.minLength(1))),
});
const news = z.array(z.object({
  title: z.string(), link: z.url({ protocol: /^https$/ }), source: z.string(), pubDate: z.nullable(timestamp),
}));

export type Feed<T> = { url: string; minutes: number; schema: z.ZodMiniType<T>; forWarnings?: boolean };
export type Journey = z.infer<typeof journey>;
export type TrafficData = z.infer<typeof traffic>;
export type WeatherData = z.infer<typeof weather>;

export const feeds = {
  calendar: { url: "/api/calendar", minutes: 60, schema: calendar },
  transport: { url: "/api/transport", minutes: 5, schema: z.object({ journeys: z.array(journey) }), forWarnings: true },
  traffic: { url: "/api/traffic", minutes: 10, schema: traffic, forWarnings: true },
  blitzer: { url: "/api/blitzer", minutes: 5, schema: alerts },
  gas: { url: "/api/gas", minutes: 15, schema: gas },
  news: { url: "/api/news", minutes: 15, schema: news },
  weather: { url: "/api/weather", minutes: 30, schema: weather },
};
