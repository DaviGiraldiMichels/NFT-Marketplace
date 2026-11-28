import axios, { AxiosError } from 'axios';
import type { ApiErrorCode, ApiErrorResponse } from '@/api/contracts';

const TOKEN_STORAGE_KEY = 'kurio_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiClientError extends Error {
  status: number;
  code: ApiErrorCode;
  fieldErrors?: Record<string, string>;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldErrors?: Record<string, string>,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.details = details;
  }
}

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  async (response) => {
    // If the MSW Service Worker went idle in production (e.g. Vercel) and SPA fallback returned HTML,
    // wait briefly for the SW to wake and retry the request once.
    const contentType = String(response.headers?.['content-type'] ?? '');
    if (
      typeof response.data === 'string' &&
      contentType.includes('text/html') &&
      response.config &&
      !(response.config as { _swRetried?: boolean })._swRetried
    ) {
      (response.config as { _swRetried?: boolean })._swRetried = true;
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
      await new Promise((r) => setTimeout(r, 150));
      return apiClient.request(response.config);
    }
    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const status = error.response?.status ?? 0;
    const payload = error.response?.data?.error;

    if (status === 401 && (payload?.code === 'SESSION_EXPIRED' || getStoredToken() !== null)) {
      setStoredToken(null);
      for (const listener of sessionExpiredListeners) {
        listener();
      }
    }

    if (payload) {
      return Promise.reject(
        new ApiClientError(status, payload.code, payload.message, payload.fieldErrors, payload.details),
      );
    }

    const fallbackMessage =
      error.code === 'ECONNABORTED'
        ? 'Tempo limite da requisição excedido. Verifique sua conexão e tente novamente.'
        : 'Não foi possível conectar ao servidor. Tente novamente.';

    return Promise.reject(new ApiClientError(status || 503, 'TRANSIENT_ERROR', fallbackMessage));
  },
);
