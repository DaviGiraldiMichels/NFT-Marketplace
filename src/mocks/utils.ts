import { delay, HttpResponse } from 'msw';
import type { ApiErrorCode, ApiErrorResponse, User } from '@/api/contracts';
import { getDb, saveDb } from '@/mocks/store';
import type { StoredUser } from '@/mocks/seed';

export function sanitizeUser(user: StoredUser): User {
  const { passwordHash: _ignored, ...safe } = user;
  void _ignored;
  return safe;
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  fieldErrors?: Record<string, string>,
  details?: Record<string, unknown>,
) {
  const body: ApiErrorResponse = {
    error: { code, message, fieldErrors, details },
  };
  return HttpResponse.json(body, { status });
}

export function getAuthContext(request: Request): {
  user: StoredUser | null;
  token: string | null;
  expired: boolean;
} {
  const db = getDb();
  const authHeader = request.headers.get('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : db.activeToken;
  if (!token) {
    return { user: null, token: null, expired: false };
  }
  if (db.scenario === 'session_expired') {
    return { user: null, token, expired: true };
  }
  const session = db.sessions[token];
  if (!session) {
    return { user: null, token, expired: true };
  }
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    delete db.sessions[token];
    saveDb(db);
    return { user: null, token, expired: true };
  }
  const user = db.users.find((u) => u.id === session.userId) ?? null;
  return { user, token, expired: !user };
}

export async function applyNetworkScenario(request: Request, options?: { skipError?: boolean }) {
  const db = getDb();
  db.requestCounter += 1;
  const reqNum = db.requestCounter;
  saveDb(db);

  if (db.scenario === 'slow_network') {
    await delay(1400);
  } else if (db.scenario === 'out_of_order') {
    // First matching request takes longer than subsequent ones to test stale response cancellation/discard
    const ms = reqNum % 2 === 1 ? 1200 : 120;
    await delay(ms);
  } else {
    await delay(120);
  }

  if (!options?.skipError && db.scenario === 'network_error') {
    const url = new URL(request.url);
    if (!url.pathname.includes('/mocks/')) {
      return apiError(503, 'TRANSIENT_ERROR', 'Serviço temporariamente indisponível. Tente novamente.');
    }
  }
  return null;
}
