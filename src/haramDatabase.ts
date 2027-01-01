import type { HalalStatus } from './openFoodFacts';

export type HardcodedProductRule = {
  barcode: string;
  status: 'haram';
  name: string;
  reason: string;
  aliases: string[];
  explanation: Record<'en' | 'ar' | 'fr' | 'pt' | 'de', string>;
};

export type HardcodedIngredientRule = {
  status: 'haram' | 'review';
  terms: string[];
  reason: string;
  explanation: Record<'en' | 'ar' | 'fr' | 'pt' | 'de', string>;
};

export type RuleExplanation = Record<'en' | 'ar' | 'fr' | 'pt' | 'de', string>;

export const HARAM_PRODUCT_DATABASE: HardcodedProductRule[] = [
  {
    barcode: '5607047005859',
    status: 'haram',
    name: 'Presunto / Produto com carne de porco',
    reason: 'Explicit pork product',
    aliases: [
      'presunto',
      'pork ham',
      'jambon porc',
      'schinken schweinefleisch',
      'jamon cerdo',
      'لحم خنزير',
    ],
    explanation: {
      en: 'The exact barcode is a pork or pork-ham product. Pork and pork-derived ingredients are prohibited.',
      ar: 'الرمز يطابق منتجًا من لحم الخنزير أو لحم الخنزير المقدد. الخنزير ومشتقاته محرمة.',
      fr: 'Ce code correspond à un produit au porc ou au jambon de porc. Le porc et ses dérivés sont interdits.',
      pt: 'Este código corresponde a um produto de porco ou presunto. Porco e derivados são Haram.',
      de: 'Dieser Barcode entspricht einem Schweine- oder Schinkenprodukt. Schweinefleisch und Abkömmlinge sind haram.',
    },
  },
  {
    barcode: '5601312180692',
    status: 'haram',
    name: 'Carne de Porco à Portuguesa',
    reason: 'Explicit pork product',
    aliases: [
      'carne de porco',
      'porco portuguesa',
      'pork portuguese',
      'porc portuguais',
      'schweinefleisch portugiesisch',
      'lomo de cerdo portuguesa',
      'لحمة خنزير',
      'خنزير',
    ],
    explanation: {
      en: 'Pork is explicitly named in the product name. Pork and all pork-derived ingredients are prohibited.',
      ar: 'يذكر اسم المنتج صراحةً لحم الخنزير. الخنزير ومشتقاته محرمة.',
      fr: 'Le nom du produit indique explicitement du porc. Le porc et ses dérivés sont interdits.',
      pt: 'O nome do produto indica explicitamente carne de porco. Porco e derivados são Haram.',
      de: 'Der Produktname nennt ausdrücklich Schweinefleisch. Schweinefleisch und Abkömmlinge sind haram.',
    },
  },
];

export const HARAM_INGREDIENT_DATABASE: HardcodedIngredientRule[] = [
  {
    status: 'haram',
    reason: 'Pork or pig-derived ingredient',
    terms: [
      'pork', 'porc', 'porco', 'cochon', 'carne de porco', 'bife de porco',
      'schwein', 'schweinefleisch', 'cerdo', 'cochinillo',
      'khanzir', 'khinzir', 'khînzir', 'pig', 'swine', 'hog',
      'lard', 'bacon', 'ham', 'presunto', 'jambon', 'speck',
      'animal fat', 'pork fat', 'porcine', 'porcine gelatine',
      'graisse animale', 'graisse de porc', 'fett vom schwein',
      'de seb porc', 'gordura animal', 'gordura de porco',
    ],
    explanation: {
      en: 'Pork and pig-derived ingredients are prohibited, including pork meat, lard, bacon, ham, and pork gelatin.',
      ar: 'لحوم الخنزير ومشتقاتها محرمة، وتشمل اللحم والشحم ولحم الخنزير المقدد والجيلاتين.',
      fr: 'Le porc et ses dérivés sont interdits, notamment la viande, le saindoux, le bacon, le jambon et la gélatine porcine.',
      pt: 'Porco e derivados são Haram, incluindo carne de porco, banha, bacon, presunto e gelatina suína.',
      de: 'Schwein und Schweineprodukte sind haram, einschließlich Fleisch, Schmalz, Speck, Schinken und Schweinegelatine.',
    },
  },
  {
    status: 'haram',
    reason: 'Alcohol or alcohol-derived ingredient',
    terms: [
      'alcohol', 'ethanol', 'wine', 'beer', 'rum', 'liqueur', 'brandy',
      'alcool', 'vin', 'alcool', 'cerveja', 'biere', 'bier', 'wein',
      'ماء الكحول', 'كحول', 'خمور',
    ],
    explanation: {
      en: 'Alcohol and alcoholic ingredients are not accepted when used as a food ingredient or residue.',
      ar: 'الكحول والمشروبات الكحولية والمشتقات الكحولية لا يُقبل استخدامها كمكونات غذائية.',
      fr: 'L’alcool et les ingrédients alcoolisés ne sont pas acceptés dans les produits alimentaires.',
      pt: 'Álcool e ingredientes alcoólicos não são aceites como componentes alimentares.',
      de: 'Alkohol und alkoholische Zutaten gelten als nicht zulässig in Lebensmitteln.',
    },
  },
  {
    status: 'haram',
    reason: 'Blood or blood-derived ingredient',
    terms: ['blood', 'blood pudding', 'sang', 'sangue', 'blut', 'دم'],
    explanation: {
      en: 'Blood and blood-based ingredients are prohibited.',
      ar: 'الدم ومشتقات الدم محرمة.',
      fr: 'Le sang et les ingrédients à base de sang sont interdits.',
      pt: 'Sangue e ingredientes à base de sangue são Haram.',
      de: 'Blut und Blutbestandteile sind haram.',
    },
  },
];

