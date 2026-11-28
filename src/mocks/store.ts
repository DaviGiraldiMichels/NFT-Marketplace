import type {
  CartItem,
  CartResponse,
  MockScenario,
  NftItem,
  Order,
  QuoteSummary,
  Wallet,
} from '@/api/contracts';
import { addEth, mulEthInt, percentOfEth, subEth } from '@/lib/eth';
import { SEED_COUPONS, SEED_NFTS, SEED_USERS, SEED_WALLETS, type StoredCoupon, type StoredUser } from '@/mocks/seed';

const STORAGE_KEY = 'kurio_mock_db_v1';

export interface MockDbState {
  scenario: MockScenario;
  users: StoredUser[];
  wallets: Wallet[];
  nfts: NftItem[];
  coupons: StoredCoupon[];
  favoritesByUser: Record<string, string[]>;
  cartsByOwner: Record<string, { items: CartItem[]; couponCode: string | null; version: number }>;
  orders: Order[];
  sessions: Record<string, { userId: string; expiresAt: string }>;
  activeToken: string | null;
  requestCounter: number;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createInitialDb(scenario: MockScenario = 'default'): MockDbState {
  const defaultToken = 'mock-token-user-1';
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
  return {
    scenario,
    users: clone(SEED_USERS),
    wallets: clone(SEED_WALLETS),
    nfts: clone(SEED_NFTS),
    coupons: clone(SEED_COUPONS),
    favoritesByUser: {
      'user-1': ['emerald-ape-042', 'neon-vessel-552'],
      'user-2': ['golden-beat-207'],
    },
    cartsByOwner: {
      guest: { items: [], couponCode: null, version: 1 },
      'user-1': { items: [], couponCode: null, version: 1 },
      'user-2': { items: [], couponCode: null, version: 1 },
    },
    orders: [],
    sessions: {
      [defaultToken]: { userId: 'user-1', expiresAt },
    },
    activeToken: null,
    requestCounter: 0,
  };
}

let memoryDb: MockDbState | null = null;

export function getDb(): MockDbState {
  if (memoryDb) return memoryDb;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memoryDb = JSON.parse(raw) as MockDbState;
      return memoryDb;
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  memoryDb = createInitialDb('default');
  saveDb(memoryDb);
  return memoryDb;
}

export function saveDb(db: MockDbState): void {
  memoryDb = db;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDb(scenario: MockScenario = 'default'): MockDbState {
  const fresh = createInitialDb(scenario);
  saveDb(fresh);
  return fresh;
}

export function setScenario(scenario: MockScenario): MockDbState {
  const db = getDb();
  db.scenario = scenario;
  saveDb(db);
  return db;
}

export function computeCartResponse(ownerKey: string): CartResponse {
  const db = getDb();
  const cart = db.cartsByOwner[ownerKey] ?? { items: [], couponCode: null, version: 1 };

  const changeWarnings: string[] = [];
  let hasPriceOrStockChanges = false;

  const reconciledItems: CartItem[] = [];
  for (const item of cart.items) {
    const nft = db.nfts.find((n) => n.id === item.nftId);
    const edition = nft?.editions.find((e) => e.id === item.editionId);
    if (!nft || !edition) {
      hasPriceOrStockChanges = true;
      changeWarnings.push(`${item.title} não está mais disponível.`);
      continue;
    }

    if (item.unitPriceEth !== edition.priceEth) {
      hasPriceOrStockChanges = true;
      changeWarnings.push(
        `Preço de ${nft.title} (${edition.name}) atualizado de ${item.unitPriceEth} ETH para ${edition.priceEth} ETH.`,
      );
    }

    let adjustedQty = item.quantity;
    if (edition.stock <= 0) {
      hasPriceOrStockChanges = true;
      changeWarnings.push(`${nft.title} (${edition.name}) esgotou.`);
      adjustedQty = 0;
    } else if (item.quantity > edition.stock) {
      hasPriceOrStockChanges = true;
      changeWarnings.push(
        `Quantidade de ${nft.title} (${edition.name}) ajustada para ${edition.stock} (estoque disponível).`,
      );
      adjustedQty = edition.stock;
    }

    if (adjustedQty > 0) {
      reconciledItems.push({
        ...item,
        unitPriceEth: edition.priceEth,
        availableStock: edition.stock,
        maxPerOrder: edition.maxPerOrder,
        nftVersion: nft.version,
        quantity: adjustedQty,
      });
    }
  }

  let subtotalEth = '0.00';
  for (const item of reconciledItems) {
    const line = mulEthInt(item.unitPriceEth, item.quantity);
    subtotalEth = addEth(subtotalEth, line);
  }

  let discountEth = '0.00';
  let couponLabel: string | null = null;
  let activeCouponCode = cart.couponCode;
  if (activeCouponCode) {
    const found = db.coupons.find((c) => c.code.toUpperCase() === activeCouponCode?.toUpperCase() && !c.expired);
    if (found) {
      discountEth = percentOfEth(subtotalEth, found.discountBps);
      couponLabel = found.label;
      activeCouponCode = found.code;
    } else {
      activeCouponCode = null;
    }
  }

  const networkFeeEth = reconciledItems.length > 0 ? '0.016' : '0.00';
  const afterDiscount = subEth(subtotalEth, discountEth);
  const totalEth = addEth(afterDiscount, networkFeeEth);

  const quoteFingerprint = JSON.stringify({
    items: reconciledItems.map((i) => ({ id: i.id, qty: i.quantity, p: i.unitPriceEth, v: i.nftVersion })),
    coupon: activeCouponCode,
    totalEth,
  });

  const quote: QuoteSummary = {
    subtotalEth,
    discountEth,
    networkFeeEth,
    totalEth,
    couponCode: activeCouponCode,
    couponLabel,
    quoteHash: btoa(quoteFingerprint).slice(0, 24),
    validUntil: new Date(Date.now() + 1000 * 60 * 10).toISOString(),
    hasPriceOrStockChanges,
    changeWarnings,
  };

  return {
    items: reconciledItems,
    quote,
    version: cart.version,
  };
}
