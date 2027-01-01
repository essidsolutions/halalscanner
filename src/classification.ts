import { classifyWithHardcodedDatabase } from './haramDatabase';

export type VerdictStatus =
  | 'certified'
  | 'halal'
  | 'haram'
  | 'doubtful'
  | 'unknown'
  | 'not_found'
  | 'network_error';

export type ClassificationInput = {
  barcode?: string;
  name?: string;
  brands?: string[];
  ingredients?: string;
  categories?: string[];
  certifiedEvidence?: boolean;
};

export type ClassificationResult = {
  status: VerdictStatus;
  reasons: string[];
  matchedTerms: string[];
  certainty: 'verified' | 'high' | 'review';
  explanation: string;
};

export function classifyProductEvidence(
  input: ClassificationInput,
): ClassificationResult {
  const hardcoded = classifyWithHardcodedDatabase(
    input.barcode,
    input.name,
    input.brands,
    [input.ingredients, ...(input.categories || [])].filter(Boolean).join(' '),
  );

  if (hardcoded.status === 'haram') {
    return {
      status: 'haram',
      reasons: hardcoded.reasons,
      matchedTerms: hardcoded.matchedTerms,
      certainty: hardcoded.certainty,
      explanation: hardcoded.explanation,
    };
  }

  if (input.certifiedEvidence) {
    return {
      status: 'certified',
      reasons: ['Verified halal certification evidence matched the product scope'],
      matchedTerms: [],
      certainty: 'verified',
      explanation: 'A verified certificate and active product scope support this decision.',
    };
  }

  if (hardcoded.status === 'halal') {
    return {
      status: 'halal',
      reasons: hardcoded.reasons,
      matchedTerms: hardcoded.matchedTerms,
      certainty: 'high',
      explanation: hardcoded.explanation,
    };
  }

  if (!input.ingredients?.trim()) {
    return {
      status: 'unknown',
      reasons: ['Complete ingredient evidence is unavailable'],
      matchedTerms: [],
      certainty: 'review',
      explanation: 'The product cannot be confirmed Halal until ingredients or certification are verified.',
    };
  }

  if (hardcoded.status === 'review') {
    return {
      status: 'doubtful',
      reasons: hardcoded.reasons,
      matchedTerms: hardcoded.matchedTerms,
      certainty: 'review',
      explanation: hardcoded.explanation,
    };
  }

  return {
    status: 'doubtful',
    reasons: ['Ingredient evidence was not enough for a verified Halal verdict'],
    matchedTerms: [],
    certainty: 'review',
    explanation: 'No explicit haram match was found, but missing certification or source evidence prevents green.',
  };
}
