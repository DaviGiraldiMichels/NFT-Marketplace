import { http, HttpResponse } from 'msw';
import type { BlockchainNetwork, NftItem, NftListResponse } from '@/api/contracts';
import { compareEth } from '@/lib/eth';
import { CATEGORY_LABELS } from '@/mocks/seed';
import { getDb } from '@/mocks/store';
import { apiError, applyNetworkScenario } from '@/mocks/utils';

export const nftHandlers = [
  http.get('/api/nfts', async ({ request }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const db = getDb();
    if (db.scenario === 'empty_catalog') {
      const empty: NftListResponse = {
        items: [],
        total: 0,
        page: 1,
        pageSize: 9,
        totalPages: 0,
        facets: { categories: [], networks: [] },
      };
      return HttpResponse.json(empty);
    }

    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const tab = url.searchParams.get('tab') ?? 'all';
    const category = url.searchParams.get('category') ?? '';
    const network = url.searchParams.get('network') ?? '';
    const minPrice = url.searchParams.get('minPrice') ?? '';
    const maxPrice = url.searchParams.get('maxPrice') ?? '';
    const inStockOnly = url.searchParams.get('inStockOnly') === 'true';
    const sort = url.searchParams.get('sort') ?? 'recent';
    const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
    const pageSize = Math.max(1, Math.min(24, Number(url.searchParams.get('pageSize') ?? '9') || 9));

    let filtered = [...db.nfts];

    if (tab === 'new') {
      filtered = filtered.filter((n) => n.isNew);
    } else if (tab === 'trending') {
      filtered = filtered.filter((n) => n.isTrending);
    }

    if (q) {
      filtered = filtered.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.creator.toLowerCase().includes(q) ||
          n.collection.toLowerCase().includes(q) ||
          n.tokenId.toLowerCase().includes(q),
      );
    }

    if (category) {
      filtered = filtered.filter((n) => n.category === category);
    }

    if (network) {
      filtered = filtered.filter((n) => n.network === network);
    }

    if (minPrice && /^\d+(\.\d+)?$/.test(minPrice)) {
      filtered = filtered.filter((n) => compareEth(n.priceEth, minPrice) >= 0);
    }

    if (maxPrice && /^\d+(\.\d+)?$/.test(maxPrice)) {
      filtered = filtered.filter((n) => compareEth(n.priceEth, maxPrice) <= 0);
    }

    if (inStockOnly) {
      filtered = filtered.filter((n) => n.stock > 0);
    }

    filtered.sort((a, b) => {
      if (sort === 'price_asc') return compareEth(a.priceEth, b.priceEth);
      if (sort === 'price_desc') return compareEth(b.priceEth, a.priceEth);
      if (sort === 'popular') return b.reviewCount - a.reviewCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);

    const categoryCounts = new Map<string, number>();
    const networkCounts = new Map<BlockchainNetwork, number>();
    for (const n of db.nfts) {
      categoryCounts.set(n.category, (categoryCounts.get(n.category) ?? 0) + 1);
      networkCounts.set(n.network, (networkCounts.get(n.network) ?? 0) + 1);
    }

    const categories = (Object.keys(CATEGORY_LABELS) as Array<NftItem['category']>)
      .map((key) => ({
        key,
        label: CATEGORY_LABELS[key],
        count: categoryCounts.get(key) ?? 0,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));

    const networks: Array<{ key: BlockchainNetwork; label: string; count: number }> = [
      { key: 'ethereum', label: 'Ethereum', count: networkCounts.get('ethereum') ?? 0 },
      { key: 'polygon', label: 'Polygon', count: networkCounts.get('polygon') ?? 0 },
      { key: 'solana', label: 'Solana', count: networkCounts.get('solana') ?? 0 },
    ];

    const response: NftListResponse = {
      items,
      total,
      page: safePage,
      pageSize,
      totalPages: total === 0 ? 0 : totalPages,
      facets: { categories, networks },
    };

    return HttpResponse.json(response);
  }),

  http.get('/api/nfts/:id', async ({ request, params }) => {
    const netErr = await applyNetworkScenario(request);
    if (netErr) return netErr;

    const db = getDb();
    const id = String(params.id);
    const nft = db.nfts.find((n) => n.id === id || n.slug === id);
    if (!nft) {
      return apiError(404, 'NOT_FOUND', 'NFT não encontrado.');
    }

    const related = db.nfts.filter((n) => n.id !== nft.id).slice(0, 5);
    return HttpResponse.json({ nft, related });
  }),
];
