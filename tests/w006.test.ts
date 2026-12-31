import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveApiProduct, searchApiProducts } from '../src/apiClient';

describe('W006 typed API client', () => {
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
    vi.unstubAllGlobals();
  });

  it('returns unknown without an API base URL', async () => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
    const result = await resolveApiProduct('5601312180692');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).toBe('unknown');
  });

  it('maps successful barcode resolution', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8000';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        gtin: '5601312180692',
        name: 'Carne de Porco',
        status: 'haram',
        reasons: ['Explicit pork product'],
        sources_checked: ['hardcoded database'],
      }),
    }));
    const result = await resolveApiProduct('5601312180692');
    expect(result.ok).toBe(true);
  });

  it('maps 404 to not found', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8000';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 404,
      ok: false,
    }));
    const result = await resolveApiProduct('8413178360180');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).toBe('not_found');
  });

  it('maps 422 to invalid', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8000';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 422,
      ok: false,
    }));
    const result = await resolveApiProduct('abc');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).toBe('invalid');
  });

  it('maps network failure', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8000';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await searchApiProducts('porco');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).toBe('network_error');
  });
});
