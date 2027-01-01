import { getOfflineCache, getProducts } from './storage';
import { findOfflineProduct, upsertOfflineProduct } from './offlineDatabase';
import { classifyWithHardcodedDatabase } from './haramDatabase';
import { classifyProductEvidence } from './classification';
import { resolveApiProduct, searchApiProducts } from './apiClient';
import { findHardcodedProductRule } from './haramDatabase';

export type HalalStatus =
  | 'certified'
  | 'halal'
  | 'haram'
  | 'doubtful'
  | 'review'
  | 'unknown'
  | 'not_found'
  | 'network_error';

export type ProductResult = {
  barcode: string;
  name: string;
  brands: string[];
  ingredients: string;
  imageUrl?: string;
  labels: string[];
  status: HalalStatus;
  reasons: string[];
  sourcesChecked: string[];
  nutrition: {
    calories?: number;
    sugar?: number;
    fat?: number;
    protein?: number;
  };
  explanation?: string;
  explanations?: Record<'en' | 'ar' | 'fr' | 'pt' | 'de', string>;
  matchedTerms?: string[];
  certainty?: 'verified' | 'high' | 'review';
};

export type ProductSearchItem = {
  barcode: string;
  name: string;
  brands: string[];
  imageUrl?: string;
  status: HalalStatus;
  ingredients?: string;
  reasons?: string[];
  explanation?: string;
  explanations?: Record<'en' | 'ar' | 'fr' | 'pt' | 'de', string>;
  matchedTerms?: string[];
  certainty?: 'verified' | 'high' | 'review';
};

type OpenFoodFactsProduct = {
  product_name?: string;
  brands?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  labels_tags?: string[];
  categories_tags?: string[];
  product_name_pt?: string;
  labels?: string;
  allergens_tags?: string[];
  ingredients_analysis_tags?: string[];
  image_front_small_url?: string;
  nutriments?: {
    'energy-kcal_100g'?: number;
    sugars_100g?: number;
    fat_100g?: number;
    proteins_100g?: number;
  };
};

const HARAM_TERMS = [
  'pork',
  'porc',
  'porco',
  'carne de porco',
  'bife de porco',
  'porcina',
  'schwein',
  'schweine',
  'cerdo',
  'cochon',
  'khanzir',
  'khînzir',
  'pig',
  'bacon',
  'lard',
  'gelatin',
  'blood',
  'alcohol',
  'ethanol',
  'wine',
  'beer',
  'rum',
];

const DOUBTFUL_TERMS = [
  'e120',
  'cochineal',
  'carmine',
  'e441',
  'e542',
  'e631',
  'e904',
  'shellac',
  'emulsifier',
  'enzyme',
  'flavor',
  'flavour',
  'mono and diglycerides',
  'glycerin',
  'glycerol',
];

export function assessIngredients(text: string) {
  const shared = classifyProductEvidence({
    ingredients: text,
  });
  if (shared.status === 'haram') {
    return {
      status: 'haram' as const,
      reasons: shared.reasons,
    };
  }
  if (shared.status === 'doubtful') {
    return {
      status: 'review' as const,
      reasons: shared.reasons,
    };
  }
  if (shared.status === 'halal') {
    return {
      status: 'halal' as const,
      reasons: shared.reasons,
    };
  }
  if (!text.trim()) {
    return {
      status: 'review' as const,
      reasons: ['No ingredient information was provided'],
    };
  }

  const normalized = text.toLowerCase();
  const haramMatches = HARAM_TERMS.filter((term) =>
    normalized.includes(term),
  );
  const doubtfulMatches = DOUBTFUL_TERMS.filter((term) =>
    normalized.includes(term),
  );

  if (haramMatches.length > 0) {
    return {
      status: 'haram' as const,
      reasons: haramMatches.map((term) => `Contains potentially haram ingredient: ${term}`),
    };
  }

  if (doubtfulMatches.length > 0) {
    return {
      status: 'review' as const,
      reasons: doubtfulMatches.map(
        (term) => `Needs verification: ${term} can have different sources`,
      ),
    };
  }

  if (!normalized.trim()) {
    return {
      status: 'review' as const,
      reasons: ['No ingredient information was provided'],
    };
  }

  return {
    status: 'review' as const,
    reasons: [
      'No explicit haram or doubtful terms were detected',
      'A verified halal certification or complete positive evidence is still required',
    ],
  };
}

