import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProductStatus } from './storage';

export type OfflineDatabaseProduct = {
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  status: ProductStatus;
  source: string;
};

const WEB_OFFLINE_KEY = 'halalscanner:web-sqlite-fallback';

export async function findOfflineProduct(
  barcode: string,
): Promise<OfflineDatabaseProduct | null> {
  try {
    const stored = await AsyncStorage.getItem(WEB_OFFLINE_KEY);
    const products = stored ? JSON.parse(stored) as OfflineDatabaseProduct[] : [];
    return products.find((product) => product.barcode === barcode) || null;
  } catch {
    return null;
  }
}

export async function upsertOfflineProduct(product: OfflineDatabaseProduct) {
  try {
    const stored = await AsyncStorage.getItem(WEB_OFFLINE_KEY);
    const products = stored ? JSON.parse(stored) as OfflineDatabaseProduct[] : [];
    await AsyncStorage.setItem(
      WEB_OFFLINE_KEY,
      JSON.stringify([
        product,
        ...products.filter((item) => item.barcode !== product.barcode),
      ].slice(0, 500)),
    );
  } catch {
    // Browser storage may be unavailable in private or restricted contexts.
  }
}
