import * as SQLite from 'expo-sqlite';
import { ProductStatus } from './storage';

export type OfflineDatabaseProduct = {
  barcode: string;
  name: string;
  brand: string;
  ingredients: string;
  status: ProductStatus;
  source: string;
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('halalscanner-offline.db');
  }
  const database = await databasePromise;
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS products (
      barcode TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      ingredients TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'review',
      source TEXT NOT NULL DEFAULT 'offline'
    );
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
  `);
  return database;
}

export async function findOfflineProduct(
  barcode: string,
): Promise<OfflineDatabaseProduct | null> {
  try {
    const database = await getDatabase();
    const row = await database.getFirstAsync<{
      barcode: string;
      name: string;
      brand: string;
      ingredients: string;
      status: ProductStatus;
      source: string;
    }>('SELECT barcode, name, brand, ingredients, status, source FROM products WHERE barcode = ? LIMIT 1', [barcode]);
    return row || null;
  } catch {
    return null;
  }
}

export async function upsertOfflineProduct(product: OfflineDatabaseProduct) {
  try {
    const database = await getDatabase();
    await database.runAsync(
      `INSERT INTO products (barcode, name, brand, ingredients, status, source)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(barcode) DO UPDATE SET
         name = excluded.name,
         brand = excluded.brand,
         ingredients = excluded.ingredients,
         status = excluded.status,
         source = excluded.source`,
      [product.barcode, product.name, product.brand, product.ingredients, product.status, product.source],
    );
  } catch {
    // AsyncStorage remains the fallback cache.
  }
}
