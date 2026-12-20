import assert from "node:assert/strict";
import test from "node:test";
import { GET as calendar } from "../src/app/api/calendar/route";
import { GET as news } from "../src/app/api/news/route";
import { GET as traffic } from "../src/app/api/traffic/route";
import { GET as blitzer } from "../src/app/api/blitzer/route";
import { api, cached, fetchJson, MissingKey } from "../src/lib/server/http";
import { feeds } from "../src/lib/feeds";

test("Kalender-API verwirft den Cache um Mitternacht auch bei erst zwei Sekunden alten Daten", async t => {
  let now = Date.parse("2026-12-31T22:59:59Z");
  t.mock.method(Date, "now", () => now);
  const areas: string[] = [];
  const remote = t.mock.method(globalThis, "fetch", async (input: string) => {
    const params = new URL(input).searchParams;
    if (params.get("r") === "streets") {
      if (now >= Date.parse("2027-01-02T00:00:00Z")) throw new Error("offline");
      const id = now < Date.parse("2026-12-31T23:00:00Z") ? "40" : "55";
      return Response.json([{ name: "Bahnstraße", area_id: id }]);
    }
    areas.push(params.get("area_id") ?? "");
    return Response.json([
      { day: "2026-12-31", title: "Papier" }, { day: "2027-01-01", title: "Bio" },
      { day: "2027-01-15", title: "Gelb" },
    ]);
  });
  const read = async () => {
    const response = await calendar();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    return feeds.calendar.schema.parse(await response.json()).events.map(e => e.day);
  };
  assert.deepEqual(await read(), ["2026-12-31", "2027-01-01"]);
  await read();
  assert.equal(remote.mock.callCount(), 2);
  now += 2000;
  assert.deepEqual(await read(), ["2027-01-01", "2027-01-15"]);
  assert.equal(remote.mock.callCount(), 4);
  now = Date.parse("2027-01-02T12:00:00Z");
  const fallback = feeds.calendar.schema.parse(await (await calendar()).json());
  assert.equal(fallback.areaVerified, false);
  assert.deepEqual(areas, ["40", "55", "55"]);
});

test("Fehlgeschlagene Anfragen werden nicht gespeichert, laufende Abfragen werden geteilt", async t => {
  let now = Date.parse("2028-02-29T11:00:00Z");
  t.mock.method(Date, "now", () => now);
  let calls = 0;
  const get = cached(30, async (key: string) => {
    calls++;
    if (calls === 1) throw new Error("offline");
    return key;
  });
  await assert.rejects(get("a"));
  assert.deepEqual(await Promise.all([get("a"), get("a"), get("b")]), ["a", "a", "b"]);
  assert.equal(calls, 3);
  now += 30_000;
  await get("a");
  assert.equal(calls, 4);
  now -= 5_000;
  await get("a");
  assert.equal(calls, 5);
  const optional = cached(86_400, async () => ++calls === 6 ? null : "erholt");
  assert.equal(await optional("test"), null);
  assert.equal(await optional("test"), "erholt");
});

test("Gleiche TomTom-Routen werden pro Richtung einmal geladen, Ausfall der Alternative ist erkennbar", async t => {
  const key = process.env.TOMTOM_API_KEY;
  t.after(() => {
    if (key === undefined) delete process.env.TOMTOM_API_KEY;
    else process.env.TOMTOM_API_KEY = key;
  });
  process.env.TOMTOM_API_KEY = "local-test";
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (input: URL) => {
    const url = new URL(input);
    if (url.hostname === "www.blitzer.de") return Response.json({ pois: null });
    assert.equal(url.hostname, "api.tomtom.com");
    calls++;
    if (url.searchParams.has("avoid")) return new Response(null, { status: 503 });
    return Response.json({ routes: [{
      summary: { travelTimeInSeconds: 1800, trafficDelayInSeconds: 600, lengthInMeters: 20000 },
      legs: [{ points: [{ latitude: 51.2, longitude: 6.8 }, { latitude: 51.2, longitude: 6.85 }] }],
    }] });
  });
  const ask = (dir: string) => new Request("http://localhost/?direction=" + dir);
  const [a, b] = await Promise.all([traffic(ask("outbound")), blitzer(ask("outbound"))]);
  assert.equal(feeds.traffic.schema.parse(await a.json()).alternative, null);
  assert.equal(feeds.blitzer.schema.parse(await b.json()).incomplete, true);
  assert.equal(calls, 2);
  assert.equal((await traffic(ask("inbound"))).status, 200);
  assert.equal(calls, 4);
});

test("Ein fehlerhafter RSS-Feed blockiert keine verfügbaren Nachrichten", async t => {
  t.mock.method(globalThis, "fetch", async (input: string) => {
    if (input.includes("kreis-mettmann")) return new Response(null, { status: 503 });
    return new Response('<rss version="2.0"><channel><title>Info</title><item><title>Test</title><link>https://rp-online.de/haan</link></item></channel></rss>');
  });
  const response = await news();
  assert.equal(response.status, 200);
  assert.equal(feeds.news.schema.parse(await response.json())[0].title, "Test");
});

test("Begrenzte Wartezeit und neutrale Fehlerantwort ohne geheime Anfragedaten", async t => {
  let hasTimeout = false;
  t.mock.method(globalThis, "fetch", async (_input: string, init: RequestInit) => {
    hasTimeout = init.signal instanceof AbortSignal;
    return new Response("private data", { status: 429 });
  });
  const res = await api(() => fetchJson("https://example.test?key=private"), "Nicht verfügbar");
  assert.equal(hasTimeout, true);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: "Nicht verfügbar", code: "UNAVAILABLE" });
  const noKey = await api(async () => { throw new MissingKey("secret"); }, "Fehlender Schlüssel");
  assert.deepEqual(await noKey.json(), { error: "Fehlender Schlüssel", code: "MISSING_KEY" });
  const timeout = await api(async () => { throw new DOMException("secret", "TimeoutError"); }, "Zeitüberschreitung");
  assert.deepEqual(await timeout.json(), { error: "Zeitüberschreitung", code: "TIMEOUT" });
});

test("Windows-Starthilfe unterscheidet den eigenen Server, freie und belegte Ports", async t => {
  const { serverStatus } = await import("../scripts/check-server.mjs");
  let response = new Response("anderer Server");
  t.mock.method(globalThis, "fetch", async () => response);
  assert.equal(await serverStatus(), "occupied");
  response = Response.json({ name: "Andere App", start_url: "/" });
  assert.equal(await serverStatus(), "occupied");
  response = Response.json({ name: "Gruitener Cockpit", start_url: "/" });
  assert.equal(await serverStatus(), "ready");
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("geschlossen", { cause: { code: "ECONNREFUSED" } });
  });
  assert.equal(await serverStatus(), "free");
});