export const REVIEW_INGREDIENT_DATABASE: HardcodedIngredientRule[] = [
  {
    status: 'review',
    reason: 'Source must be verified',
    terms: [
      'gelatin', 'gelatine', 'gélatine', 'gelatina', 'gélifiant',
      'enzymes', 'enzyme', 'enzima',
      'e120', 'cochineal', 'carmine', 'crimson',
      'e441', 'e542', 'e631', 'e904', 'shellac',
      'glycerin', 'glycerol', 'mono and diglycerides',
      'mono- and diglycerides', 'emulsifier', 'flavor', 'flavour',
      'natural flavor', 'natural flavour', 'lecithin',
      'rennet', 'animal rennet', 'calf rennet',
      'présure', 'presure',
      'collagen', 'collagene', 'collagène',
      'pepsin', 'pepsina', 'pepsine',
      'suet', 'tallow', 'animal shortening',
    ],
    explanation: {
      en: 'The ingredient source is unclear. It may be plant, animal, or synthetic and requires verification.',
      ar: 'مصدر المكوّن غير واضح وقد يكون نباتيًا أو حيوانيًا أو صناعيًا ويحتاج إلى التحقق.',
      fr: 'La source de cet ingrédient n’est pas claire. Elle peut être végétale, animale ou synthétique.',
      pt: 'A origem do ingrediente não está clara. Pode ser vegetal, animal ou sintética e requer verificação.',
      de: 'Die Herkunft dieses Inhaltsstoffs ist unklar. Er kann pflanzlich, tierisch oder synthetisch sein.',
    },
  },
];

export function normalizeRuleText(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, ' ')
    .trim();
}

export function isPlainWaterEvidence(
    name?: string,
    brands?: string[],
    ingredients?: string,
) {
    const searchable = normalizeRuleText(
      [name || '', (brands || []).join(' '), ingredients || ''].join(' '),
    );
    const waterTerms = [
      'water',
      'drinking water',
      'mineral water',
      'spring water',
      'sparkling water',
      'carbonated water',
      'eau',
      'agua',
      'wasser',
      'mineralwasser',
      'water',
      'ماء',
    ];
    const isWater = waterTerms.some((term) => searchable.includes(normalizeRuleText(term)));
    if (!isWater) return false;

    const ingredientText = normalizeRuleText(ingredients || '');
    if (!ingredientText) {
      return /^(mineral|spring|sparkling|carbonated|drinking|bottled|natural)\s+water$|^water$|eau|agua|wasser|ماء/.test(searchable);
    }

    const allowed = new Set([
      'water',
      'drinking water',
      'mineral water',
      'spring water',
      'sparkling water',
      'carbonated water',
      'carbon dioxide',
      'carbonic acid',
      'mineral',
      'minerals',
      'salt',
      'sodium chloride',
      'eau',
      'agua',
      'wasser',
      'minerales',
      'mineraux',
      'ماء',
    ]);
    const pieces = ingredientText
      .replace(/<[^>]+>/g, '')
      .split(/[,;]+/)
      .map((piece) => piece.trim())
      .filter(Boolean);
    return pieces.length > 0
      && pieces.every((piece) =>
        [...allowed].some((term) =>
          piece === term
          || piece.startsWith(`${term} `)
          || piece.endsWith(` ${term}`),
        ),
      );
}

