import { delay, http, HttpResponse } from 'msw';
import type { CreateOrderPayload, Order, OrderItemSnapshot } from '@/api/contracts';
import { mulEthInt } from '@/lib/eth';
import { computeCartResponse, getDb, saveDb } from '@/mocks/store';
import { apiError, applyNetworkScenario, getAuthContext } from '@/mocks/utils';
import { emitOrderUpdated } from '@/mocks/socket';

function getOrderPayloadFingerprint(payload: CreateOrderPayload): string {
  return JSON.stringify({
    walletId: payload.walletId,
    network: payload.network,
    collectorEmail: payload.collectorEmail,
    selectedItemIds: payload.selectedItemIds ?? [],
  });
}

export const orderHandlers = [
  http.get('/api/orders', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const db = getDb();
    const orders = db.orders
      .filter((o) => o.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return HttpResponse.json({ orders });
  }),

  http.get('/api/orders/:orderId', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sessão inválida.');
    }

    const db = getDb();
    const order = db.orders.find((o) => o.id === String(params.orderId));
    if (!order) {
      return apiError(404, 'NOT_FOUND', 'Pedido não encontrado.');
    }
    if (order.userId !== user.id) {
      return apiError(403, 'FORBIDDEN', 'Você não tem permissão para visualizar este pedido.');
    }

    return HttpResponse.json({ order });
  }),

  http.post('/api/orders', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const { user, expired } = getAuthContext(request);
    if (!user) {
      return apiError(401, expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED', 'Sua sessão expirou. Faça login novamente.');
    }

    const idempotencyKey = request.headers.get('Idempotency-Key')?.trim();
    if (!idempotencyKey) {
      return apiError(400, 'VALIDATION_ERROR', 'Cabeçalho Idempotency-Key é obrigatório.');
    }

    const payload = (await request.json()) as CreateOrderPayload;
    const db = getDb();

    // Idempotency check
    const existingOrder = db.orders.find(
      (o) => o.userId === user.id && o.idempotencyKey === idempotencyKey,
    );
    const currentFingerprint = getOrderPayloadFingerprint(payload);
    if (existingOrder) {
      const existingFingerprint = JSON.stringify({
        walletId: existingOrder.walletId,
        network: existingOrder.network,
        collectorEmail: existingOrder.collectorEmail,
        selectedItemIds: existingOrder.items.map((i) => `${i.nftId}::${i.editionId}`),
      });
      if (existingFingerprint !== currentFingerprint) {
        return apiError(
          409,
          'CONFLICT',
          'Chave de idempotência já utilizada com dados de pedido diferentes.',
        );
      }
      return HttpResponse.json({ order: existingOrder });
    }

    // Validate wallet & fields
    const wallet = db.wallets.find((w) => w.id === payload.walletId && w.userId === user.id);
    if (!wallet) {
      return apiError(400, 'VALIDATION_ERROR', 'Selecione uma carteira cadastrada válida.', {
        walletId: 'Carteira inválida ou não pertence ao usuário.',
      });
    }

    const cartSnapshot = computeCartResponse(user.id);
    if (cartSnapshot.items.length === 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Seu carrinho está vazio.');
    }

    if (
      (db.scenario === 'price_changed_on_checkout' ||
        cartSnapshot.quote.hasPriceOrStockChanges ||
        cartSnapshot.quote.quoteHash !== payload.expectedQuoteHash) &&
      !payload.acceptedUpdatedQuote
    ) {
      return apiError(
        409,
        'PRICE_CHANGED',
        'O preço ou a disponibilidade de itens no seu carrinho foi atualizado. Revise e confirme novamente.',
        undefined,
        { quote: cartSnapshot.quote },
      );
    }

    const orderItems: OrderItemSnapshot[] = cartSnapshot.items.map((item) => ({
      nftId: item.nftId,
      tokenId: item.tokenId,
      editionId: item.editionId,
      editionLabel: item.editionLabel,
      title: item.title,
      creator: item.creator,
      imageUrl: item.imageUrl,
      network: item.network,
      unitPriceEth: item.unitPriceEth,
      quantity: item.quantity,
      lineTotalEth: mulEthInt(item.unitPriceEth, item.quantity),
    }));

    const outcome =
      payload.simulateOutcome ??
      (db.scenario === 'payment_declined' ? 'decline' : 'pending_then_confirm');

    const now = new Date().toISOString();
    const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const isImmediateConfirm = outcome === 'confirm';
    const isImmediateDecline = outcome === 'decline';

    const order: Order = {
      id: orderId,
      userId: user.id,
      status: isImmediateConfirm ? 'confirmed' : isImmediateDecline ? 'declined' : 'pending',
      declineReason: isImmediateDecline ? 'Transação recusada pela carteira ou saldo insuficiente.' : undefined,
      transactionHash: isImmediateConfirm
        ? `0xA91F${Math.random().toString(16).slice(2, 10).toUpperCase()}E82C`
        : undefined,
      explorerUrl: isImmediateConfirm ? `https://etherscan.io/tx/0x${orderId}` : undefined,
      network: payload.network,
      walletId: wallet.id,
      walletAddress: wallet.address,
      walletLabel: wallet.label,
      walletProvider: payload.walletProvider,
      collectorName: payload.collectorName,
      collectorUsername: payload.collectorUsername,
      collectorEmail: payload.collectorEmail,
      collectorNote: payload.collectorNote,
      items: orderItems,
      subtotalEth: cartSnapshot.quote.subtotalEth,
      discountEth: cartSnapshot.quote.discountEth,
      networkFeeEth: cartSnapshot.quote.networkFeeEth,
      totalEth: cartSnapshot.quote.totalEth,
      couponCode: cartSnapshot.quote.couponCode,
      quoteHash: cartSnapshot.quote.quoteHash,
      idempotencyKey,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.push(order);

    // If immediately confirmed, remove purchased items & decrement stock
    if (order.status === 'confirmed') {
      finalizeConfirmedOrder(db, user.id, order);
    }

    saveDb(db);

    const isTimeoutRecover = db.scenario === 'order_timeout_recover';

    // Async transition for pending orders via Socket.IO (scheduled even if gateway times out)
    if (order.status === 'pending') {
      const targetOutcome = outcome === 'pending_then_decline' ? 'declined' : 'confirmed';
      setTimeout(() => {
        const latestDb = getDb();
        const target = latestDb.orders.find((o) => o.id === order.id);
        if (!target || target.status !== 'pending') return;

        target.status = targetOutcome;
        target.version += 1;
        target.updatedAt = new Date().toISOString();
        if (targetOutcome === 'confirmed') {
          target.transactionHash = `0xA91F${Math.random().toString(16).slice(2, 10).toUpperCase()}E82C`;
          target.explorerUrl = `https://etherscan.io/tx/${target.transactionHash}`;
          finalizeConfirmedOrder(latestDb, user.id, target);
        } else {
          target.declineReason = 'Transação recusada pela rede durante validação.';
        }
        saveDb(latestDb);

        emitOrderUpdated({
          eventId: `evt-ord-${target.id}-${target.version}`,
          resourceId: target.id,
          userId: target.userId,
          version: target.version,
          timestamp: target.updatedAt,
          payload: {
            orderId: target.id,
            status: target.status,
            transactionHash: target.transactionHash,
            explorerUrl: target.explorerUrl,
            declineReason: target.declineReason,
          },
        });
      }, isTimeoutRecover ? 2200 : 900);
    }

    // Timeout simulation: order is saved in DB, but first request times out so client retries with same Idempotency-Key
    if (isTimeoutRecover) {
      db.scenario = 'default';
      saveDb(db);
      await delay(400);
      return apiError(504, 'TRANSIENT_ERROR', 'Tempo limite excedido ao aguardar gateway. Tente reenviar.');
    }

    return HttpResponse.json({ order }, { status: 201 });
  }),
];

function finalizeConfirmedOrder(db: ReturnType<typeof getDb>, userId: string, order: Order) {
  const userCart = db.cartsByOwner[userId];
  if (userCart) {
    for (const purchased of order.items) {
      const idx = userCart.items.findIndex(
        (ci) => ci.nftId === purchased.nftId && ci.editionId === purchased.editionId,
      );
      if (idx !== -1) {
        const remaining = userCart.items[idx].quantity - purchased.quantity;
        if (remaining <= 0) {
          userCart.items.splice(idx, 1);
        } else {
          userCart.items[idx].quantity = remaining;
        }
      }
    }
    if (userCart.items.length === 0) {
      userCart.couponCode = null;
    }
    userCart.version += 1;
  }

  // Decrement NFT edition stock
  for (const purchased of order.items) {
    const nft = db.nfts.find((n) => n.id === purchased.nftId);
    const edition = nft?.editions.find((e) => e.id === purchased.editionId);
    if (nft && edition) {
      edition.stock = Math.max(0, edition.stock - purchased.quantity);
      nft.stock = Array.isArray(nft.editions) ? nft.editions.reduce((sum, e) => sum + e.stock, 0) : 0;
      nft.version += 1;
    }
  }
}
