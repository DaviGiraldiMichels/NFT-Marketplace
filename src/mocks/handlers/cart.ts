import { http, HttpResponse } from 'msw';
import { computeCartResponse, getDb, saveDb } from '@/mocks/store';
import { apiError, applyNetworkScenario, getAuthContext } from '@/mocks/utils';

function getOwnerKey(request: Request): string {
  const { user } = getAuthContext(request);
  return user ? user.id : 'guest';
}

export const cartHandlers = [
  http.get('/api/cart', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const ownerKey = getOwnerKey(request);
    return HttpResponse.json(computeCartResponse(ownerKey));
  }),

  http.post('/api/cart/items', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const body = (await request.json()) as { nftId?: string; editionId?: string; quantity?: number };
    const nftId = body.nftId ?? '';
    const editionId = body.editionId ?? '';
    const quantity = Number(body.quantity ?? 1);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return apiError(400, 'VALIDATION_ERROR', 'Quantidade deve ser um inteiro positivo.');
    }

    const db = getDb();
    const nft = db.nfts.find((n) => n.id === nftId);
    if (!nft) {
      return apiError(404, 'NOT_FOUND', 'NFT não encontrado.');
    }

    const edition = nft.editions.find((e) => e.id === editionId) ?? nft.editions[0];
    if (!edition || edition.stock <= 0) {
      return apiError(409, 'AVAILABILITY_CONFLICT', 'Esta edição está esgotada no momento.');
    }

    const ownerKey = getOwnerKey(request);
    const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };
    const existing = cart.items.find((i) => i.nftId === nft.id && i.editionId === edition.id);

    const newQty = (existing?.quantity ?? 0) + quantity;
    if (newQty > edition.stock || newQty > edition.maxPerOrder) {
      return apiError(
        409,
        'AVAILABILITY_CONFLICT',
        `Quantidade máxima disponível para ${nft.title} (${edition.name}) é ${Math.min(edition.stock, edition.maxPerOrder)}.`,
      );
    }

    if (existing) {
      existing.quantity = newQty;
      existing.unitPriceEth = edition.priceEth;
      existing.availableStock = edition.stock;
      existing.nftVersion = nft.version;
    } else {
      cart.items.push({
        id: `${nft.id}::${edition.id}`,
        nftId: nft.id,
        tokenId: nft.tokenId,
        editionId: edition.id,
        editionLabel: edition.name,
        title: nft.title,
        creator: nft.creator,
        imageUrl: nft.imageUrl,
        network: nft.network,
        unitPriceEth: edition.priceEth,
        quantity,
        availableStock: edition.stock,
        maxPerOrder: edition.maxPerOrder,
        nftVersion: nft.version,
      });
    }

    cart.version += 1;
    db.cartsByOwner[ownerKey] = cart;
    saveDb(db);

    return HttpResponse.json(computeCartResponse(ownerKey));
  }),

  http.patch('/api/cart/items/:itemId', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const itemId = decodeURIComponent(String(params.itemId));
    const body = (await request.json()) as { quantity?: number };
    const quantity = Number(body.quantity ?? 0);

    if (!Number.isInteger(quantity) || quantity < 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Quantidade inválida.');
    }

    const db = getDb();
    const ownerKey = getOwnerKey(request);
    const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };
    const idx = cart.items.findIndex((i) => i.id === itemId);
    if (idx === -1) {
      return apiError(404, 'NOT_FOUND', 'Item não encontrado no carrinho.');
    }

    if (quantity === 0) {
      cart.items.splice(idx, 1);
    } else {
      const target = cart.items[idx];
      const nft = db.nfts.find((n) => n.id === target.nftId);
      const edition = nft?.editions.find((e) => e.id === target.editionId);
      if (!nft || !edition || edition.stock <= 0) {
        return apiError(409, 'AVAILABILITY_CONFLICT', 'Edição indisponível no momento.');
      }
      if (quantity > edition.stock || quantity > edition.maxPerOrder) {
        return apiError(
          409,
          'AVAILABILITY_CONFLICT',
          `Limite máximo disponível: ${Math.min(edition.stock, edition.maxPerOrder)}.`,
        );
      }
      target.quantity = quantity;
      target.unitPriceEth = edition.priceEth;
      target.availableStock = edition.stock;
      target.nftVersion = nft.version;
    }

    cart.version += 1;
    db.cartsByOwner[ownerKey] = cart;
    saveDb(db);

    return HttpResponse.json(computeCartResponse(ownerKey));
  }),

  http.delete('/api/cart/items/:itemId', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const itemId = decodeURIComponent(String(params.itemId));
    const db = getDb();
    const ownerKey = getOwnerKey(request);
    const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };
    cart.items = cart.items.filter((i) => i.id !== itemId);
    cart.version += 1;
    db.cartsByOwner[ownerKey] = cart;
    saveDb(db);

    return HttpResponse.json(computeCartResponse(ownerKey));
  }),

  http.post('/api/cart/coupon', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const body = (await request.json()) as { code?: string };
    const code = (body.code ?? '').trim().toUpperCase();
    if (!code) {
      return apiError(400, 'VALIDATION_ERROR', 'Informe um código promocional.');
    }

    const db = getDb();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
    if (!coupon) {
      return apiError(422, 'COUPON_INVALID', 'Cupom inválido. Tente KURIO10 ou VIP20.');
    }
    if (coupon.expired) {
      return apiError(422, 'COUPON_EXPIRED', 'Este cupom está expirado.');
    }

    const ownerKey = getOwnerKey(request);
    const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };
    cart.couponCode = coupon.code;
    cart.version += 1;
    db.cartsByOwner[ownerKey] = cart;
    saveDb(db);

    return HttpResponse.json(computeCartResponse(ownerKey));
  }),

  http.delete('/api/cart/coupon', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const db = getDb();
    const ownerKey = getOwnerKey(request);
    const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };
    cart.couponCode = null;
    cart.version += 1;
    db.cartsByOwner[ownerKey] = cart;
    saveDb(db);

    return HttpResponse.json(computeCartResponse(ownerKey));
  }),
];
