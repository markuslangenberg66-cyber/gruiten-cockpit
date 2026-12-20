type SpecialDay = { label: string; emoji: string; isHoliday: boolean };

// Gregorianischer Ostertermin nach Meeus/Jones/Butcher.
function getEaster(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

export function getSpecialDays(year: number) {
  const days = new Map<string, SpecialDay[]>();
  const on = (month: number, day: number) => new Date(Date.UTC(year, month - 1, day));
  const offset = (date: Date, count: number) => {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + count);
    return result;
  };
  const sunday = (month: number, n: number) =>
    on(month, 1 + (7 - on(month, 1).getUTCDay()) % 7 + 7 * (n - 1));
  const add = (date: Date, label: string, emoji: string, isHoliday = false) => {
    const key = date.toISOString().slice(0, 10);
    // Am 3. Oktober kann z. B. auch Erntedank sein.
    days.set(key, [...(days.get(key) ?? []), { label, emoji, isHoliday }]);
  };

  const easter = getEaster(year);
  // Gesetzliche Feiertage in Nordrhein-Westfalen
  add(on(1, 1), "Neujahr", "🎆", true);
  add(offset(easter, -2), "Karfreitag", "✝️", true);
  add(offset(easter, 1), "Ostermontag", "🐣", true);
  add(on(5, 1), "Tag der Arbeit", "⚒️", true);
  add(offset(easter, 39), "Christi Himmelfahrt / Vatertag", "🍺", true);
  add(offset(easter, 50), "Pfingstmontag", "🕊️", true);
  add(offset(easter, 60), "Fronleichnam (NRW)", "⛪", true);
  add(on(10, 3), "Tag der Deutschen Einheit", "🇩🇪", true);
  add(on(11, 1), "Allerheiligen", "🕯️", true);
  add(on(12, 25), "1. Weihnachtstag", "🎄", true);
  add(on(12, 26), "2. Weihnachtstag", "🎄", true);

  add(on(1, 6), "Heilige Drei Könige", "👑");
  add(on(2, 14), "Valentinstag", "💝");
  add(offset(easter, -48), "Rosenmontag", "🎭");
  add(offset(easter, -47), "Fastnacht", "🎭");
  add(on(3, 8), "Internationaler Frauentag", "💜");
  add(easter, "Ostersonntag", "🐣");
  add(on(4, 1), "Aprilscherz-Tag", "🤡");
  add(sunday(5, 2), "Muttertag", "💐");
  add(offset(easter, 49), "Pfingstsonntag", "🕊️");
  add(on(6, 1), "Internationaler Kindertag", "👶");
  add(sunday(10, 1), "Erntedankfest", "🌾");
  add(on(10, 31), "Halloween", "🎃");
  add(on(12, 6), "Nikolaus", "🎅");
  add(on(12, 24), "Heiligabend", "🎁");
  add(on(12, 31), "Silvester", "🎉");

  // Der vierte Advent ist der letzte Sonntag strikt vor dem 25. Dezember.
  const christmas = on(12, 25);
  const advent = offset(christmas, -21 - (christmas.getUTCDay() || 7));
  add(offset(advent, -14), "Volkstrauertag", "🕯️");
  add(offset(advent, -7), "Totensonntag", "🕯️");
  return days;
}