export function findHardcodedProductRule(
  barcode?: string,
  name?: string,
  brands?: string[],
  ingredients?: string,
) {
  const normalizedBarcode = (barcode || '').trim();
  const barcodeMatch = HARAM_PRODUCT_DATABASE.find(
    (rule) => rule.barcode === normalizedBarcode,
  );
  if (barcodeMatch) return barcodeMatch;

  const searchable = normalizeRuleText(
    [name || '', (brands || []).join(' '), ingredients || ''].join(' '),
  );
  return HARAM_PRODUCT_DATABASE.find((rule) =>
    rule.aliases.some((alias) =>
      searchable.includes(normalizeRuleText(alias)),
    ),
  );
}

export function classifyWithHardcodedDatabase(
  barcode?: string,
  name?: string,
  brands?: string[],
  ingredients?: string,
): {
  status: HalalStatus;
  reasons: string[];
  explanation: string;
  explanations: RuleExplanation;
  matchedTerms: string[];
  certainty: 'verified' | 'high' | 'review';
} {
  const productRule = findHardcodedProductRule(
    barcode,
    name,
    brands,
    ingredients,
  );
  if (productRule) {
    return {
      status: 'haram',
      reasons: [
        `${productRule.reason}: ${productRule.name}`,
        'Matched an explicit verified product or barcode record',
      ],
      explanation: productRule.explanation.en,
      explanations: productRule.explanation,
      matchedTerms: [productRule.name],
      certainty: 'verified',
    };
  }

  const searchable = normalizeRuleText(
    [name || '', (brands || []).join(' '), ingredients || ''].join(' '),
  );

  for (const rule of HARAM_INGREDIENT_DATABASE) {
    const matches = rule.terms.filter((term) =>
      searchable.includes(normalizeRuleText(term)),
    );
    if (matches.length > 0) {
      return {
        status: 'haram',
        reasons: [
          rule.reason,
          `Detected: ${matches.join(', ')}`,
        ],
        explanation: rule.explanation.en,
        explanations: rule.explanation,
        matchedTerms: matches,
        certainty: 'high',
      };
    }
  }

  for (const rule of REVIEW_INGREDIENT_DATABASE) {
    const matches = rule.terms.filter((term) =>
      searchable.includes(normalizeRuleText(term)),
    );
    if (matches.length > 0) {
      return {
        status: 'review',
        reasons: [
          rule.reason,
          `Detected: ${matches.join(', ')}`,
        ],
        explanation: rule.explanation.en,
        explanations: rule.explanation,
        matchedTerms: matches,
        certainty: 'review',
      };
    }
  }

  if (isPlainWaterEvidence(name, brands, ingredients)) {
    return {
      status: 'halal',
      reasons: [
        'Plain drinking water or mineral water without doubtful additives',
        'No haram or source-ambiguous ingredient detected',
      ],
      explanation: 'Plain water and its ordinary mineral/carbonation components do not contain a prohibited ingredient.',
      explanations: {
        en: 'Plain water and its ordinary mineral/carbonation components do not contain a prohibited ingredient.',
        ar: 'المياه العادية ومكوناتها المعدنية المعتادة لا تحتوي على مكوّن محرم.',
        fr: 'L’eau ordinaire et ses composants minéraux ou gazeux ordinaires ne contiennent aucun ingrédient interdit.',
        pt: 'Água comum e seus componentes minerais ou gaseificados não contêm ingrediente Haram.',
        de: 'Gewöhnliches Wasser und die üblichen Mineral- oder Kohlensäurebestandteile enthalten keine verbotenen Zutaten.',
      },
      matchedTerms: ['water'],
      certainty: 'high',
    };
  }

  return {
    status: 'review',
    reasons: [
      'No explicit haram or verified halal match was found',
      'Ingredient and certification verification is still recommended',
    ],
    explanation: 'No explicit haram or verified halal match was found. Ingredient labels and certification should be checked.',
    explanations: {
      en: 'No explicit haram or verified halal match was found. Ingredient labels and certification should be checked.',
      ar: 'لم يُعثر على تطابق حرام صريح أو حلال موثق. يجب التحقق من المكونات والشهادة.',
      fr: 'Aucune correspondance haram explicite ni halal vérifié n’a été trouvée. Vérifiez les ingrédients et la certification.',
      pt: 'Não foi encontrada correspondência Haram explícita nem halal verificável. Verifique ingredientes e certificação.',
      de: 'Es wurde kein eindeutiger haram- oder verifizierter halal-Hinweis gefunden. Zutaten und Zertifizierung prüfen.',
    },
    matchedTerms: [],
    certainty: 'review',
  };
}
