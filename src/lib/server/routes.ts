import { z } from "zod";
import { cached, fetchJson, MissingKey, type Direction } from "./http";

const HOME = "51.218725,7.014044";
const OFFICE = "51.217395,6.770523";

const point = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const route = z.object({
  summary: z.object({
    travelTimeInSeconds: z.number().positive(),
    trafficDelayInSeconds: z.number().nonnegative(),
    lengthInMeters: z.number().positive(),
  }),
  legs: z.array(z.object({ points: z.array(point) })).optional(),
  guidance: z.object({
    instructions: z.array(z.object({ roadNumbers: z.array(z.string()).optional() })),
  }).optional().catch(undefined),
});

export type Route = z.infer<typeof route>;

export function readRoute(data: unknown) {
  return z.object({ routes: z.array(route).min(1) }).parse(data).routes[0];
}

async function routesFor(direction: Direction) {
  const key = process.env.TOMTOM_API_KEY?.trim();
  if (!key) throw new MissingKey();
  const endpoints = direction === "outbound" ? `${HOME}:${OFFICE}` : `${OFFICE}:${HOME}`;
  const url = new URL(`https://api.tomtom.com/routing/1/calculateRoute/${endpoints}/json`);
  url.search = new URLSearchParams({
    key, traffic: "true", travelMode: "car", computeTravelTimeFor: "all", instructionsType: "coded",
  }).toString();
  const alternativeUrl = new URL(url);
  alternativeUrl.searchParams.set("avoid", "motorways");
  const [main, alternative] = await Promise.all([
    fetchJson(url).then(readRoute),
    fetchJson(alternativeUrl).then(readRoute).catch(() => null),
  ]);
  return { main, alternative };
}

// Fahrzeit und Gefahren verwenden denselben Streckenverlauf.
export const routes = cached(60, routesFor);

function summarize(route: Route) {
  const { travelTimeInSeconds, trafficDelayInSeconds, lengthInMeters } = route.summary;
  return {
    travelTimeMin: Math.round(travelTimeInSeconds / 60),
    delayMin: Math.round(trafficDelayInSeconds / 60),
    baseTimeMin: Math.round(Math.max(0, travelTimeInSeconds - trafficDelayInSeconds) / 60),
    lengthKm: Math.round(lengthInMeters / 100) / 10,
  };
}

function roadNumbers(route: Route | null) {
  const numbers = route?.guidance?.instructions.flatMap(i => i.roadNumbers ?? []) ?? [];
  return [...new Set(numbers.map(number => number.replaceAll(" ", "")))];
}

export function trafficFor({ main, alternative }: Awaited<ReturnType<typeof routes>>) {
  const names = roadNumbers(alternative).filter(number => /^[BL]\d/.test(number)).slice(0, 2);
  return {
    a46: summarize(main),
    viaA46: roadNumbers(main).includes("A46"),
    alternative: alternative ? {
      ...summarize(alternative),
      via: names.length ? `über ${names.join(" / ")}` : "Ausweichroute",
    } : null,
  };
}
