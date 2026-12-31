import { describe, expect, it } from 'vitest';
import { evaluateRuleEngine } from '../src/ruleEngine';

describe('W013 multilingual ingredient coverage', () => {
  it.each([
    ['porco', 'pt'],
    ['suíno', 'pt'],
    ['porc', 'fr'],
    ['Schweinefleisch', 'de'],
    ['cerdo', 'es'],
    ['لحم خنزير', 'ar'],
  ])('detects %s', (text) => {
    expect(evaluateRuleEngine(text).status).toBe('haram');
  });
});
