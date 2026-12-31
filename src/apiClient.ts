export type ApiClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: 'network_error' | 'timeout' | 'invalid' | 'not_found' | 'unknown'; message: string };

const pending = new Map<string, Promise<ApiClientResult<unknown>>>();

export function getApiBaseUrl() {
  return process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') || '';
}

async function request<T>(
  path: string,
  timeoutMs = 5000,
): Promise<ApiClientResult<T>> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, kind: 'unknown', message: 'API base URL is not configured' };
  }

  const key = `${baseUrl}${path}`;
  const existing = pending.get(key);
  if (existing) return existing as Promise<ApiClientResult<T>>;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const promise = (async () => {
    try {
      const response = await fetch(key, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (response.status === 404) {
        return { ok: false, kind: 'not_found', message: 'No product record found' } as ApiClientResult<T>;
      }
      if (response.status === 422) {
        return { ok: false, kind: 'invalid', message: 'Invalid barcode or request' } as ApiClientResult<T>;
      }
      if (!response.ok) {
        return { ok: false, kind: 'network_error', message: `API returned ${response.status}` } as ApiClientResult<T>;
      }
      return { ok: true, data: await response.json() as T } as ApiClientResult<T>;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { ok: false, kind: 'timeout', message: 'API lookup timed out' } as ApiClientResult<T>;
      }
      return { ok: false, kind: 'network_error', message: 'API lookup failed' } as ApiClientResult<T>;
    } finally {
      clearTimeout(timeout);
      pending.delete(key);
    }
  })();
  pending.set(key, promise as Promise<ApiClientResult<unknown>>);
  return promise;
}

export type ApiProduct = {
  gtin: string;
  name?: string;
  brand?: string;
  ingredients?: string;
  image_url?: string;
  status: 'certified' | 'halal' | 'haram' | 'doubtful' | 'unknown' | 'not_found' | 'network_error';
  reasons: string[];
  sources_checked: string[];
};

export type ApiSearchResponse = {
  count: number;
  results: ApiProduct[];
  status?: 'network_error';
};

export function resolveApiProduct(gtin: string) {
  return request<ApiProduct>(`/v1/products/resolve?gtin=${encodeURIComponent(gtin)}`);
}

export function searchApiProducts(query: string) {
  return request<ApiSearchResponse>(`/v1/products/search?q=${encodeURIComponent(query)}`);
}
