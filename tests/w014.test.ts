import { describe, expect, it } from 'vitest';
import { lookupENumber } from '../src/eNumberEngine';

describe('W014 E/INS registry', () => {
  it('normalizes E471', () => {
    expect(lookupENumber('E471')?.status).toBe('doubtful');
  });
  it('normalizes INS471', () => {
    expect(lookupENumber('INS471')?.status).toBe('doubtful');
  });
  it('marks animal bone phosphate as haram by conservative rule', () => {
    expect(lookupENumber('E542')?.status).toBe('haram');
  });
  it('returns null for unknown additive', () => {
    expect(lookupENumber('E9999')).toBeNull();
  });
});
