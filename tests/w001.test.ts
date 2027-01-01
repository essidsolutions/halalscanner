import { describe, expect, it } from 'vitest';
import { assessIngredients } from '../src/openFoodFacts';
import { classifyWithHardcodedDatabase } from '../src/haramDatabase';
import { classifyProductEvidence } from '../src/classification';

describe('W001 unsafe verdicts', () => {
  it('classifies exact Portuguese pork barcode as haram', () => {
    const result = classifyWithHardcodedDatabase(
      '5601312180692',
      'carne de Porco à portuguesa',
      ['Continente'],
      '',
    );
    expect(result.status).toBe('haram');
  });

  it('classifies the second pork fixture by exact barcode', () => {
    const result = classifyWithHardcodedDatabase(
      '5607047005859',
      '',
      [],
      '',
    );
    expect(result.status).toBe('haram');
  });

  it('does not infer halal from Vidal name only', () => {
    const result = classifyProductEvidence({
      barcode: '8413178360180',
      name: 'Vidal',
      brands: ['Vidal'],
      ingredients: '',
    });
    expect(result.status).not.toBe('halal');
    expect(result.status).toBe('unknown');
  });

  it('does not turn empty ingredients green', () => {
    expect(assessIngredients('').status).toBe('review');
  });

  it('marks plain water and basic mineral water halal', () => {
    expect(assessIngredients('water').status).toBe('halal');
    expect(assessIngredients('water, sugar, salt').status).toBe('halal');
  });

  it('marks unspecified gelatin as doubtful', () => {
    expect(assessIngredients('gelatin').status).toBe('review');
  });

  it('marks arbitrary text as doubtful rather than halal', () => {
    expect(assessIngredients('some unknown ingredients').status).toBe('review');
  });

  it('invalidates stale green status', () => {
    const result = classifyProductEvidence({
      barcode: '8413178360180',
      name: 'Vidal',
      brands: ['Vidal'],
      ingredients: '',
    });
    expect(result.status).toBe('unknown');
  });
});
