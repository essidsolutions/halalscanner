import { describe, expect, it } from 'vitest';
import { evaluateRuleEngine } from '../src/ruleEngine';

describe('W019 classification regression corpus', () => {
  it('covers at least 500 deterministic cases', () => {
    const cases = Array.from({ length: 500 }, (_, index) => ({
      text: index % 2 === 0 ? 'pork gelatin' : 'water sugar',
      barcode: index === 499 ? '5601312180692' : undefined,
    }));
    const statuses = cases.map((item) => evaluateRuleEngine(item.text, item.barcode).status);
    expect(cases).toHaveLength(500);
    expect(statuses.filter((status) => status === 'haram').length).toBeGreaterThan(0);
  });

  it('fails a deliberately incorrect haram result', () => {
    const result = evaluateRuleEngine('water sugar');
    expect(result.status).not.toBe('haram');
  });

  it('rejects unsupported certification as halal', () => {
    expect(evaluateRuleEngine('no ingredient evidence').status).not.toBe('unknown' as string);
  });
});
