export type IslamicCalendarLocale =
  | 'en'
  | 'ar'
  | 'fr'
  | 'pt'
  | 'de';

const localeMap: Record<IslamicCalendarLocale, string> = {
  en: 'en-US',
  ar: 'ar-SA',
  fr: 'fr-FR',
  pt: 'pt-PT',
  de: 'de-DE',
};

export function localeForCalendar(locale: IslamicCalendarLocale) {
  return localeMap[locale];
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  const result = startOfDay(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function daysBetween(from: Date, to: Date) {
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / 86400000);
}

function hijriParts(date: Date) {
  const formatter = new Intl.DateTimeFormat(
    'en-US-u-ca-islamic-umalqura',
    {
      calendar: 'islamic-umalqura',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    },
  );
  const parts = formatter.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value || 0);
  return {
    month: value('month'),
    day: value('day'),
    year: value('year'),
  };
}

function findHijriDate(month: number, day: number, now: Date) {
  const startYear = now.getFullYear() - 1;
  const start = new Date(startYear, 0, 1);
  for (let offset = 0; offset < 1100; offset += 1) {
    const candidate = addDays(start, offset);
    const parts = hijriParts(candidate);
    if (parts.month === month && parts.day === day) return candidate;
  }
  return null;
}

export function findUpcomingHijriDate(
  month: number,
  day: number,
  now: Date,
) {
  const today = startOfDay(now);
  for (let offset = 0; offset < 1100; offset += 1) {
    const candidate = addDays(today, offset);
    const parts = hijriParts(candidate);
    if (parts.month === month && parts.day === day) return candidate;
  }
  return null;
}

export function findPreviousHijriDate(
  month: number,
  day: number,
  now: Date,
) {
  const today = startOfDay(now);
  for (let offset = 0; offset < 1100; offset += 1) {
    const candidate = addDays(today, -offset);
    const parts = hijriParts(candidate);
    if (parts.month === month && parts.day === day) return candidate;
  }
  return null;
}

export function formatHijriDate(date: Date, locale: IslamicCalendarLocale) {
  return new Intl.DateTimeFormat(`${localeMap[locale]}-u-ca-islamic-umalqura`, {
    calendar: 'islamic-umalqura',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatGregorianDate(date: Date, locale: IslamicCalendarLocale) {
  return new Intl.DateTimeFormat(localeMap[locale], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function getRamadanCycle(now: Date) {
  const today = startOfDay(now);
  let ramadanStart = findPreviousHijriDate(9, 1, today);
  let eidStart = ramadanStart ? findUpcomingHijriDate(10, 1, ramadanStart) : null;

  if (!ramadanStart || (eidStart && today >= eidStart)) {
    ramadanStart = findUpcomingHijriDate(9, 1, addDays(today, 1));
    eidStart = ramadanStart ? findUpcomingHijriDate(10, 1, ramadanStart) : null;
  }

  if (!ramadanStart) {
    return null;
  }

  const duringRamadan =
    today >= ramadanStart && eidStart !== null && today < eidStart;
  const ramadanDay = duringRamadan
    ? Math.min(30, daysBetween(ramadanStart, today) + 1)
    : null;
  const eidDay = eidStart ? daysBetween(today, eidStart) : null;
  const daysUntilRamadan = duringRamadan ? 0 : daysBetween(today, ramadanStart);

  return {
    ramadanStart,
    eidStart,
    ramadanDay,
    eidDay,
    daysUntilRamadan,
  };
}

export function getHijriEventDates(now: Date) {
  const cycle = getRamadanCycle(now);
  if (!cycle) return null;
  return {
    lastTenStart: findUpcomingHijriDate(9, 20, cycle.ramadanStart),
    eidStart: cycle.eidStart,
    dhulHijjahStart: findUpcomingHijriDate(12, 1, cycle.ramadanStart),
  };
}
