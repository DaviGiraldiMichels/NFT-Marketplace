import { http, HttpResponse } from 'msw';
import type { MockScenario } from '@/api/contracts';
import { getDb, resetDb, saveDb, setScenario } from '@/mocks/store';
import { emitNftUpdated } from '@/mocks/socket';

export const controlHandlers = [
  http.get('/api/mocks/state', () => {
    const db = getDb();
    return HttpResponse.json({ scenario: db.scenario });
  }),

  http.post('/api/mocks/scenario', async ({ request }) => {
    const body = (await request.json()) as { scenario?: MockScenario };
    const scenario = body.scenario ?? 'default';
    const db = setScenario(scenario);
    return HttpResponse.json({ scenario: db.scenario });
  }),

  http.post('/api/mocks/reset', async ({ request }) => {
    let scenario: MockScenario = 'default';
    try {
      const body = (await request.json()) as { scenario?: MockScenario };
      if (body?.scenario) scenario = body.scenario;
    } catch {
      // Empty body defaults to 'default'
    }
    const db = resetDb(scenario);
    return HttpResponse.json({ ok: true, scenario: db.scenario });
  }),

  http.post('/api/mocks/simulate-nft-update', async ({ request }) => {
    const body = (await request.json()) as {
      nftId?: string;
      priceEth?: string;
      stock?: number;
      reason?: string;
    };
    const db = getDb();
    const nft = db.nfts.find((n) => n.id === (body.nftId ?? 'emerald-ape-042'));
    if (!nft) {
      return HttpResponse.json({ error: 'NFT not found' }, { status: 404 });
    }

    const newPrice = body.priceEth ?? '1.49';
    nft.originalPriceEth = nft.priceEth;
    nft.priceEth = newPrice;
    nft.version += 1;

    if (typeof body.stock === 'number') {
      nft.stock = body.stock;
      for (const ed of nft.editions) {
        ed.stock = body.stock;
      }
    }
    for (const ed of nft.editions) {
      if (ed.name === '1/50' || nft.editions.length === 1) {
        ed.priceEth = newPrice;
      }
    }
    saveDb(db);

    const event = {
      eventId: `evt-nft-${nft.id}-${nft.version}`,
      resourceId: nft.id,
      version: nft.version,
      timestamp: new Date().toISOString(),
      payload: {
        nftId: nft.id,
        priceEth: nft.priceEth,
        originalPriceEth: nft.originalPriceEth,
        stock: nft.stock,
        editions: nft.editions.map((e) => ({ id: e.id, priceEth: e.priceEth, stock: e.stock })),
        reason: body.reason ?? 'Atualização de mercado em tempo real',
      },
    };
    emitNftUpdated(event);
    return HttpResponse.json({ ok: true, event });
  }),
];
