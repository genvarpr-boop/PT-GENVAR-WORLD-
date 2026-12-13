/**
 * Official Nomerin Reseller REST API Client (https://api.nomerin.id/docs)
 * Server-side ONLY. Never import or expose API keys to browser code.
 */
import { db } from '../db/index.ts';
import { connectApiLogs } from '../db/schema.ts';

export interface NomerinBalanceData {
  balance: number;
  currency: string;
}

export interface NomerinServiceData {
  id: number;
  code: string;
  name: string;
  countries: number;
}

export interface NomerinCountryData {
  id: number;
  code: string;
  name: string;
  min_price: number;
  max_price: number;
  offers: number;
  low_stock: boolean;
}

export interface NomerinOfferItem {
  price: number;
  success_rate: number;
  label: string;
  low_stock: boolean;
}

export interface NomerinOffersData {
  service: {
    id: number;
    code: string;
    name: string;
  };
  country: {
    id: number;
    code: string;
    name: string;
  };
  offers: NomerinOfferItem[];
}

export interface NomerinOrderData {
  id: number;
  external_id: string | null;
  status: 'processing' | 'waiting_otp' | 'success' | 'refunded' | 'failed' | string;
  service: {
    id: number;
    code?: string;
    name: string;
  } | null;
  country: {
    id: number;
    code?: string;
    name: string;
  } | null;
  price: number;
  number: string | null;
  otp_code: string | null;
  otp_codes: string[];
  otp_received_at: string | null;
  created_at: string | null;
  expires_at: string | null;
  cancel_available_at: string | null;
  refunded_at: string | null;
  failure_reason: string | null;
}

export interface NomerinApiResult<T> {
  ok: boolean;
  httpStatus: number;
  configured: boolean;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
}

export function resolveNomerinBaseUrl(providerBaseUrl?: string): string {
  const raw =
    process.env.NOMERIN_API_BASE_URL ||
    process.env.CONNECT_PROVIDER_BASE_URL ||
    providerBaseUrl ||
    'https://api.nomerin.id';
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/v1$/i, '');
}

export function resolveNomerinApiKey(apiKeyEnvVar = 'CONNECT_PROVIDER_API_KEY'): string {
  return (
    process.env.NOMERIN_API_KEY ||
    process.env[apiKeyEnvVar] ||
    process.env.CONNECT_PROVIDER_API_KEY ||
    ''
  ).trim();
}

export function hasNomerinApiKey(apiKeyEnvVar = 'CONNECT_PROVIDER_API_KEY'): boolean {
  return Boolean(resolveNomerinApiKey(apiKeyEnvVar));
}

async function recordNomerinApiLog(entry: {
  method: string;
  endpoint: string;
  httpStatus: number;
  durationMs: number;
  attemptCount: number;
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
}) {
  try {
    await db.insert(connectApiLogs).values({
      providerCode: 'nomerin',
      method: entry.method,
      endpoint: entry.endpoint.slice(0, 180),
      httpStatus: entry.httpStatus,
      durationMs: Math.max(0, Math.round(entry.durationMs)),
      attemptCount: entry.attemptCount,
      ok: entry.ok,
      errorCode: (entry.errorCode || '').slice(0, 64),
      errorMessage: (entry.errorMessage || '').slice(0, 240),
    });
  } catch {
    // Non-fatal: never block Nomerin API response if audit log write fails
  }
}

