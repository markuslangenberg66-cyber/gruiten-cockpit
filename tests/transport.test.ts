import assert from "node:assert/strict";
import test from "node:test";
import { hasTrainWarning, nextJourneys } from "../src/lib/journeys";
import { parseJourneys, tripUrl } from "../src/lib/server/transport";

function stage(number: string, start = "2026-12-31T22:47:00Z", end = "2026-12-31T23:18:00Z") {
  return {
    transportation: { number },
    origin: { name: "Gruiten", departureTimePlanned: start },
    destination: { name: "Düsseldorf Hbf", arrivalTimePlanned: end },
  };
}

test("VRR erhält deutsche Ortszeit, das richtige Jahr und beide Bahnhöfe", () => {
  const end = tripUrl("inbound", Date.parse("2026-12-31T22:59:59Z")).searchParams;
  const start = tripUrl("outbound", Date.parse("2026-12-31T23:00:00Z")).searchParams;
  assert.equal(end.get("itdDate"), "20261231");
  assert.equal(end.get("itdTime"), "2359");
  assert.equal(start.get("itdDate"), "20270101");
  assert.equal(start.get("itdTime"), "0000");
  assert.equal(start.get("name_origin"), "de:05158:13970");
  assert.equal(end.get("name_destination"), start.get("name_origin"));
  assert.equal(start.get("name_destination"), "de:05111:18235");
  assert.equal(end.get("name_origin"), start.get("name_destination"));
  assert.equal(start.get("inclMOT_17"), "1");
  assert.equal(start.get("useRealtime"), "1");
});

test("S8, S28 und Ersatzbus werden exakt erkannt, fehlerhafte Fahrten isoliert", () => {
  const journeys = ["S8", "S 28", "SEV S8", "S81", "S 80", "S1", "RE 8"].map(number => ({ legs: [stage(number)] }));
  const result = parseJourneys({ journeys: [
    null, { legs: [] }, ...journeys, { legs: [stage("S8", "kaputt")] },
    { legs: [stage("S8", "2027-01-01T22:47:00Z")] },
  ] });
  assert.deepEqual(result.journeys.map(j => j.line), ["S8", "S28", "S8 (Ersatzbus)"]);
  assert.deepEqual(parseJourneys({ journeys: [] }), { journeys: [] });
  assert.throws(() => parseJourneys({ journeys: [{ legs: [] }] }));
  assert.throws(() => parseJourneys({ error: "offline" }));
});

test("Verspätungen aus VRR-Prognosen, keine Warnung bei exakt 10 Minuten", () => {
  const leg = stage("S 8");
  const trips = ["2026-12-31T22:57:00Z", "2026-12-31T22:58:00Z"].map(departureTimeEstimated => ({
    legs: [{ ...leg, origin: { ...leg.origin, departureTimeEstimated }, isRealtimeControlled: true }],
  }));
  const [ten, eleven] = parseJourneys({ journeys: trips }).journeys;
  assert.equal(ten.delay, 600);
  assert.equal(eleven.delay, 660);
  assert.equal(hasTrainWarning(ten), false);
  assert.equal(hasTrainWarning(eleven), true);
  assert.equal(nextJourneys([eleven, ten], Date.parse("2026-12-31T22:57:59Z"))[0], ten);
  assert.deepEqual(nextJourneys([eleven, ten], Date.parse("2026-12-31T22:58:00Z")), [eleven]);
  assert.deepEqual(nextJourneys([eleven, ten], Date.parse("2026-12-31T23:00:00Z")), []);
});

test("Ausfälle und verspätete Anschlüsse in allen Fahrtabschnitten", () => {
  const first = stage("S8", "2026-12-31T22:47:00Z", "2026-12-31T22:52:00Z");
  const last = stage("RE4", "2026-12-31T23:03:00Z", "2026-12-31T23:18:00Z");
  const statuses = [
    { isCancelled: true }, { realtimeStatus: ["TRIP_CANCELLED"] },
    { origin: { ...last.origin, properties: { realtimeStatus: ["DEPARTURE_CANCELLED"] } } },
    { destination: { ...last.destination, realtimeStatus: ["NO_CALL_AT_STOP"] } },
    { destination: { ...last.destination, arrivalTimeEstimated: "2026-12-31T23:32:00Z" } },
  ];
  const results = parseJourneys({ journeys: statuses.map(info => ({ legs: [first, { ...last, ...info }] })) });
  assert.deepEqual(results.journeys.map(j => j.cancelled), [true, true, true, true, false]);
  assert.ok(results.journeys.every(hasTrainWarning));
  assert.equal(results.journeys[4].arrivalDelay, 840);
  assert.equal(results.journeys[0].plannedArrival, last.destination.arrivalTimePlanned);
  assert.equal(results.journeys[0].line, "S8 → RE4");
  const viaRB = parseJourneys({ journeys: [{ legs: [
    { ...first, transportation: { number: "RB 48" } }, { ...last, transportation: { number: "S 8" } },
  ] }] });
  assert.equal(viaRB.journeys[0].line, "RB 48 → S8");
});

test("Dauer bleibt über Mitternacht und bei beiden Zeitumstellungen korrekt", () => {
  for (const [from, to, minutes] of [
    ["2026-12-31T23:47:00+01:00", "2027-01-01T00:18:00+01:00", 31],
    ["2027-03-28T01:55:00+01:00", "2027-03-28T03:12:00+02:00", 17],
    ["2027-10-31T02:55:00+02:00", "2027-10-31T02:12:00+01:00", 17],
  ] as const) {
    const [j] = parseJourneys({ journeys: [{ legs: [stage("S8", from, to)] }] }).journeys;
    assert.equal((Date.parse(j.plannedArrival) - Date.parse(j.plannedDeparture)) / 60_000, minutes);
  }
});
