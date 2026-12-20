import { expect, test, type Page, type Route } from "@playwright/test";

const yearEnd = "2026-12-31T22:59:58Z";

async function freeze(page: Page, at: string) {
  const ms = Date.parse(at);
  await page.clock.install({ time: new Date(ms - 10_000) });
  await page.clock.pauseAt(new Date(ms));
}

function ride(plannedDeparture: string, plannedArrival: string, delay = 0) {
  return {
    plannedDeparture, plannedArrival, delay, arrivalDelay: 0, line: "S8", cancelled: false,
    legs: [{
      plannedDeparture, plannedArrival, name: "S8", origin: "Gruiten", destination: "Düsseldorf Hbf",
      departureDelay: delay, arrivalDelay: 0, realtime: true, cancelled: false,
    }],
  };
}

const drive = (delayMin = 0) => ({
  a46: { lengthKm: 23.5, travelTimeMin: 22 + delayMin, baseTimeMin: 22, delayMin },
  alternative: null, viaA46: true,
});

type Override = (route: Route, count: number) => Promise<void>;

async function dashboard(page: Page, overrides: Record<string, Override> = {}) {
  const counts: Record<string, number> = {};
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource")) errors.push(msg.text());
  });
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    const key = url.pathname.substring(5);
    const count = counts[key] = (counts[key] ?? 0) + 1;
    if (overrides[key]) return overrides[key](route, count);
    const events = [
      { day: "2026-12-31", summary: "Altpapier" },
      { day: "2027-01-01", summary: "Biotonne" },
      { day: "2027-01-02", summary: "Restmülltonne" },
    ];
    const data: Record<string, unknown> = {
      calendar: { events: events.slice(count - 1).map(event => ({ ...event, description: "" })), missingYear: null, areaVerified: true },
      news: [{ title: "Testmeldung", source: "RP", link: "https://rp-online.de/", pubDate: "2026-12-31T22:50:00Z" }],
      blitzer: { blitzers: [], incomplete: false }, gas: { status: "open", e5: 1.65, e10: null },
      weather: {
        haan: { temperature_2m: 3, weather_code: 3 }, dus: null, pollen: null,
        forecast: [{ day: count === 1 ? "2027-01-01" : "2027-01-02", min: -2, max: 5, rain: null, code: 3 }],
      },
      traffic: drive(),
      transport: { journeys: [ride("2026-12-31T23:12:00Z", "2026-12-31T23:30:00Z")] },
    };
    await route.fulfill({ json: data[key] });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Smarter Müllkalender" })).toBeVisible();
  await page.clock.runFor(350);
  return { counts, errors };
}

for (const [at, before, after] of [
  ["2027-03-28T00:59:58Z", "01:59:58", "03:00:00"],
  ["2027-10-31T00:59:58Z", "02:59:58", "02:00:00"],
]) {
  test(`Berliner Uhr springt von ${before} auf ${after}, Datum und Route bleiben erhalten`, async ({ page }) => {
    await freeze(page, at);
    const { counts, errors } = await dashboard(page);
    await expect(page.getByText(before, { exact: true })).toBeVisible();
    await page.clock.runFor(2000);
    await expect(page.getByText(after, { exact: true })).toBeVisible();
    await expect(page.getByText("Hinfahrt nach Düsseldorf")).toBeVisible();
    expect(counts.traffic).toBe(1);
    expect(counts.calendar).toBe(1);
    expect(errors).toEqual([]);
  });
}

