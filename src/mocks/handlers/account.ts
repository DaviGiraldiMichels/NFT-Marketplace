import { http, HttpResponse } from 'msw';
import type { BlockchainNetwork, Wallet } from '@/api/contracts';
import { hashPasswordSync } from '@/mocks/seed';
import { getDb, saveDb } from '@/mocks/store';
import { apiError, applyNetworkScenario, getAuthContext, sanitizeUser } from '@/mocks/utils';

export const accountHandlers = [
  http.get('/api/favorites', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Faça login para acessar seus favoritos.');
    }

    const db = getDb();
    const ids = db.favoritesByUser[user.id] ?? [];
    const items = db.nfts.filter((n) => ids.includes(n.id));
    return HttpResponse.json({ ids, items });
  }),

  http.post('/api/favorites/:nftId', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Autenticação necessária.');
    }

    const db = getDb();
    if (db.scenario === 'favorite_fail') {
      return apiError(500, 'TRANSIENT_ERROR', 'Falha ao favoritar NFT. Alteração revertida.');
    }

    const nftId = String(params.nftId);
    if (!db.nfts.some((n) => n.id === nftId)) {
      return apiError(404, 'NOT_FOUND', 'NFT não encontrado.');
    }

    const current = db.favoritesByUser[user.id] ?? [];
    if (!current.includes(nftId)) {
      current.push(nftId);
    }
    db.favoritesByUser[user.id] = current;
    saveDb(db);

    return HttpResponse.json({ ids: current });
  }),

  http.delete('/api/favorites/:nftId', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Autenticação necessária.');
    }

    const db = getDb();
    if (db.scenario === 'favorite_fail') {
      return apiError(500, 'TRANSIENT_ERROR', 'Falha ao remover favorito. Alteração revertida.');
    }

    const nftId = String(params.nftId);
    const current = (db.favoritesByUser[user.id] ?? []).filter((id) => id !== nftId);
    db.favoritesByUser[user.id] = current;
    saveDb(db);

    return HttpResponse.json({ ids: current });
  }),

  http.get('/api/profile', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    return HttpResponse.json({ user: sanitizeUser(user) });
  }),

  http.patch('/api/profile', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const body = (await request.json()) as {
      name?: string;
      username?: string;
      email?: string;
      ensName?: string;
      ensTld?: '.eth' | '.sol' | '.matic';
      walletAlias?: string;
      bio?: string;
      avatarUrl?: string;
    };

    const name = body.name?.trim() ?? user.name;
    const username = body.username?.trim().toLowerCase() ?? user.username;
    const email = body.email?.trim().toLowerCase() ?? user.email;

    const fieldErrors: Record<string, string> = {};
    if (name.length < 2) fieldErrors.name = 'Nome deve ter pelo menos 2 caracteres.';
    if (username.length < 3) fieldErrors.username = 'Usuário deve ter pelo menos 3 caracteres.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'E-mail inválido.';
    if (Object.keys(fieldErrors).length > 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Corrija os campos destacados.', fieldErrors);
    }

    const db = getDb();
    if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email)) {
      return apiError(409, 'CONFLICT', 'Este e-mail já está em uso por outro colecionador.', {
        email: 'E-mail já cadastrado.',
      });
    }
    if (db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === username)) {
      return apiError(409, 'CONFLICT', 'Este nome de usuário já está em uso.', {
        username: 'Nome de usuário indisponível.',
      });
    }

    user.name = name;
    user.username = username;
    user.email = email;
    if (body.ensName !== undefined) user.ensName = body.ensName.trim();
    if (body.ensTld !== undefined) user.ensTld = body.ensTld;
    if (body.walletAlias !== undefined) user.walletAlias = body.walletAlias.trim();
    if (body.bio !== undefined) user.bio = body.bio.trim();
    if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl;
    saveDb(db);

    return HttpResponse.json({ user: sanitizeUser(user) });
  }),

  http.post('/api/profile/password', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    };

    const currentPassword = body.currentPassword ?? '';
    const newPassword = body.newPassword ?? '';
    const confirmPassword = body.confirmPassword ?? '';

    const fieldErrors: Record<string, string> = {};
    if (!currentPassword) fieldErrors.currentPassword = 'Informe a senha atual.';
    if (newPassword.length < 6) fieldErrors.newPassword = 'Nova senha deve ter pelo menos 6 caracteres.';
    if (newPassword !== confirmPassword) fieldErrors.confirmPassword = 'As senhas não conferem.';
    if (Object.keys(fieldErrors).length > 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Verifique os campos de senha.', fieldErrors);
    }

    if (user.passwordHash !== hashPasswordSync(currentPassword)) {
      return apiError(400, 'VALIDATION_ERROR', 'Senha atual incorreta.', {
        currentPassword: 'Senha atual incorreta.',
      });
    }

    const db = getDb();
    user.passwordHash = hashPasswordSync(newPassword);
    saveDb(db);

    return HttpResponse.json({ ok: true });
  }),

  http.get('/api/wallets', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const db = getDb();
    const wallets = db.wallets.filter((w) => w.userId === user.id);
    return HttpResponse.json({ wallets });
  }),

  http.put('/api/wallets/:slot', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const slot = params.slot === 'secondary' ? 'secondary' : 'primary';
    const body = (await request.json()) as Partial<Wallet>;

    const address = body.address?.trim() ?? '';
    const label = body.label?.trim() ?? '';
    const displayName = body.displayName?.trim() ?? '';
    const profileName = body.profileName?.trim() ?? '';
    const email = body.email?.trim() ?? '';
    const ensName = body.ensName?.trim() ?? '';
    const network = (body.network ?? 'ethereum') as BlockchainNetwork;
    const provider = body.provider ?? 'metamask';

    const fieldErrors: Record<string, string> = {};
    if (displayName.length < 2) fieldErrors.displayName = 'Nome de exibição obrigatório.';
    if (label.length < 2) fieldErrors.label = 'Apelido da carteira obrigatório.';
    if (profileName.length < 2) fieldErrors.profileName = 'Nome do perfil obrigatório.';
    if (!/^0x[a-fA-F0-9]{40}$/.test(address) && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
      fieldErrors.address = 'Endereço inválido (use formato 0x... ou Solana base58).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'E-mail inválido.';
    if (ensName.length < 2) fieldErrors.ensName = 'Nome ENS obrigatório.';

    if (Object.keys(fieldErrors).length > 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Verifique os dados da carteira.', fieldErrors);
    }

    const db = getDb();
    let existing = db.wallets.find((w) => w.userId === user.id && w.slot === slot);
    if (!existing) {
      existing = {
        id: `wallet-${user.id}-${slot}-${Date.now()}`,
        userId: user.id,
        slot,
        displayName,
        label,
        profileName,
        address,
        secondaryAddressOrEns: body.secondaryAddressOrEns?.trim(),
        network,
        provider,
        referralCode: body.referralCode?.trim(),
        email,
        ensName,
        ensTld: body.ensTld ?? '.eth',
        isPrimary: slot === 'primary',
        updatedAt: new Date().toISOString(),
      };
      db.wallets.push(existing);
    } else {
      existing.displayName = displayName;
      existing.label = label;
      existing.profileName = profileName;
      existing.address = address;
      existing.secondaryAddressOrEns = body.secondaryAddressOrEns?.trim();
      existing.network = network;
      existing.provider = provider;
      existing.referralCode = body.referralCode?.trim();
      existing.email = email;
      existing.ensName = ensName;
      existing.ensTld = body.ensTld ?? '.eth';
      existing.updatedAt = new Date().toISOString();
    }

    saveDb(db);
    return HttpResponse.json({ wallet: existing });
  }),
];
