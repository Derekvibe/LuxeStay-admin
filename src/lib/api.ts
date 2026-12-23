/**
 * Minimal API client.
 * - The short-lived access token lives only in memory (never localStorage),
 *   so it can't be stolen by a script reading storage.
 * - The refresh token is an httpOnly cookie set by the API; JS never sees it.
 * - On a 401 we transparently refresh once and retry.
 */
import type { User } from './types';

// Empty: requests go to this console, which forwards /api to the API (next.config.ts).
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');
const CLIENT_APP = 'admin';

let accessToken: string | null = null;
/** Owner's branch filter, sent as X-Branch-Id. Managers and staff are locked to their branch by the server. */
let branchScope: string | null = null;
let refreshing: Promise<SessionResponse | null> | null = null;
let onSessionChange: ((user: User | null) => void) | null = null;

export interface SessionResponse {
  user: User;
  accessToken: string;
}

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function setSessionListener(fn: (user: User | null) => void) {
  onSessionChange = fn;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setBranchScope(branchId: string | null) {
  branchScope = branchId;
}

async function rawRequest(path: string, init: RequestInit = {}, withAuth = true) {
  const headers = new Headers(init.headers);
  headers.set('X-Client-App', CLIENT_APP);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (withAuth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (withAuth && branchScope && path.startsWith('/api/admin')) headers.set('X-Branch-Id', branchScope);
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });
}

async function parseResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      data?.error?.message ?? `Request failed (${res.status})`,
      data?.error?.code,
    );
  }
  return data as T;
}

/** Try to restore / renew the session using the refresh cookie. */
export function refreshSession(): Promise<SessionResponse | null> {
  if (!refreshing) {
    refreshing = rawRequest('/api/auth/refresh', { method: 'POST' }, false)
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null;
          onSessionChange?.(null);
          return null;
        }
        const data = (await res.json()) as SessionResponse;
        accessToken = data.accessToken;
        onSessionChange?.(data.user);
        return data;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await rawRequest(path, init);
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    const session = await refreshSession();
    if (session) res = await rawRequest(path, init);
  }
  return parseResponse<T>(res);
}

export const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

/** Download a file the API generates (e.g. a CSV export) and save it in the browser. */
export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  let res = await rawRequest(path);
  if (res.status === 401) {
    const session = await refreshSession();
    if (session) res = await rawRequest(path);
  }
  if (!res.ok) await parseResponse(res); // throws with the API's message
  const blob = await res.blob();
  const match = /filename="?([^";]+)"?/i.exec(res.headers.get('Content-Disposition') ?? '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = match?.[1] ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function authRequest(path: string, body: unknown): Promise<SessionResponse> {
  const res = await rawRequest(path, { method: 'POST', body: JSON.stringify(body) }, false);
  const data = await parseResponse<SessionResponse>(res);
  accessToken = data.accessToken;
  return data;
}

/** Authenticated call that returns a fresh session (e.g. change password). */
export async function sessionRequest(path: string, body: unknown): Promise<SessionResponse> {
  const data = await api<SessionResponse>(path, { method: 'POST', body: JSON.stringify(body) });
  accessToken = data.accessToken;
  return data;
}

export async function logoutRequest() {
  try {
    await rawRequest('/api/auth/logout', { method: 'POST' }, false);
  } finally {
    accessToken = null;
  }
}

let currency = 'NGN';

/** Set from the selected branch so amounts show in that branch's currency. */
export function setCurrency(code: string) {
  if (/^[A-Z]{3}$/.test(code)) currency = code;
}

export function getCurrency() {
  return currency;
}

export function formatMoney(value: number, code = currency) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}

/** Upload an image (managers and the owner). Returns the server path to store, e.g. /uploads/abc.jpg */
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append('image', file);
  const res = await api<{ path: string }>('/api/admin/uploads', { method: 'POST', body });
  return res.path;
}
