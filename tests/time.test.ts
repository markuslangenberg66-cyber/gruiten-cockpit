import assert from "node:assert/strict";
import test from "node:test";
import { getSpecialDays } from "../src/lib/special-days";
import { berlinTime, isDay, shiftDay, dayLabel, relativeTime, clockText } from "../src/lib/time";
import { calendarFor, collectionArea } from "../src/lib/server/calendar";

const local = (iso: string) => berlinTime(Date.parse(iso));
const row = (day: string, title = "Biotonne") => ({ day, title });

test("Abfuhrbezirk folgt dem Straßenverzeichnis nur bei eindeutiger Zuordnung", () => {
  const item = { name: "Bahnstraße", area_id: "40" };
  assert.equal(collectionArea([null, { name: "Andere Straße", area_id: "33" }, item]), "40");
  assert.equal(collectionArea([{ name: "Bahnstrasse", area_id: 55 }]), "55");
  assert.throws(() => collectionArea([item, { ...item, area_id: 77 }]));
  assert.throws(() => collectionArea([{ name: "Andere Straße", area_id: "40" }]));
  assert.throws(() => collectionArea([{ ...item, area_id: "?" }]));
});

test("100 Jahreswechsel ohne Jahresliste, Rückfahrt bis 23:59, Hinfahrt ab 00:00", () => {
  for (let year = 2026; year <= 2125; year++) {
    const end = `${year}-12-31`;
    const start = `${year + 1}-01-01`;
    assert.deepEqual(local(end + "T22:59:59Z"), { day: end, time: "23:59", isMorning: false });
    assert.deepEqual(local(end + "T23:00:00Z"), { day: start, time: "00:00", isMorning: true });
    assert.equal(shiftDay(end, 1), start);
    assert.equal(dayLabel(start, end), "Morgen");
    assert.equal(dayLabel(start, start), "Heute");
    assert.equal(getSpecialDays(year).get(end)?.[0].label, "Silvester");
    assert.equal(getSpecialDays(year + 1).get(start)?.[0].label, "Neujahr");
    const source = [row(start), row(end), row(shiftDay(end, 15)), row(shiftDay(end, 14))];
    assert.deepEqual(calendarFor(source, end).events.map(e => e.day), [end, start, shiftDay(end, 14)]);
    assert.deepEqual(calendarFor(source, start).events.map(e => e.day), [start, shiftDay(end, 14), shiftDay(end, 15)]);
  }
});

test("14-Uhr-Umschaltung im Winter und im Sommer ist von der Gerätezeit unabhängig", () => {
  for (const [day, before, after] of [["2027-01-04", "12:59", "13:00"], ["2027-07-04", "11:59", "12:00"]]) {
    assert.equal(local(day + "T" + before + ":59Z").isMorning, true);
    assert.equal(local(day + "T" + after + ":00Z").isMorning, false);
  }
  assert.equal(clockText(Date.parse("2026-12-31T23:00:00Z")).time, "00:00:00");
});

test("Zeitumstellungen überspringen oder wiederholen eine Stunde, keinen Kalendertag", () => {
  assert.equal(local("2027-03-28T00:59:59Z").time, "01:59");
  assert.equal(local("2027-03-28T01:00:00Z").time, "03:00");
  assert.equal(local("2027-10-31T00:59:59Z").time, "02:59");
  assert.equal(local("2027-10-31T01:00:00Z").time, "02:00");
  assert.equal(shiftDay("2027-03-28", 1), "2027-03-29");
  assert.equal(shiftDay("2027-10-31", 1), "2027-11-01");
  assert.equal(relativeTime("2027-03-27T23:20:00Z", Date.parse("2027-03-28T22:10:00Z")), "gestern");
  assert.equal(relativeTime("2027-10-30T22:00:00Z", Date.parse("2027-10-31T22:10:00Z")), "vor 24 Std.");
});

