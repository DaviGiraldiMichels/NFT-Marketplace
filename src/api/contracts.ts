export type BlockchainNetwork = 'ethereum' | 'polygon' | 'solana';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'AVAILABILITY_CONFLICT'
  | 'PRICE_CHANGED'
  | 'COUPON_INVALID'
  | 'COUPON_EXPIRED'
  | 'PAYMENT_DECLINED'
  | 'TRANSIENT_ERROR';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string>;
    details?: Record<string, unknown>;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  username: string;
  ensName: string;
  ensTld: '.eth' | '.sol' | '.matic';
  walletAlias: string;
  bio: string;
  avatarUrl: string;
  createdAt: string;
}

export interface SessionResponse {
  user: User;
  expiresAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  expiresAt: string;
}

export interface Wallet {
  id: string;
  userId: string;
  slot: 'primary' | 'secondary';
  displayName: string;
  label: string;
  profileName: string;
  address: string;
  secondaryAddressOrEns?: string;
  network: BlockchainNetwork;
  provider: 'metamask' | 'walletconnect' | 'coinbase';
  referralCode?: string;
  email: string;
  ensName: string;
  ensTld: '.eth' | '.sol' | '.matic';
  isPrimary: boolean;
  updatedAt: string;
}

export interface NftEdition {
  id: string;
  name: string;
  label: string;
  priceEth: string;
  originalPriceEth?: string;
  stock: number;
  maxPerOrder: number;
}

export interface NftItem {
  id: string;
  slug: string;
  tokenId: string;
  title: string;
  creator: string;
  creatorVerified: boolean;
  collection: string;
  category:
    | 'arte-digital'
    | 'fotografia'
    | 'musica'
    | 'arte-3d'
    | 'colecionaveis'
    | 'generativa'
    | 'jogos'
    | 'assinaturas'
    | 'utilidade';
  network: BlockchainNetwork;
  description: string;
  imageUrl: string;
  gallery: string[];
  priceEth: string;
  originalPriceEth?: string;
  badge?: 'RARO' | 'NOVO' | 'DESTAQUE';
  isNew: boolean;
  isTrending: boolean;
  isFeatured: boolean;
  stock: number;
  rating: number;
  reviewCount: number;
  contractAddress: string;
  royaltyPercent: number;
  version: number;
  editions: NftEdition[];
  attributes: Array<{ trait: string; value: string; rarity: string }>;
  createdAt: string;
}

export interface NftListParams {
  q?: string;
  tab?: 'all' | 'new' | 'trending';
  category?: string;
  network?: string;
  minPrice?: string;
  maxPrice?: string;
  inStockOnly?: boolean;
  sort?: 'recent' | 'price_asc' | 'price_desc' | 'popular';
  page?: number;
  pageSize?: number;
}

export interface NftListResponse {
  items: NftItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  facets: {
    categories: Array<{ key: string; label: string; count: number }>;
    networks: Array<{ key: BlockchainNetwork; label: string; count: number }>;
  };
}

export interface CartItem {
  id: string;
  nftId: string;
  tokenId: string;
  editionId: string;
  editionLabel: string;
  title: string;
  creator: string;
  imageUrl: string;
  network: BlockchainNetwork;
  unitPriceEth: string;
  quantity: number;
  availableStock: number;
  maxPerOrder: number;
  nftVersion: number;
}

export interface QuoteSummary {
  subtotalEth: string;
  discountEth: string;
  networkFeeEth: string;
  totalEth: string;
  couponCode: string | null;
  couponLabel: string | null;
  quoteHash: string;
  validUntil: string;
  hasPriceOrStockChanges: boolean;
  changeWarnings: string[];
}

export interface CartResponse {
  items: CartItem[];
  quote: QuoteSummary;
  version: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'declined';

export interface OrderItemSnapshot {
  nftId: string;
  tokenId: string;
  editionId: string;
  editionLabel: string;
  title: string;
  creator: string;
  imageUrl: string;
  network: BlockchainNetwork;
  unitPriceEth: string;
  quantity: number;
  lineTotalEth: string;
}

export interface Order {
  id: string;
  userId: string;
  status: OrderStatus;
  declineReason?: string;
  transactionHash?: string;
  explorerUrl?: string;
  network: BlockchainNetwork;
  walletId: string;
  walletAddress: string;
  walletLabel: string;
  walletProvider: 'metamask' | 'walletconnect' | 'coinbase';
  collectorName: string;
  collectorUsername: string;
  collectorEmail: string;
  collectorNote?: string;
  items: OrderItemSnapshot[];
  subtotalEth: string;
  discountEth: string;
  networkFeeEth: string;
  totalEth: string;
  couponCode: string | null;
  quoteHash: string;
  idempotencyKey: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderPayload {
  collectorName: string;
  collectorUsername: string;
  collectorEmail: string;
  walletId: string;
  network: BlockchainNetwork;
  walletProvider: 'metamask' | 'walletconnect' | 'coinbase';
  collectorNote?: string;
  expectedQuoteHash: string;
  acceptedUpdatedQuote?: boolean;
  selectedItemIds?: string[];
  simulateOutcome?: 'confirm' | 'decline' | 'pending_then_confirm' | 'pending_then_decline';
}

export interface NftUpdatedEvent {
  eventId: string;
  resourceId: string;
  version: number;
  timestamp: string;
  payload: {
    nftId: string;
    priceEth: string;
    originalPriceEth?: string;
    stock: number;
    editions: Array<{ id: string; priceEth: string; stock: number }>;
    reason: string;
  };
}

export interface OrderUpdatedEvent {
  eventId: string;
  resourceId: string;
  userId: string;
  version: number;
  timestamp: string;
  payload: {
    orderId: string;
    status: OrderStatus;
    transactionHash?: string;
    explorerUrl?: string;
    declineReason?: string;
  };
}

export type MockScenario =
  | 'default'
  | 'empty_catalog'
  | 'slow_network'
  | 'out_of_order'
  | 'network_error'
  | 'session_expired'
  | 'favorite_fail'
  | 'price_changed_on_checkout'
  | 'payment_declined'
  | 'order_timeout_recover';
