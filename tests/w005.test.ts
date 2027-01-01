import { describe, expect, it } from 'vitest';
import { evaluateRuleEngine } from '../src/ruleEngine';

describe('W005 multilingual conformance', () => {
  it('matches exact pork barcode', () => {
    expect(evaluateRuleEngine('', '5601312180692').status).toBe('haram');
  });

  it.each([
    ['porco', 'pt'],
    ['porc', 'fr'],
    ['Schweinefleisch', 'de'],
    ['cerdo', 'es'],
    ['خنزير', 'ar'],
  ])('matches haram term %s', (text) => {
    expect(evaluateRuleEngine(text).status).toBe('haram');
  });

  it('does not let a negation false-green', () => {
    expect(evaluateRuleEngine('pork-free')).toMatchObject({
      status: 'doubtful',
    });
  });

  it('marks E471 as doubtful', () => {
    expect(evaluateRuleEngine('E471')).toMatchObject({
      status: 'doubtful',
    });
  });

  it('marks empty text unknown', () => {
    expect(evaluateRuleEngine('').status).toBe('unknown');
  });

  it('marks plain water halal', () => {
    expect(evaluateRuleEngine('mineral water').status).toBe('halal');
  });

  it('marks unsupported text doubtful', () => {
    expect(evaluateRuleEngine('unreadable proprietary blend').status).toBe('doubtful');
  });
});
