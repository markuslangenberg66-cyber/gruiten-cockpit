import type { Journey } from "./feeds";

function departure(journey: Journey) {
  return Date.parse(journey.plannedDeparture) + (journey.cancelled ? 0 : journey.delay * 1000);
}

export function nextJourneys(journeys: Journey[], now: number) {
  const minute = Math.floor(now / 60_000) * 60_000;
  return journeys.filter(j => departure(j) >= minute)
    .sort((a, b) => departure(a) - departure(b)).slice(0, 4);
}

export function hasTrainWarning(journey: Journey) {
  return journey.cancelled || journey.legs.some(l => l.departureDelay > 600 || l.arrivalDelay > 600);
}
