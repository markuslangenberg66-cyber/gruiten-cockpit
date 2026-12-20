import assert from "node:assert/strict";
import test from "node:test";
import { alertsFor } from "../src/lib/server/alerts";
import { STATION, stationPrices } from "../src/lib/server/gas";
import { latestStories, stories } from "../src/lib/server/news";
import { readRoute, trafficFor } from "../src/lib/server/routes";
import { weatherFor } from "../src/lib/server/weather";

const main = {
  summary: { travelTimeInSeconds: 2400, trafficDelayInSeconds: 1200, lengthInMeters: 23245 },
  guidance: { instructions: [{ roadNumbers: ["L123", "A 46"] }] },
  legs: [{ points: [{ latitude: 51.2, longitude: 6.85 }, { latitude: 51.2, longitude: 6.87 }] }],
};
const alt = {
  ...main, guidance: { instructions: [{ roadNumbers: ["L123", "B7"] }] },
  legs: [{ points: [{ latitude: 51.22, longitude: 6.85 }, { latitude: 51.22, longitude: 6.87 }] }],
};
const empty = { pois: null };
const poi = { id: 33, type: 1, lat: "51.2", lng: "6.86", address: { street: "Testweg" } };

test("Routenhinweis folgt den tatsächlichen Straßen, zweite Route ist optional", () => {
  const valid = readRoute({ routes: [main] });
  const result = trafficFor({ main: valid, alternative: alt });
  assert.equal(result.viaA46, true);
  assert.deepEqual(result.a46, { travelTimeMin: 40, delayMin: 20, baseTimeMin: 20, lengthKm: 23.2 });
  assert.equal(result.alternative?.via, "über L123 / B7");
  assert.equal(trafficFor({ main: alt, alternative: null }).viaA46, false);
  assert.equal(trafficFor({ main, alternative: null }).alternative, null);
  assert.throws(() => readRoute({ routes: [{ summary: {} }] }));
  assert.throws(() => readRoute({ routes: [] }));
});

test("Streckenabgleich bezieht Liniensegmente ein und verbindet keine getrennten Routen", () => {
  const first = { ...poi, confirm_date: "2026-12-31 23:56:12", vmax: "50" };
  const last = { ...poi, id: "44", type: 21, lat: 51.2201, confirm_date: "2026-12-31T23:03:00Z" };
  const gap = { ...poi, id: 55, lat: 51.21 };
  const data = alertsFor([{ pois: [first, gap, last] }, { pois: [first] }], main, alt);
  assert.equal(data.incomplete, false);
  assert.deepEqual(data.blitzers.map(p => p.id), ["44", "33"]);
  assert.equal(data.blitzers[0].confirmDate, "2027-01-01 00:03");
  assert.equal(data.blitzers[1].confirmDate, "2026-12-31 23:56");
  assert.equal(data.blitzers[1].vmax, 50);
  assert.equal(data.blitzers[1].street, "Testweg");
});

test("Keine Entwarnung bei fehlenden Routen, Sammelmeldungen oder defekten Quellen", () => {
  assert.deepEqual(alertsFor([empty, empty], main, alt), { blitzers: [], incomplete: false });
  assert.equal(alertsFor([empty, empty], main, null).incomplete, true);
  assert.equal(alertsFor([empty, null], main, alt).incomplete, true);
  assert.equal(alertsFor([empty, { pois: [{ ...poi, type: 1000 }] }], main, alt).incomplete, true);
  assert.equal(alertsFor([empty, { pois: [null] }], main, alt).incomplete, true);
  assert.throws(() => alertsFor([null, { message: "Ausfall", pois: null }], main, alt));
  assert.throws(() => alertsFor([empty, empty], { ...main, legs: [] }, alt));
});

test("Wetterprognose schaltet auch bei versetzter oder unvollständiger Tagesliste ins neue Jahr", () => {
  const weather = {
    current: { temperature_2m: 0, weather_code: 3 },
    daily: {
      time: ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"],
      weather_code: [3, 0, 3, 86, 80, 63], temperature_2m_min: [2, 1, 0, -2, null, 2],
      temperature_2m_max: [4, 3, 2, 4, 5, 6], precipitation_sum: [0, 0, null, 0.9],
    },
  };
  const pollen = { current: { grass_pollen: 2, alder_pollen: 0, birch_pollen: null } };
  const result = weatherFor(weather, null, pollen, "2026-12-31");
  assert.deepEqual(result.forecast.map(d => d.day), ["2027-01-01", "2027-01-02"]);
  assert.equal(result.forecast[0].rain, null);
  assert.equal(result.haan?.temperature_2m, 0);
  assert.equal(result.dus, null);
  assert.deepEqual(result.pollen, [{ name: "Gräser", value: 2 }, { name: "Erle", value: 0 }]);
  assert.equal(weatherFor(null, weather, null, "2027-01-01").pollen, null);
  assert.throws(() => weatherFor(null, { error: true }, pollen, "2027-01-01"));
});

test("Spritpreise unterscheiden geschlossene Tankstelle, fehlende Preise und Anbieterfehler", () => {
  const station = (entry: unknown) => stationPrices({ ok: true, prices: { [STATION]: entry } });
  assert.deepEqual(station({ status: "closed" }), { status: "closed", e5: null, e10: null });
  assert.deepEqual(station({ status: "open", e5: 1.65, e10: false }), { status: "open", e5: 1.65, e10: null });
  assert.throws(() => station({ status: "no prices" }));
  assert.throws(() => stationPrices({ ok: false }));
});

test("Lokalnachrichten über den Jahreswechsel sortieren, doppelte und fremde Links aussortieren", () => {
  const link = "https://rp-online.de/haan/test";
  const entries = stories([
    { title: "Alt", link: link + "#absatz", pubDate: "2026-12-31T22:59:00Z" },
    { title: "Neu", link, pubDate: "2027-01-01T00:01:00+01:00" },
    { title: "Ohne Datum", link: link + "2", pubDate: "?" },
    { title: "Verweis", link: "https://andere-rp-online.de/" },
    { title: "Datensatz ohne Link" }, { title: "", link }, { title: "Ungültig", link: "data:text/plain,falsch" },
  ], "RP");
  assert.deepEqual(latestStories(entries).map(s => s.title), ["Neu", "Ohne Datum"]);
  assert.equal(entries[2].pubDate, null);
  assert.throws(() => latestStories([]));
});
