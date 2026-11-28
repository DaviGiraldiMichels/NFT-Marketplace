import type { MockScenario, NftUpdatedEvent, OrderUpdatedEvent } from '@/api/contracts';
import { emitNftUpdated, emitOrderUpdated } from '@/mocks/socket';
import { getDb, resetDb, saveDb, setScenario } from '@/mocks/store';

export interface MockControlApi {
  getScenario: () => MockScenario;
  setScenario: (scenario: MockScenario) => void;
  reset: (scenario?: MockScenario) => void;
  updateNft: (params: { nftId: string; priceEth?: string; stock?: number; version?: number; reason?: string }) => void;
  emitRawNftEvent: (event: NftUpdatedEvent) => void;
  emitRawOrderEvent: (event: OrderUpdatedEvent) => void;
  expireSession: () => void;
}

declare global {
  interface Window {
    __MOCK_CONTROL__?: MockControlApi;
  }
}

export function registerMockControl(): void {
  window.__MOCK_CONTROL__ = {
    getScenario: () => getDb().scenario,
    setScenario: (scenario) => {
      setScenario(scenario);
    },
    reset: (scenario = 'default') => {
      resetDb(scenario);
    },
    updateNft: ({ nftId, priceEth, stock, version, reason }) => {
      const db = getDb();
      const nft = db.nfts.find((n) => n.id === nftId);
      if (!nft) return;
      if (priceEth !== undefined) {
        nft.originalPriceEth = nft.priceEth;
        nft.priceEth = priceEth;
        for (const ed of nft.editions) {
          if (ed.name === '1/50' || nft.editions.length === 1) {
            ed.priceEth = priceEth;
          }
        }
      }
      if (stock !== undefined) {
        nft.stock = stock;
        for (const ed of nft.editions) {
          ed.stock = stock;
        }
      }
      nft.version = version ?? nft.version + 1;
      saveDb(db);

      emitNftUpdated({
        eventId: `evt-nft-${nft.id}-${nft.version}-${Date.now()}`,
        resourceId: nft.id,
        version: nft.version,
        timestamp: new Date().toISOString(),
        payload: {
          nftId: nft.id,
          priceEth: nft.priceEth,
          originalPriceEth: nft.originalPriceEth,
          stock: nft.stock,
          editions: nft.editions.map((e) => ({ id: e.id, priceEth: e.priceEth, stock: e.stock })),
          reason: reason ?? 'Alteração de mercado em tempo real',
        },
      });
    },
    emitRawNftEvent: (event) => {
      emitNftUpdated(event);
    },
    emitRawOrderEvent: (event) => {
      emitOrderUpdated(event);
    },
    expireSession: () => {
      const db = getDb();
      db.scenario = 'session_expired';
      saveDb(db);
    },
  };
}
