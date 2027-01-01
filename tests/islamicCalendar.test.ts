import { describe, expect, it } from 'vitest';
import {
  formatHijriDate,
  getRamadanCycle,
  getHijriEventDates,
} from '../src/islamicCalendar';

describe('Islamic calendar synchronization', () => {
  it('formats the live Umm al-Qura Hijri date', () => {
    expect(formatHijriDate(new Date(2027, 1, 8), 'en')).toContain('Ramadan');
  });

  it('reports Ramadan 1 for February 8 2027', () => {
    const cycle = getRamadanCycle(new Date(2027, 1, 8));
    expect(cycle?.ramadanDay).toBe(1);
  });

  it('reports Eid after the Ramadan month', () => {
    const cycle = getRamadanCycle(new Date(2027, 2, 9));
    expect(cycle?.ramadanDay).toBeNull();
    expect(cycle?.daysUntilRamadan).toBeGreaterThan(0);

    const events = getHijriEventDates(new Date(2027, 1, 8));
    expect(events?.eidStart).not.toBeNull();
  });

  it('counts Ramadan days dynamically', () => {
    const cycle = getRamadanCycle(new Date(2027, 1, 28));
    expect(cycle?.ramadanDay).toBe(21);
  });
});
