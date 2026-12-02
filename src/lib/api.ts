'use client';

// Central client for the real Medical Vault Go backend. Every real backend
// call goes through apiFetch() so credentials/headers/error handling are
// set once, in one place, instead of repeated (or forgotten) per call site.
//
// Base URL comes from NEXT_PUBLIC_API_BASE_URL (see .env.local) so pointing
// at a real domain later, instead of the local SSH tunnel, is a config
// change, not a code change.

import { reportBackendStatus } from './backend-status';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:18080';

export const SERVICE_UNAVAILABLE_MESSAGE =
  "We can't reach the Data Vault service right now. Please try again in a few minutes.";

// 502/504 come from nginx when the Go server isn't running; 503 from nginx's
// "backend down" reply or the backend's own /api/health. None of these mean
// the request itself was wrong, so the user sees the outage message instead.
const UNAVAILABLE_STATUSES = new Set([502, 503, 504]);

// Status used for an ApiError when the request never got a response at all
// (server unreachable, network down, or a CORS-blocked error reply).
export const NETWORK_ERROR_STATUS = 0;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ApiFetchOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;
  const isFormData = body instanceof FormData; // CSV upload sends FormData, everything else sends JSON

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include', // required so the admin session cookie is sent/stored
      // Only requests with a JSON body declare one. On a GET this header would trigger a needless CORS preflight.
      headers: body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : undefined,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when no response arrived at all: the server is down
    // or unreachable. (Bad credentials etc. come back as normal responses.)
    reportBackendStatus(true);
    throw new ApiError(NETWORK_ERROR_STATUS, SERVICE_UNAVAILABLE_MESSAGE);
  }

  if (UNAVAILABLE_STATUSES.has(res.status)) {
    reportBackendStatus(true);
    throw new ApiError(res.status, SERVICE_UNAVAILABLE_MESSAGE);
  }
  reportBackendStatus(false);

  if (res.status === 204) return undefined as T;

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    data = null; // some error responses (or 204s) have no JSON body
  }

  if (!res.ok) {
    // Backend error shape is {"error": "message"} — fall back to a generic message if that's not what we got
    const message =
      data && typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

// True for the 429 the backend's rate limiter returns.
export function isRateLimited(e: unknown): boolean {
  return e instanceof ApiError && e.status === 429;
}

export const RATE_LIMIT_MESSAGE = 'Too many attempts — please wait a moment and try again.';

// True when the request failed because the backend is down or unreachable,
// not because of anything the user entered.
export function isServiceUnavailable(e: unknown): boolean {
  return e instanceof ApiError && (e.status === NETWORK_ERROR_STATUS || UNAVAILABLE_STATUSES.has(e.status));
}

// Message for a failed sign-in style request: the outage and rate-limit
// messages win over the form's own "please double-check" fallback, so users
// aren't told their password is wrong when the server is simply down.
export function authErrorMessage(e: unknown, fallback: string): string {
  if (isServiceUnavailable(e)) return SERVICE_UNAVAILABLE_MESSAGE;
  if (isRateLimited(e)) return RATE_LIMIT_MESSAGE;
  return fallback;
}

// Asks the backend whether it's up. The result lands in backend-status via
// apiFetch; a 404 (a backend older than /api/health) still counts as "up".
export async function checkBackendHealth(): Promise<void> {
  try {
    await apiFetch('/api/health');
  } catch {
    // already reported by apiFetch
  }
}
