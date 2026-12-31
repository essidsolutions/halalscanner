import { ProductStatus } from './storage';

export type OfflineDatabaseProduct = {
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  status: ProductStatus;
  source: string;
};

export async function findOfflineProduct(
  _barcode: string,
): Promise<OfflineDatabaseProduct | null> {
  return null;
}

export async function upsertOfflineProduct(
  _product: OfflineDatabaseProduct,
) {}
