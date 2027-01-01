import rules from './rules.v1.json';

type RuleStatus = 'halal' | 'haram' | 'doubtful' | 'unknown';

export type RuleEvaluation = {
  status: RuleStatus;
  ruleVersion: string;
  ruleIds: string[];
  matchedTerms: string[];
  certainty: 'verified' | 'high' | 'review';
  reason: string;
};

function normalize(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
    .trim();
}

export function evaluateRuleEngine(
  text: string,
  barcode?: string,
): RuleEvaluation {
  const normalized = normalize(text);

  for (const product of rules.exact_haram_products) {
    if (barcode && barcode === product.barcode) {
      return {
        status: 'haram',
        ruleVersion: rules.rule_version,
        ruleIds: [product.canonical_id],
        matchedTerms: [product.name],
        certainty: 'verified',
        reason: 'Explicit verified pork product',
      };
    }
    if (
      product.aliases.some((alias) =>
        normalized.includes(normalize(alias)),
      )
    ) {
      return {
        status: 'haram',
        ruleVersion: rules.rule_version,
        ruleIds: [product.canonical_id],
        matchedTerms: product.aliases.filter((alias) =>
          normalized.includes(normalize(alias)),
        ),
        certainty: 'verified',
        reason: 'Explicit verified pork product name',
      };
    }
  }

  const plainWaterTerms = [
    'plain water',
    'drinking water',
    'mineral water',
    'spring water',
    'sparkling water',
    'carbonated water',
    'eau',
    'agua',
    'wasser',
    'ماء',
  ];
  if (
    plainWaterTerms.some((term) => normalized.includes(normalize(term)))
    && !rules.review_terms.some((rule) =>
      rule.terms.some((term) => normalized.includes(normalize(term))),
    )
  ) {
    return {
      status: 'halal',
      ruleVersion: rules.rule_version,
      ruleIds: ['SAFE-PLAIN-WATER'],
      matchedTerms: ['water'],
      certainty: 'high',
      reason: 'Plain water without haram or ambiguous additives',
    };
  }

  if (
    rules.negation_phrases.some((phrase) =>
      normalized.includes(normalize(phrase)),
    )
  ) {
    return {
      status: 'doubtful',
      ruleVersion: rules.rule_version,
      ruleIds: ['NEGATION-ONLY'],
      matchedTerms: [],
      certainty: 'review',
      reason: 'Negative-label text requires complete ingredient confirmation',
    };
  }

  for (const rule of rules.haram_terms) {
    const matched = rule.terms.filter((term) =>
      normalized.includes(normalize(term)),
    );
    if (matched.length > 0) {
      return {
        status: 'haram',
        ruleVersion: rules.rule_version,
        ruleIds: [rule.canonical_id],
        matchedTerms: matched,
        certainty: 'high',
        reason: 'Explicit haram ingredient term',
      };
    }
  }

  for (const rule of rules.review_terms) {
    const matched = rule.terms.filter((term) =>
      normalized.includes(normalize(term)),
    );
    if (matched.length > 0) {
      return {
        status: 'doubtful',
        ruleVersion: rules.rule_version,
        ruleIds: [rule.canonical_id],
        matchedTerms: matched,
        certainty: 'review',
        reason: 'Ingredient source or origin requires verification',
      };
    }
  }

  if (!normalized) {
    return {
      status: 'unknown',
      ruleVersion: rules.rule_version,
      ruleIds: [],
      matchedTerms: [],
      certainty: 'review',
      reason: 'Complete ingredient evidence unavailable',
    };
  }

  return {
    status: 'doubtful',
    ruleVersion: rules.rule_version,
    ruleIds: ['NO-VERIFIED-POSITIVE-EVIDENCE'],
    matchedTerms: [],
    certainty: 'review',
    reason: 'No explicit verified Halal match',
  };
}