async function nomerinRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    idempotencyKey?: string;
    providerBaseUrl?: string;
    apiKeyEnvVar?: string;
  } = {}
): Promise<NomerinApiResult<T>> {
  const method = options.method || 'GET';
  const apiKey = resolveNomerinApiKey(options.apiKeyEnvVar);
  if (!apiKey) {
    return {
      ok: false,
      httpStatus: 0,
      configured: false,
      errorCode: 'MISSING_API_KEY',
      errorMessage:
        'API Key Nomerin belum dikonfigurasi pada Secrets server (NOMERIN_API_KEY / CONNECT_PROVIDER_API_KEY).',
    };
  }

  const baseUrl = resolveNomerinBaseUrl(options.providerBaseUrl);
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${cleanPath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  // Only retry safe/idempotent requests (GET or POST with explicit Idempotency-Key)
  const canRetry = method === 'GET' || Boolean(options.idempotencyKey);
  const maxAttempts = canRetry ? 3 : 1;
  const startedAt = Date.now();
  let lastResult: NomerinApiResult<T> | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(15000),
      });

      const rawText = await res.text();
      let parsed: {
        success?: boolean;
        data?: T;
        error?: { code?: string; message?: string } | string;
        message?: string;
      } | null = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }

      if (!res.ok || (parsed && parsed.success === false)) {
        const errObj = parsed?.error;
        const errorCode =
          typeof errObj === 'object' && errObj?.code ? String(errObj.code) : `HTTP_${res.status}`;
        const errorMessage =
          typeof errObj === 'object' && errObj?.message
            ? String(errObj.message)
            : typeof errObj === 'string'
            ? errObj
            : parsed?.message
            ? String(parsed.message)
            : `Nomerin API HTTP ${res.status}`;

        lastResult = {
          ok: false,
          httpStatus: res.status,
          configured: true,
          errorCode,
          errorMessage,
        };

        const retryableHttp = [429, 502, 503, 504].includes(res.status);
        if (retryableHttp && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, attempt * 450));
          continue;
        }

        await recordNomerinApiLog({
          method,
          endpoint: cleanPath.split('?')[0],
          httpStatus: res.status,
          durationMs: Date.now() - startedAt,
          attemptCount: attempt,
          ok: false,
          errorCode,
          errorMessage,
        });
        return lastResult;
      }

      if (!parsed) {
        lastResult = {
          ok: false,
          httpStatus: res.status,
          configured: true,
          errorCode: 'INVALID_JSON',
          errorMessage: 'Respons Nomerin API bukan JSON yang valid.',
        };
        await recordNomerinApiLog({
          method,
          endpoint: cleanPath.split('?')[0],
          httpStatus: res.status,
          durationMs: Date.now() - startedAt,
          attemptCount: attempt,
          ok: false,
          errorCode: 'INVALID_JSON',
          errorMessage: lastResult.errorMessage,
        });
        return lastResult;
      }

      await recordNomerinApiLog({
        method,
        endpoint: cleanPath.split('?')[0],
        httpStatus: res.status,
        durationMs: Date.now() - startedAt,
        attemptCount: attempt,
        ok: true,
      });

      return {
        ok: true,
        httpStatus: res.status,
        configured: true,
        data: (parsed.data !== undefined ? parsed.data : (parsed as unknown)) as T,
      };
    } catch (err: unknown) {
      lastResult = {
        ok: false,
        httpStatus: 0,
        configured: true,
        errorCode: 'NETWORK_ERROR',
        errorMessage:
          err instanceof Error ? err.message : 'Gagal menghubungi server API Nomerin.',
      };
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 450));
        continue;
      }
    }
  }

  await recordNomerinApiLog({
    method,
    endpoint: cleanPath.split('?')[0],
    httpStatus: lastResult?.httpStatus || 0,
    durationMs: Date.now() - startedAt,
    attemptCount: maxAttempts,
    ok: false,
    errorCode: lastResult?.errorCode || 'NETWORK_ERROR',
    errorMessage: lastResult?.errorMessage || 'Gagal menghubungi server API Nomerin.',
  });

  return (
    lastResult || {
      ok: false,
      httpStatus: 0,
      configured: true,
      errorCode: 'UNKNOWN_ERROR',
      errorMessage: 'Gagal menghubungi server API Nomerin.',
    }
  );
}

export async function getNomerinBalance(opts?: {
  providerBaseUrl?: string;
  apiKeyEnvVar?: string;
}): Promise<NomerinApiResult<NomerinBalanceData>> {
  return nomerinRequest<NomerinBalanceData>('/v1/balance', opts);
}

export async function getNomerinServices(opts?: {
  providerBaseUrl?: string;
  apiKeyEnvVar?: string;
}): Promise<NomerinApiResult<NomerinServiceData[]>> {
  return nomerinRequest<NomerinServiceData[]>('/v1/services', opts);
}

export async function getNomerinCountries(
  serviceId: number,
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinCountryData[]>> {
  const qs = new URLSearchParams({ service_id: String(serviceId) });
  return nomerinRequest<NomerinCountryData[]>(`/v1/countries?${qs.toString()}`, opts);
}

export async function getNomerinOffers(
  serviceId: number,
  countryId: number,
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinOffersData>> {
  const qs = new URLSearchParams({
    service_id: String(serviceId),
    country_id: String(countryId),
  });
  return nomerinRequest<NomerinOffersData>(`/v1/offers?${qs.toString()}`, opts);
}

export async function createNomerinOrder(
  params: {
    serviceId: number;
    countryId: number;
    price: number;
    externalId?: string;
    idempotencyKey?: string;
  },
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinOrderData>> {
  const payload: Record<string, unknown> = {
    service_id: params.serviceId,
    country_id: params.countryId,
    price: params.price,
  };
  if (params.externalId) {
    payload.external_id = params.externalId.slice(0, 64);
  }
  return nomerinRequest<NomerinOrderData>('/v1/orders', {
    ...opts,
    method: 'POST',
    body: payload,
    idempotencyKey: params.idempotencyKey,
  });
}

export async function getNomerinOrder(
  orderId: string | number,
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinOrderData>> {
  const res = await nomerinRequest<NomerinOrderData | NomerinOrderData[]>(
    `/v1/orders/${encodeURIComponent(String(orderId))}`,
    opts
  );
  if (res.ok && Array.isArray(res.data)) {
    return { ...res, data: res.data[0] };
  }
  return res as NomerinApiResult<NomerinOrderData>;
}

export async function listNomerinOrders(
  params: { status?: string; externalId?: string; limit?: number } = {},
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinOrderData[]>> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.externalId) qs.set('external_id', params.externalId);
  if (params.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return nomerinRequest<NomerinOrderData[]>(`/v1/orders${suffix}`, opts);
}

export async function cancelNomerinOrder(
  orderId: string | number,
  opts?: { providerBaseUrl?: string; apiKeyEnvVar?: string }
): Promise<NomerinApiResult<NomerinOrderData>> {
  return nomerinRequest<NomerinOrderData>(
    `/v1/orders/${encodeURIComponent(String(orderId))}/cancel`,
    {
      ...opts,
      method: 'POST',
    }
  );
}