test("Schaltjahre einschließlich Jahrhundertregel", () => {
  assert.equal(shiftDay("2028-02-28", 1), "2028-02-29");
  assert.equal(shiftDay("2028-02-29", 1), "2028-03-01");
  assert.equal(shiftDay("2100-02-28", 1), "2100-03-01");
  assert.ok(isDay("2000-02-29"));
  for (const bad of [null, 20270101, "2027-1-2", "2027-02-29", "2100-02-29", "2026-12-32", "2026-13-01"]) {
    assert.equal(isDay(bad), false);
  }
});

test("NRW-Feiertage und Gedenktage, auch bei Überschneidungen", () => {
  const special = getSpecialDays(2027);
  const holidays = [...special].filter(([, values]) => values.some(value => value.isHoliday)).map(([day]) => day).sort();
  assert.deepEqual(holidays, ["01-01", "03-26", "03-29", "05-01", "05-06", "05-17", "05-27", "10-03", "11-01", "12-25", "12-26"].map(d => "2027-" + d));
  assert.deepEqual(special.get("2027-10-03")?.map(s => s.label), ["Tag der Deutschen Einheit", "Erntedankfest"]);
  assert.equal(special.get("2027-02-08")?.[0].label, "Rosenmontag");
  assert.equal(special.get("2027-11-14")?.[0].label, "Volkstrauertag");
  assert.equal(special.get("2027-11-21")?.[0].label, "Totensonntag");
  assert.equal(getSpecialDays(2033).get("2033-11-20")?.[0].label, "Totensonntag");
  assert.equal(getSpecialDays(2028).get("2028-04-16")?.[0].label, "Ostersonntag");
  assert.equal(getSpecialDays(2038).get("2038-04-25")?.[0].label, "Ostersonntag");
  for (let year = 2026; year <= 2125; year++) {
    const days = [...getSpecialDays(year)];
    assert.equal(days.flatMap(([, s]) => s).filter(s => s.isHoliday).length, 11);
    for (const [day, values] of days) {
      if (values.some(s => ["Volkstrauertag", "Totensonntag", "Ostersonntag", "Pfingstsonntag"].includes(s.label))) {
        assert.equal(new Date(day).getUTCDay(), 0, day);
      }
    }
  }
});

test("Kalender bewahrt unterschiedliche Tonnen am selben Tag und erkennt eine Veröffentlichungslücke", () => {
  const data = [
    null, {}, row("2027-01-01", "  "), row("2026-12-30"), row("2027-01-05"),
    row("2027-01-05"), row("2027-01-05", "Papier"), row("2026-12-31"), row("2027-01-15"),
  ];
  const actual = calendarFor(data, "2026-12-31");
  assert.deepEqual(actual.events.map(e => [e.day, e.summary]), [
    ["2026-12-31", "Biotonne"], ["2027-01-05", "Biotonne"], ["2027-01-05", "Papier"],
  ]);
  assert.equal(actual.missingYear, null);
  assert.equal(calendarFor([row("2026-12-31")], "2026-12-30").missingYear, "2027");
  assert.equal(calendarFor([row("2026-12-31")], "2027-01-01").missingYear, "2027");
  assert.equal(calendarFor([row("2027-02-01")], "2027-01-01").missingYear, null);
  assert.equal(calendarFor([], "2027-01-01").missingYear, "2027");
  assert.throws(() => calendarFor({ error: "offline" }, "2027-01-01"));
  assert.throws(() => calendarFor([row("2027-02-29")], "2027-01-01"));
});

test("Nachrichten altern nach Berliner Kalendertag und zeigen keine erfundenen Zeiten", () => {
  const now = Date.parse("2026-12-31T23:04:00Z");
  assert.equal(relativeTime("2026-12-31T22:55:00Z", now), "gestern");
  assert.equal(relativeTime("2026-12-30T13:00:00Z", now), "vor 2 Tagen");
  assert.equal(relativeTime("2027-02-01T10:00:00Z", now), null);
  assert.equal(relativeTime("unbekannt", now), null);
});