export async function searchProducts(query: string): Promise<ProductSearchItem[]> {
  const clean = query.trim();
  if (!clean) return [];
  const isBarcodeQuery = /^[0-9]{8,14}$/.test(clean);

  const localResults: ProductSearchItem[] = [];
  try {
    const managed = await getProducts();
    const managedMatches = managed.filter((product) => {
      if (isBarcodeQuery) return product.barcode === clean;
      const haystack = [
        product.name,
        product.brand,
        product.barcode,
        product.ingredients,
      ].join(' ').toLowerCase();
      return haystack.includes(clean.toLowerCase());
    });
    localResults.push(...managedMatches.map((product) => ({
      barcode: product.barcode,
      name: product.name,
      brands: product.brand ? [product.brand] : [],
      imageUrl: product.imageUrl,
      status: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).status,
      ingredients: product.ingredients,
      reasons: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).reasons,
      explanation: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).explanation,
      explanations: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).explanations,
      matchedTerms: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).matchedTerms,
      certainty: classifyWithHardcodedDatabase(
        product.barcode,
        product.name,
        product.brand ? [product.brand] : [],
        product.ingredients,
      ).certainty,
    })));
  } catch {
    // The remote search below remains available.
  }

  if (isBarcodeQuery && localResults.length === 0) {
    const offline = await findOfflineProduct(clean);
    if (offline) {
      const classified = classifyWithHardcodedDatabase(
        offline.barcode,
        offline.name,
        offline.brand ? [offline.brand] : [],
        offline.ingredients,
      );
      localResults.push({
        barcode: offline.barcode,
        name: offline.name,
        brands: offline.brand ? [offline.brand] : [],
        status: classified.status,
        ingredients: offline.ingredients,
        reasons: classified.reasons,
        explanation: classified.explanation,
        explanations: classified.explanations,
        matchedTerms: classified.matchedTerms,
        certainty: classified.certainty,
      });
    }
  }

  let remoteResults: ProductSearchItem[] = [];

  const apiSearch = await searchApiProducts(clean);
  if (apiSearch.ok) {
    for (const product of apiSearch.data.results) {
      if (!product.gtin) continue;
      if (isBarcodeQuery && product.gtin !== clean) continue;
      remoteResults.push({
        barcode: product.gtin,
        name: product.name || 'Unknown product',
        brands: product.brand ? [product.brand] : [],
        imageUrl: product.image_url,
        status: product.status === 'certified'
          ? 'halal'
          : product.status === 'doubtful'
            ? 'review'
            : product.status === 'haram'
              ? 'haram'
              : 'review',
        ingredients: product.ingredients,
        reasons: product.reasons,
      });
    }
  }

  if (isBarcodeQuery && localResults.length === 0) {
    try {
      const direct = await lookupBarcode(clean);
      if (direct.name !== 'Unknown product') {
        const directHardcoded = classifyWithHardcodedDatabase(
          direct.barcode,
          direct.name,
          direct.brands,
          direct.ingredients,
        );
        localResults.push({
          barcode: direct.barcode,
          name: direct.name,
          brands: direct.brands,
          imageUrl: direct.imageUrl,
          status: directHardcoded.status === 'haram'
            ? 'haram'
            : direct.status,
          ingredients: direct.ingredients,
          reasons: directHardcoded.status === 'haram'
            ? directHardcoded.reasons
            : direct.reasons,
          explanations: directHardcoded.explanations,
          explanation: directHardcoded.explanation,
          matchedTerms: directHardcoded.matchedTerms,
          certainty: directHardcoded.certainty,
        });
      }
    } catch {
      // Unknown barcodes remain an explicit no-results state.
    }
  }

  const params = new URLSearchParams({
    fields: 'code,product_name,product_name_pt,brands,image_front_small_url,ingredients_text_en,labels_tags,categories_tags',
    page_size: '24',
  });
  if (isBarcodeQuery) {
    params.set('code', clean);
  } else {
    params.set('search_terms', clean);
  }

  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/search?${params.toString()}`,
      {
        headers: {
          'User-Agent': 'HalalScanner/1.0 (contact@halalscanner.app)',
          Accept: 'application/json',
        },
      },
    );
    if (response.ok) {
      const body = await response.text();
      if (body.trim().startsWith('{')) {
        const data = JSON.parse(body) as {
          products?: Array<{
            code?: string;
            product_name?: string;
            brands?: string;
            image_front_small_url?: string;
            ingredients_text_en?: string;
            labels_tags?: string[];
            categories_tags?: string[];
            product_name_pt?: string;
          }>;
        };
        remoteResults = (data.products || [])
          .filter((product) => product.code)
          .filter((product) => !isBarcodeQuery || product.code === clean)
          .map((product) => {
            const text = [
              product.ingredients_text_en || '',
              (product.labels_tags || []).join(' '),
              product.product_name || '',
              product.product_name_pt || '',
              (product.categories_tags || []).join(' '),
            ].join(' ');
            const hardcoded = classifyWithHardcodedDatabase(
              product.code,
              product.product_name || product.product_name_pt || '',
              product.brands ? product.brands.split(',').map((brand) => brand.trim()) : [],
              product.ingredients_text_en || '',
            );
            const heuristic = assessIngredients(text);
            return {
              barcode: product.code || '',
              name: product.product_name || 'Unknown product',
              brands: product.brands
                ? product.brands.split(',').map((brand) => brand.trim()).filter(Boolean)
                : [],
              imageUrl: product.image_front_small_url,
              status: hardcoded.status === 'haram'
                ? 'haram'
                : heuristic.status,
              ingredients: product.ingredients_text_en || '',
              reasons: hardcoded.status === 'haram'
                ? hardcoded.reasons
                : heuristic.reasons,
              explanation: hardcoded.status === 'haram'
                ? hardcoded.explanation
                : heuristic.reasons.join('. '),
              explanations: hardcoded.explanations,
              matchedTerms: hardcoded.matchedTerms,
              certainty: hardcoded.certainty,
            };
          });
      }
    }
  } catch {
    // Local and direct barcode results remain available.
  }

  const combined = new Map<string, ProductSearchItem>();
  for (const item of [...localResults, ...remoteResults]) {
    if (isBarcodeQuery && item.barcode !== clean) continue;
    const exactRule = findHardcodedProductRule(item.barcode, item.name, item.brands, item.ingredients);
    if (exactRule) {
      const exact = classifyWithHardcodedDatabase(
        item.barcode,
        item.name,
        item.brands,
        item.ingredients,
      );
      item.status = 'haram';
      item.reasons = exact.reasons;
      item.explanation = exact.explanation;
      item.explanations = exact.explanations;
      item.matchedTerms = exact.matchedTerms;
      item.certainty = 'verified';
    }
    const hardcoded = classifyWithHardcodedDatabase(
      item.barcode,
      item.name,
      item.brands,
      item.ingredients,
    );
    if (hardcoded.status === 'haram') {
      item.status = 'haram';
      item.reasons = hardcoded.reasons;
      item.explanation = hardcoded.explanation;
      item.explanations = hardcoded.explanations;
      item.matchedTerms = hardcoded.matchedTerms;
      item.certainty = 'verified';
    }
    if (!combined.has(item.barcode)) combined.set(item.barcode, item);
  }
  return [...combined.values()];
}

export async function lookupBarcode(barcode: string): Promise<ProductResult> {
  const hardcodedBeforeLookup = classifyWithHardcodedDatabase(
    barcode,
    '',
    [],
    '',
  );
  if (hardcodedBeforeLookup.status === 'haram') {
    const hardcodedRule = hardcodedBeforeLookup;
    return {
      barcode,
      name: barcode === '5601312180692'
        ? 'Carne de Porco à Portuguesa'
        : 'Known haram product',
      brands: barcode === '5601312180692'
        ? ['Continente']
        : [],
      ingredients: '',
      labels: [],
      sourcesChecked: ['Hardcoded verified database'],
      status: 'haram',
      reasons: hardcodedRule.reasons,
      explanation: hardcodedRule.explanation,
      explanations: hardcodedRule.explanations,
      matchedTerms: hardcodedRule.matchedTerms,
      certainty: 'verified',
      nutrition: {},
    };
  }

  const apiResult = await resolveApiProduct(barcode);
  if (apiResult.ok) {
    const apiStatus = apiResult.data.status;
    const hardcoded = classifyWithHardcodedDatabase(
      barcode,
      apiResult.data.name,
      apiResult.data.brand ? [apiResult.data.brand] : [],
      apiResult.data.ingredients,
    );
    const status: HalalStatus =
      hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
        : apiStatus === 'certified'
          ? 'certified'
          : apiStatus === 'doubtful'
            ? 'review'
            : apiStatus === 'unknown'
              ? 'unknown'
              : apiStatus === 'not_found'
                ? 'not_found'
                : 'review';
    return {
      barcode,
      name: apiResult.data.name || 'Unknown product',
      brands: apiResult.data.brand ? [apiResult.data.brand] : [],
      ingredients: apiResult.data.ingredients || '',
      labels: [],
      sourcesChecked: apiResult.data.sources_checked || ['local API'],
      status,
      reasons: hardcoded.status === 'haram'
        ? hardcoded.reasons
        : hardcoded.status === 'halal'
          ? hardcoded.reasons
          : apiResult.data.reasons,
      explanation: hardcoded.status === 'haram'
        ? hardcoded.explanation
        : hardcoded.status === 'halal'
          ? hardcoded.explanation
          : apiResult.data.reasons.join('. '),
      explanations: hardcoded.status === 'haram'
        ? hardcoded.explanations
        : hardcoded.status === 'halal'
          ? hardcoded.explanations
        : undefined,
      matchedTerms: hardcoded.matchedTerms,
      certainty: hardcoded.status === 'haram'
        ? 'verified'
        : hardcoded.status === 'halal'
          ? 'high'
        : 'review',
      nutrition: {},
    };
  }

  const sqliteProduct = await findOfflineProduct(barcode);
  if (sqliteProduct) {
    const hardcoded = classifyWithHardcodedDatabase(
      barcode,
      sqliteProduct.name,
      sqliteProduct.brand ? [sqliteProduct.brand] : [],
      sqliteProduct.ingredients,
    );
    const status: HalalStatus =
      hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
        : 'review';
    return {
      barcode,
      name: sqliteProduct.name,
      brands: sqliteProduct.brand ? [sqliteProduct.brand] : [],
      ingredients: sqliteProduct.ingredients,
      labels: [],
      sourcesChecked: ['Offline SQLite database'],
      status,
      reasons: hardcoded.status === 'haram'
        ? hardcoded.reasons
        : ['Loaded from the offline database', 'No network connection is required'],
      explanation: hardcoded.status === 'haram'
        ? hardcoded.explanation
        : 'Cached product record',
      explanations: hardcoded.status === 'haram'
        ? hardcoded.explanations
        : undefined,
      matchedTerms: hardcoded.matchedTerms,
      certainty: hardcoded.certainty,
      nutrition: {},
    };
  }

  const localProducts = await getProducts();
  const localProduct = localProducts.find((product) => product.barcode === barcode);
  if (localProduct) {
    const hardcoded = classifyWithHardcodedDatabase(
      barcode,
      localProduct.name,
      localProduct.brand ? [localProduct.brand] : [],
      localProduct.ingredients,
    );
    await upsertOfflineProduct({
      barcode,
      name: localProduct.name,
      brand: localProduct.brand,
      ingredients: localProduct.ingredients,
      status: hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
          : 'review',
      source: 'Admin database',
    });
    return {
      barcode,
      name: localProduct.name,
      brands: localProduct.brand ? [localProduct.brand] : [],
      ingredients: localProduct.ingredients,
      imageUrl: localProduct.imageUrl,
      labels: [],
      sourcesChecked: ['Admin database'],
      status: hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
          : 'review',
      reasons: hardcoded.status === 'haram'
        ? hardcoded.reasons
        : localProduct.status === 'review'
          ? ['This product is pending additional verification']
          : [`Status: ${localProduct.status}`],
      explanation: hardcoded.status === 'haram'
        ? hardcoded.explanation
        : 'Managed product record',
      explanations: hardcoded.status === 'haram'
        ? hardcoded.explanations
        : undefined,
      matchedTerms: hardcoded.matchedTerms,
      certainty: hardcoded.certainty,
      nutrition: {},
    };
  }

  const offlineCache = await getOfflineCache();
  const cachedProduct = offlineCache.find((product) => product.barcode === barcode);
  if (cachedProduct) {
    const hardcoded = classifyWithHardcodedDatabase(
      barcode,
      cachedProduct.name,
      cachedProduct.brand ? [cachedProduct.brand] : [],
      cachedProduct.ingredients,
    );
    await upsertOfflineProduct({
      barcode,
      name: cachedProduct.name,
      brand: cachedProduct.brand,
      ingredients: cachedProduct.ingredients,
      status: hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
          : 'review',
      source: 'Offline cache',
    });
    return {
      barcode,
      name: cachedProduct.name,
      brands: cachedProduct.brand ? [cachedProduct.brand] : [],
      ingredients: cachedProduct.ingredients,
      imageUrl: cachedProduct.imageUrl,
      labels: [],
      sourcesChecked: ['Offline cache'],
      status: hardcoded.status === 'haram'
        ? 'haram'
        : hardcoded.status === 'halal'
          ? 'halal'
          : 'review',
      reasons: hardcoded.status === 'haram'
        ? hardcoded.reasons
        : ['Loaded from the offline cache', 'Network data was not required'],
      explanation: hardcoded.status === 'haram'
        ? hardcoded.explanation
        : 'Cached product record',
      explanations: hardcoded.status === 'haram'
        ? hardcoded.explanations
        : undefined,
      matchedTerms: hardcoded.matchedTerms,
      certainty: hardcoded.certainty,
      nutrition: {},
    };
  }

  const openFactsSources = [
    ['Open Food Facts', 'https://world.openfoodfacts.org'],
    ['Open Products Facts', 'https://world.openproductsfacts.org'],
    ['Open Beauty Facts', 'https://world.openbeautyfacts.org'],
    ['Open Pet Food Facts', 'https://world.openpetfoodfacts.org'],
  ] as const;
  const checkedSources: string[] = [];

  for (const [sourceName, baseUrl] of openFactsSources) {
    checkedSources.push(sourceName);
    try {
      const response = await fetch(
        `${baseUrl}/api/v2/product/${encodeURIComponent(barcode)}.json`,
        {
          headers: {
            'User-Agent': 'HalalScanner/1.0 (contact@halalscanner.app)',
          },
        },
      );
      if (!response.ok) continue;

      const data = (await response.json()) as {
        status?: number;
        product?: OpenFoodFactsProduct;
      };
      if (data.status !== 1 || !data.product) continue;

      const product = data.product;
      const ingredients =
        product.ingredients_text_en || product.ingredients_text || '';
      const labels = product.labels_tags || [];
      const combinedText = [
        ingredients,
        product.labels || '',
        labels.join(' '),
        product.product_name || '',
        (product.categories_tags || []).join(' '),
      ].join(' ');
      const hardcoded = classifyWithHardcodedDatabase(
        barcode,
        product.product_name || '',
        product.brands ? product.brands.split(',').map((brand) => brand.trim()) : [],
        combinedText,
      );
      const assessment = hardcoded.status === 'haram'
        ? hardcoded
        : assessIngredients(combinedText);

      await upsertOfflineProduct({
        barcode,
        name: product.product_name || 'Unknown product',
        brand: product.brands || '',
        ingredients,
        status: assessment.status,
        source: 'Open Food Facts',
      });

      return {
        barcode,
        name: product.product_name || 'Unknown product',
        brands: product.brands
          ? product.brands.split(',').map((item) => item.trim())
          : [],
        ingredients,
        imageUrl: product.image_front_small_url,
        labels,
        sourcesChecked: checkedSources,
        nutrition: {
          calories: product.nutriments?.['energy-kcal_100g'],
          sugar: product.nutriments?.sugars_100g,
          fat: product.nutriments?.fat_100g,
          protein: product.nutriments?.proteins_100g,
        },
        explanation: hardcoded.status === 'haram'
          ? hardcoded.explanation
          : assessment.reasons.join('. '),
        explanations: hardcoded.status === 'haram'
          ? hardcoded.explanations
          : undefined,
        matchedTerms: hardcoded.matchedTerms,
        certainty: hardcoded.status === 'haram'
          ? hardcoded.certainty
          : 'review',
        ...assessment,
      };
    } catch {
      continue;
    }
  }

  checkedSources.push('UPCitemdb');
  try {
    const response = await fetch(
      `https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(barcode)}`,
    );
    if (response.ok) {
      const data = (await response.json()) as {
        items?: Array<{ title?: string; brand?: string }>;
      };
      const item = data.items?.[0];
      if (item?.title) {
        return {
          barcode,
          name: item.title,
          brands: item.brand ? [item.brand] : [],
          ingredients: '',
          labels: [],
          sourcesChecked: checkedSources,
          status: 'review',
          reasons: [
            'Product metadata was found, but ingredient data was not available',
            'A halal certification or manufacturer ingredient source is required',
          ],
          nutrition: {},
        };
      }
    }
  } catch {
    // The final result below remains an explicit review result.
  }

  return {
    barcode,
    name: 'Unknown product',
    brands: [],
    ingredients: '',
    labels: [],
    sourcesChecked: checkedSources,
    status: 'review',
    reasons: [
      'No product record was found in the checked databases',
      'Halal status cannot be determined without the ingredient list or certification',
    ],
    nutrition: {},
  };
}