test("Silvester im offenen Cockpit mit amerikanischer Gerätezeit", async ({ page }) => {
  await freeze(page, yearEnd);
  const { counts, errors } = await dashboard(page);
  await expect(page.getByText("23:59:58")).toBeVisible();
  await expect(page.getByText("Silvester")).toBeVisible();
  await expect(page.getByText("Rückfahrt nach Haan")).toBeVisible();
  const calendar = page.getByRole("region", { name: "Abfuhrtermine" });
  await expect(calendar.locator('time[datetime="2027-01-01"]')).toHaveText("Morgen");
  await expect(page.getByRole("button", { name: "Details S8 um 00:12" })).toContainText("Morgen");
  await page.clock.runFor(2000);
  await expect(page.getByText("Neujahr")).toBeVisible();
  await expect(page.getByText("Freitag, 01. Januar 2027")).toBeVisible();
  await expect(page.getByText("Hinfahrt nach Düsseldorf")).toBeVisible();
  await expect(page.getByText("Silvester")).toHaveCount(0);
  await expect(page.getByText("Altpapier")).toHaveCount(0);
  await expect(calendar.locator('time[datetime="2027-01-01"]')).toHaveText("Heute");
  await expect(calendar.locator('time[datetime="2027-01-02"]')).toHaveText("Morgen");
  await expect(page.getByText("gestern", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Details S8 um 00:12" })).not.toContainText("Morgen");
  await expect(page.getByText("Sa., 02.01.")).toBeVisible();
  expect(counts.calendar).toBe(2);
  expect(counts.weather).toBe(2);
  expect(counts.transport).toBe(2);
  expect(counts.traffic).toBe(2);
  expect(counts.news).toBe(2);
  expect(counts.gas).toBe(2);
  expect(counts.blitzer).toBe(2);
  expect(errors).toEqual([]);
});

test("Erfolgreiche HTTP-Antworten mit defekten Daten werden isoliert und erholen sich", async ({ page }) => {
  await freeze(page, "2026-12-29T13:00:00Z");
  const { errors } = await dashboard(page, {
    transport: async route => route.fulfill({ json: { journeys: [{ plannedDeparture: "kaputt" }] } }),
    weather: async route => route.fulfill({ json: { forecast: "kaputt" } }),
    traffic: async (route, count) => route.fulfill({ json: count === 1 ? {} : drive() }),
    calendar: async (route, count) => route.fulfill({
      json: count === 1 ? [{ day: "2027-02-29" }] : { events: [], missingYear: "2027", areaVerified: true },
    }),
    blitzer: async route => route.fulfill({ json: { blitzers: [], incomplete: true } }),
  });
  await expect(page.getByText("Abfuhrtermine momentan nicht abrufbar.")).toBeVisible();
  await expect(page.getByText("Fahrzeiten momentan nicht abrufbar.")).toBeVisible();
  await expect(page.getByText("ÖPNV-Daten momentan nicht abrufbar.")).toBeVisible();
  await expect(page.getByText("Wetterdaten momentan nicht abrufbar.")).toBeVisible();
  await expect(page.getByText(/Strecke nur teilweise geprüft/)).toBeVisible();
  await expect(page.getByText("Keine aktuellen Meldungen auf der Strecke.")).toHaveCount(0);
  await expect(page.getByText("Testmeldung")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("22", { exact: true })).toBeVisible();
  await expect(page.getByText(/Für 2027 sind noch keine/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Abfallkalender der Stadt Haan" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Im offenen Tab folgt auf den 28. Februar 2028 der Schalttag und danach der März", async ({ page }) => {
  await freeze(page, "2028-02-28T22:59:58Z");
  const { errors } = await dashboard(page);
  await expect(page.getByText("Montag, 28. Februar 2028")).toBeVisible();
  await page.clock.runFor(2000);
  await expect(page.getByText("Dienstag, 29. Februar 2028")).toBeVisible();
  await page.clock.fastForward(86_400_000);
  await expect(page.getByText("Mittwoch, 01. März 2028")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Alte Antwort der Hinfahrt kann nach 14 Uhr keine Stauwarnung auslösen", async ({ page }) => {
  await freeze(page, "2027-07-07T11:59:58Z");
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const { counts, errors } = await dashboard(page, {
    traffic: async route => {
      const morning = route.request().url().includes("outbound");
      if (morning) await wait;
      await route.fulfill({ json: drive(morning ? 41 : 0) });
    },
  });
  await expect(page.getByText("Hinfahrt nach Düsseldorf")).toBeVisible();
  await page.clock.runFor(2000);
  await expect(page.getByText("Rückfahrt nach Haan")).toBeVisible();
  await expect(page.getByText("22", { exact: true })).toBeVisible();
  release();
  await page.clock.runFor(1000);
  await expect(page.getByText("Pendler-Warnung!")).toHaveCount(0);
  expect(counts.traffic).toBe(2);
  expect(counts.calendar).toBe(1);
  expect(errors).toEqual([]);
});

test("Manueller Neuversuch fordert neue Daten an und warnt bei Verspätung", async ({ page }) => {
  await freeze(page, "2026-12-31T22:42:00Z");
  const { counts, errors } = await dashboard(page, {
    transport: async (route, count) => {
      if (count === 1) return route.fulfill({ status: 503, json: { error: "Ausfall" } });
      await route.fulfill({ json: { journeys: [ride("2026-12-31T22:47:00Z", "2026-12-31T23:18:00Z", 720)] } });
    },
  });
  await expect(page.getByText("ÖPNV-Daten momentan nicht abrufbar.")).toBeVisible();
  await page.getByRole("button", { name: "Jetzt erneut versuchen" }).press("Enter");
  await expect(page.getByText("Pendler-Warnung!")).toBeVisible();
  const trip = page.getByRole("button", { name: "Details S8 um 23:47" });
  await expect(trip).toContainText("31 min");
  await expect(trip).toContainText("Morgen");
  await expect(trip).toContainText("+12 Min");
  await trip.press("Enter");
  await expect(page.getByText("Gruiten → Düsseldorf Hbf", { exact: true })).toBeVisible();
  expect(counts.transport).toBe(2);
  expect(errors).toEqual([]);
});

test("Zeitüberschreitung und ein fehlerhafter Dienst blockieren andere Widgets nicht", async ({ page }) => {
  await freeze(page, "2026-12-31T18:00:00Z");
  const { counts, errors } = await dashboard(page, {
    blitzer: async (route, count) => {
      if (count === 1) return route.fulfill({ status: 503, json: { error: "offline" } });
      await route.fulfill({ json: { blitzers: [], incomplete: false } });
    },
    traffic: async (route, count) => {
      if (count !== 1) await route.fulfill({ json: drive() });
    },
  });
  await expect(page.getByText("Streckenmeldungen momentan nicht abrufbar.")).toBeVisible();
  await expect(page.getByText("Keine aktuellen Meldungen auf der Strecke.")).toHaveCount(0);
  await expect(page.getByText("Testmeldung")).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(page.getByText("Fahrzeiten momentan nicht abrufbar.")).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(page.getByText("Keine aktuellen Meldungen auf der Strecke.")).toBeVisible();
  await expect(page.getByText("22", { exact: true })).toBeVisible();
  expect(counts.blitzer).toBe(2);
  expect(counts.traffic).toBe(2);
  expect(errors).toEqual([]);
});

test("Aufwachen nach Schalt- und Jahreswechsel, gesperrter Speicher, kleine Displays", async ({ page }) => {
  await freeze(page, "2027-12-31T20:00:00Z");
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
    Object.defineProperty(window, "Notification", { value: undefined });
    Object.defineProperty(navigator, "serviceWorker", { get() { throw new Error("blocked"); } });
  });
  const { counts, errors } = await dashboard(page, { traffic: async route => route.fulfill({ json: drive(25) }) });
  await expect(page.getByText("Pendler-Warnung!")).toBeVisible();
  await page.getByRole("button", { name: "Push", exact: true }).press("Enter");
  await expect(page.getByText("Dieser Browser unterstützt hier keine Mitteilungen.")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.setSystemTime(new Date("2028-02-29T06:00:00Z"));
  expect(counts.calendar).toBe(1);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Dienstag, 29. Februar 2028")).toBeVisible();
  await expect(page.getByText("Hinfahrt nach Düsseldorf")).toBeVisible();
  await expect.poll(() => counts.calendar).toBe(2);
  await page.clock.runFor(500);
  expect(counts.traffic).toBe(2);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  expect(errors).toEqual([]);
});

test("Hintergrundwarnungen folgen dem Jahreswechsel, andere Dienste pausieren", async ({ page }) => {
  await freeze(page, "2027-12-31T22:59:58Z");
  await page.addInitScript(() => {
    localStorage.setItem("pushEnabled", "true");
    const messages: string[] = [];
    Object.defineProperty(window, "warningsReceived", { value: messages });
    Object.defineProperty(window, "Notification", {
      value: class {
        static permission = "granted";
        static requestPermission = async () => "granted";
        constructor(title: string) { messages.push(title); }
      },
    });
  });
  const { counts, errors } = await dashboard(page, {
    traffic: async (route, count) => route.fulfill({ json: drive(count > 1 ? 20 : 0) }),
  });
  await expect(page.getByRole("button", { name: "Push: Aktiv" })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(2500);
  const messages = () => page.evaluate(() => Reflect.get(window, "warningsReceived"));
  await expect.poll(messages).toEqual(["Stauwarnung"]);
  expect(counts.traffic).toBe(2);
  expect(counts.transport).toBe(2);
  expect(counts.calendar).toBe(1);
  expect(counts.weather).toBe(1);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Samstag, 01. Januar 2028")).toBeVisible();
  await expect.poll(() => counts.calendar).toBe(2);
  await page.clock.fastForward(601_000);
  await expect.poll(() => counts.traffic).toBe(3);
  expect(await messages()).toEqual(["Stauwarnung"]);
  expect(errors).toEqual([]);
});
