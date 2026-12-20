/** Zeitpunkte gehören zur Pendelstrecke. Reine Kalendertage bleiben YYYY-MM-DD. */
const zone = "Europe/Berlin";
const berlinParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const shortDate = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit",
});
const longDate = new Intl.DateTimeFormat("de-DE", {
  timeZone: zone, weekday: "long", day: "2-digit", month: "long", year: "numeric",
});
const clock = new Intl.DateTimeFormat("de-DE", {
  timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export function berlinTime(instant: Date | number) {
  const values = Object.fromEntries(berlinParts.formatToParts(instant).map(p => [p.type, p.value]));
  return {
    day: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
    isMorning: Number(values.hour) < 14,
  };
}

export function clockText(now: number) {
  return { date: longDate.format(now), time: clock.format(now) };
}

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// UTC dient hier nur als Kalender. Ein Berliner Orts-Tag hat nicht immer 24 Stunden.
export function shiftDay(day: string, count: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function dayLabel(day: string, today?: string) {
  if (today && day === today) return "Heute";
  if (today && day === shiftDay(today, 1)) return "Morgen";
  return shortDate.format(new Date(day));
}

export function relativeTime(value: string | null, now: number): string | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp > now + 60_000) return null;
  const today = berlinTime(now).day;
  const then = berlinTime(timestamp).day;
  const days = (Date.parse(today) - Date.parse(then)) / 86_400_000;
  if (days === 1) return "gestern";
  if (days > 1) return `vor ${days} Tagen`;
  const hours = Math.floor((now - timestamp) / 3_600_000);
  return hours < 1 ? "vor weniger als einer Stunde" : `vor ${hours} Std.`;
}
