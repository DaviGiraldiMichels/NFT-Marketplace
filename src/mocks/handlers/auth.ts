import { http, HttpResponse } from 'msw';
import { hashPasswordSync } from '@/mocks/seed';
import { getDb, saveDb } from '@/mocks/store';
import { apiError, applyNetworkScenario, getAuthContext, sanitizeUser } from '@/mocks/utils';

export const authHandlers = [
  http.post('/api/auth/login', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';

    if (!email || !password) {
      return apiError(400, 'VALIDATION_ERROR', 'Informe e-mail e senha.', {
        email: !email ? 'E-mail é obrigatório' : '',
        password: !password ? 'Senha é obrigatória' : '',
      });
    }

    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.passwordHash !== hashPasswordSync(password)) {
      return apiError(401, 'UNAUTHORIZED', 'E-mail ou senha inválidos.');
    }

    const token = `mock-token-${user.id}-${Date.now()}`;
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    db.sessions[token] = { userId: user.id, expiresAt };
    db.activeToken = token;

    // Merge guest cart items into user cart on login
    const guestCart = db.cartsByOwner.guest;
    const userCart = db.cartsByOwner[user.id] ?? { items: [], couponCode: null, version: 1 };
    if (guestCart && guestCart.items.length > 0) {
      for (const gItem of guestCart.items) {
        const existing = userCart.items.find(
          (uItem) => uItem.nftId === gItem.nftId && uItem.editionId === gItem.editionId,
        );
        if (existing) {
          existing.quantity = Math.min(existing.maxPerOrder, existing.availableStock, existing.quantity + gItem.quantity);
        } else {
          userCart.items.push({ ...gItem });
        }
      }
      if (!userCart.couponCode && guestCart.couponCode) {
        userCart.couponCode = guestCart.couponCode;
      }
      userCart.version += 1;
      db.cartsByOwner[user.id] = userCart;
      db.cartsByOwner.guest = { items: [], couponCode: null, version: guestCart.version + 1 };
    }

    if (db.scenario === 'session_expired') {
      db.scenario = 'default';
    }
    saveDb(db);

    return HttpResponse.json({
      token,
      user: sanitizeUser(user),
      expiresAt,
    });
  }),

  http.post('/api/auth/register', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const body = (await request.json()) as {
      name?: string;
      email?: string;
      username?: string;
      password?: string;
    };

    const name = body.name?.trim() ?? '';
    const email = body.email?.trim().toLowerCase() ?? '';
    const username = body.username?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';

    const fieldErrors: Record<string, string> = {};
    if (name.length < 2) fieldErrors.name = 'Nome deve ter pelo menos 2 caracteres.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'E-mail inválido.';
    if (username.length < 3) fieldErrors.username = 'Nome de usuário deve ter pelo menos 3 caracteres.';
    if (password.length < 6) fieldErrors.password = 'Senha deve ter pelo menos 6 caracteres.';

    if (Object.keys(fieldErrors).length > 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Verifique os campos do cadastro.', fieldErrors);
    }

    const db = getDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return apiError(409, 'CONFLICT', 'Este e-mail já está cadastrado.', {
        email: 'E-mail já cadastrado.',
      });
    }
    if (db.users.some((u) => u.username.toLowerCase() === username)) {
      return apiError(409, 'CONFLICT', 'Este nome de usuário já está em uso.', {
        username: 'Nome de usuário indisponível.',
      });
    }

    const newUserId = `user-${Date.now()}`;
    const newUser = {
      id: newUserId,
      name,
      email,
      username,
      ensName: username,
      ensTld: '.eth' as const,
      walletAlias: 'Carteira Principal',
      bio: '',
      avatarUrl: '/assets/nfts/golden-beat.webp',
      createdAt: new Date().toISOString(),
      passwordHash: hashPasswordSync(password),
    };

    db.users.push(newUser);
    db.favoritesByUser[newUserId] = [];

    const guestCart = db.cartsByOwner.guest;
    db.cartsByOwner[newUserId] = {
      items: guestCart ? [...guestCart.items] : [],
      couponCode: guestCart?.couponCode ?? null,
      version: 1,
    };
    if (guestCart) {
      db.cartsByOwner.guest = { items: [], couponCode: null, version: guestCart.version + 1 };
    }

    const token = `mock-token-${newUserId}-${Date.now()}`;
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    db.sessions[token] = { userId: newUserId, expiresAt };
    db.activeToken = token;
    saveDb(db);

    return HttpResponse.json(
      {
        token,
        user: sanitizeUser(newUser),
        expiresAt,
      },
      { status: 201 },
    );
  }),

  http.get('/api/auth/session', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, token, expired } = getAuthContext(request);
    if (!user) {
      return apiError(
        401,
        expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        expired ? 'Sua sessão expirou. Faça login novamente.' : 'Usuário não autenticado.',
      );
    }

    const db = getDb();
    const session = token ? db.sessions[token] : null;
    return HttpResponse.json({
      user: sanitizeUser(user),
      expiresAt: session?.expiresAt ?? new Date(Date.now() + 3600_000).toISOString(),
    });
  }),

  http.post('/api/auth/logout', async ({ request }) => {
    const { token } = getAuthContext(request);
    const db = getDb();
    if (token) {
      delete db.sessions[token];
    }
    db.activeToken = null;
    saveDb(db);
    return HttpResponse.json({ ok: true });
  }),
];
