import AsyncStorage from '@react-native-async-storage/async-storage';

export type ProductStatus =
  | 'certified'
  | 'halal'
  | 'haram'
  | 'doubtful'
  | 'review'
  | 'unknown'
  | 'not_found'
  | 'network_error';

export type ManagedProduct = {
  id: string;
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  status: ProductStatus;
  imageUrl?: string;
};

export type ProductSubmission = {
  id: string;
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  imageUrl: string;
  contact: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export type WebsiteSettings = {
  maintenanceMode: boolean;
  submissionsEnabled: boolean;
  announcement: string;
};

export type AdminActivity = {
  id: string;
  type: 'submission' | 'product' | 'settings';
  title: string;
  detail: string;
  createdAt: string;
};

export type GlobalDatabaseMetadata = {
  lastUpdatedAt: string;
  updatedProductCount: number;
  source: string;
};

export type WatchlistItem = {
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  status: ProductStatus;
  addedAt: string;
};

export type ScanHistoryItem = {
  barcode: string;
  name: string;
  brand: string;
  status: ProductStatus;
  scannedAt: string;
};

export type ShoppingItem = {
  id: string;
  name: string;
  barcode: string;
  purchased: boolean;
};

export type AllergySettings = {
  allergens: string[];
};

export type AppTheme = 'dark' | 'light';
export type AppLanguage = 'en' | 'ar' | 'fr' | 'pt' | 'de';

export type AppearancePreferences = {
  theme: AppTheme;
  language: AppLanguage;
};

const PRODUCTS_KEY = 'halalscanner:products';
const SUBMISSIONS_KEY = 'halalscanner:submissions';
const WEBSITE_KEY = 'halalscanner:website';
const WATCHLIST_KEY = 'halalscanner:watchlist';
const HISTORY_KEY = 'halalscanner:history';
const SHOPPING_KEY = 'halalscanner:shopping';
const ALLERGY_KEY = 'halalscanner:allergies';
const OFFLINE_CACHE_KEY = 'halalscanner:offline-cache';
const APPEARANCE_KEY = 'halalscanner:appearance';
const ACTIVITY_KEY = 'halalscanner:admin-activity';
const DATABASE_META_KEY = 'halalscanner:database-meta';

export async function getProducts(): Promise<ManagedProduct[]> {
  const stored = await AsyncStorage.getItem(PRODUCTS_KEY);
  if (stored) return JSON.parse(stored) as ManagedProduct[];
  return [];
}

export async function saveProducts(products: ManagedProduct[]) {
  await AsyncStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
}

export async function getSubmissions(): Promise<ProductSubmission[]> {
  const stored = await AsyncStorage.getItem(SUBMISSIONS_KEY);
  if (stored) return JSON.parse(stored) as ProductSubmission[];
  return [];
}

export async function saveSubmissions(submissions: ProductSubmission[]) {
  await AsyncStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(submissions));
}

export async function getWebsiteSettings(): Promise<WebsiteSettings> {
  const stored = await AsyncStorage.getItem(WEBSITE_KEY);
  if (stored) return JSON.parse(stored) as WebsiteSettings;
  return {
    maintenanceMode: false,
    submissionsEnabled: true,
    announcement: '',
  };
}

export async function saveWebsiteSettings(settings: WebsiteSettings) {
  await AsyncStorage.setItem(WEBSITE_KEY, JSON.stringify(settings));
}

export async function getWatchlist(): Promise<WatchlistItem[]> {
  const stored = await AsyncStorage.getItem(WATCHLIST_KEY);
  return stored ? JSON.parse(stored) as WatchlistItem[] : [];
}

export async function saveWatchlist(items: WatchlistItem[]) {
  await AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify(items));
}

export async function getScanHistory(): Promise<ScanHistoryItem[]> {
  const stored = await AsyncStorage.getItem(HISTORY_KEY);
  return stored ? JSON.parse(stored) as ScanHistoryItem[] : [];
}

export async function saveScanHistory(items: ScanHistoryItem[]) {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(items));
}

export async function getShoppingList(): Promise<ShoppingItem[]> {
  const stored = await AsyncStorage.getItem(SHOPPING_KEY);
  return stored ? JSON.parse(stored) as ShoppingItem[] : [];
}

export async function saveShoppingList(items: ShoppingItem[]) {
  await AsyncStorage.setItem(SHOPPING_KEY, JSON.stringify(items));
}

export async function getAllergySettings(): Promise<AllergySettings> {
  const stored = await AsyncStorage.getItem(ALLERGY_KEY);
  return stored ? JSON.parse(stored) as AllergySettings : { allergens: [] };
}

export async function saveAllergySettings(settings: AllergySettings) {
  await AsyncStorage.setItem(ALLERGY_KEY, JSON.stringify(settings));
}

export async function getOfflineCache(): Promise<ManagedProduct[]> {
  const stored = await AsyncStorage.getItem(OFFLINE_CACHE_KEY);
  return stored ? JSON.parse(stored) as ManagedProduct[] : [];
}

export async function saveOfflineCache(products: ManagedProduct[]) {
  await AsyncStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(products));
}

export async function clearPersonalHistory() {
  await Promise.all([
    AsyncStorage.removeItem(WATCHLIST_KEY),
    AsyncStorage.removeItem(SHOPPING_KEY),
    AsyncStorage.removeItem(ALLERGY_KEY),
  ]);
}

export async function clearScanHistory() {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

export async function exportPersonalData(): Promise<string> {
  const [history, watchlist, shopping, allergies] = await Promise.all([
    getScanHistory(),
    getWatchlist(),
    getShoppingList(),
    getAllergySettings(),
  ]);
  return JSON.stringify({ history, watchlist, shopping, allergies }, null, 2);
}

export async function getAppearancePreferences(): Promise<AppearancePreferences> {
  const stored = await AsyncStorage.getItem(APPEARANCE_KEY);
  if (!stored) return { theme: 'dark', language: 'en' };
  return JSON.parse(stored) as AppearancePreferences;
}

export async function saveAppearancePreferences(preferences: AppearancePreferences) {
  await AsyncStorage.setItem(APPEARANCE_KEY, JSON.stringify(preferences));
}

export async function getAdminActivity(): Promise<AdminActivity[]> {
  const stored = await AsyncStorage.getItem(ACTIVITY_KEY);
  return stored ? JSON.parse(stored) as AdminActivity[] : [];
}

export async function saveAdminActivity(items: AdminActivity[]) {
  await AsyncStorage.setItem(ACTIVITY_KEY, JSON.stringify(items));
}

export async function getDatabaseMetadata(): Promise<GlobalDatabaseMetadata> {
  const stored = await AsyncStorage.getItem(DATABASE_META_KEY);
  if (stored) return JSON.parse(stored) as GlobalDatabaseMetadata;
  return {
    lastUpdatedAt: '',
    updatedProductCount: 0,
    source: 'Local browser database',
  };
}

export async function saveDatabaseMetadata(metadata: GlobalDatabaseMetadata) {
  await AsyncStorage.setItem(DATABASE_META_KEY, JSON.stringify(metadata));
}
