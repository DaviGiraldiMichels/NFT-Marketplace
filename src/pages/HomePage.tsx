import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NftListParams } from '@/api/contracts';
import { NftCard, NftCardSkeleton } from '@/components/nft/NftCard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useNftCatalog } from '@/queries/useCatalog';

const HERO_SLIDES = [
  {
    eyebrow: 'Bem-vindo à Kurio',
    title: 'SEJA DONO DO FUTURO DA ARTE DIGITAL',
    description:
      'Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.',
    image: '/assets/nfts/hero-ape.webp',
    nftId: 'emerald-ape-042',
  },
  {
    eyebrow: 'Coleção em Destaque',
    title: 'CURADORIA EXCLUSIVA ON-CHAIN',
    description:
      'Edições limitadas verificadas na Ethereum, Polygon e Solana com procedência imutável e liquidez imediata.',
    image: '/assets/nfts/sage-nomad.webp',
    nftId: 'sage-nomad-009',
  },
  {
    eyebrow: 'Drop Limitado',
    title: 'AUDIOVISUAL & ARTE GENERATIVA',
    description:
      'Explore obras 3D, faixas masterizadas e passes de acesso criados por estúdios independentes.',
    image: '/assets/nfts/golden-beat.webp',
    nftId: 'golden-beat-207',
  },
];

export function HomePage() {
  const search = useSearch({ strict: false }) as NftListParams;
  const navigate = useNavigate();

  const [heroIndex, setHeroIndex] = useState(0);
  const [searchInput, setSearchInput] = useState(search.q ?? '');
  const [minPriceInput, setMinPriceInput] = useState(search.minPrice ?? '0.02');
  const [maxPriceInput, setMaxPriceInput] = useState(search.maxPrice ?? '12.30');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSearchInput(search.q ?? '');
  }, [search.q]);

  const queryParams: NftListParams = {
    q: search.q,
    tab: search.tab ?? 'all',
    category: search.category,
    network: search.network,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    inStockOnly: search.inStockOnly,
    sort: search.sort ?? 'recent',
    page: search.page ?? 1,
    pageSize: 9,
  };

  const { data, isLoading, isFetching, isError, error, refetch } = useNftCatalog(queryParams);

  const updateFilters = (patch: Partial<NftListParams>, resetPage = true) => {
    void navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        ...patch,
        page: resetPage ? 1 : (patch.page ?? (prev as NftListParams).page ?? 1),
      }),
    });
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setMinPriceInput('0.02');
    setMaxPriceInput('12.30');
    void navigate({
      to: '/',
      search: { tab: 'all', sort: 'recent', page: 1 },
    });
  };

  const handlePriceApply = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilters({
      minPrice: minPriceInput.trim() || undefined,
      maxPrice: maxPriceInput.trim() || undefined,
    });
    setMobileFiltersOpen(false);
  };

  const activeSlide = HERO_SLIDES[heroIndex];

  const filterSidebarContent = (
    <div className="space-y-8 rounded-[8px] border border-[#3f2319] bg-[#241612] p-5">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#f5f1eb]">Coleções</h2>
          {search.category && (
            <button
              type="button"
              onClick={() => updateFilters({ category: undefined })}
              className="text-xs text-[#e89b55] hover:underline cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>
        <ul className="space-y-1">
          {(data?.facets.categories ?? []).map((cat) => {
            const active = search.category === cat.key;
            return (
              <li key={cat.key}>
                <button
                  type="button"
                  onClick={() => {
                    updateFilters({ category: active ? undefined : cat.key });
                    setMobileFiltersOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-sm transition-colors cursor-pointer ${
                    active ? 'bg-[#38220f] font-bold text-[#e89b55]' : 'text-[#cfb28c] hover:text-[#f5f1eb]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="font-bold">({cat.count})</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <form onSubmit={handlePriceApply} className="space-y-3 border-t border-[#3f2319] pt-6">
        <h2 className="text-base font-bold text-[#f5f1eb]">Faixa de preço</h2>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="min-price" className="mb-1 block text-[11px] text-[#cfb28c]">
              Mín (ETH)
            </label>
            <Input
              id="min-price"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="0.02"
              className="h-9 text-xs"
            />
          </div>
          <div>
            <label htmlFor="max-price" className="mb-1 block text-[11px] text-[#cfb28c]">
              Máx (ETH)
            </label>
            <Input
              id="max-price"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder="12.30"
              className="h-9 text-xs"
            />
          </div>
        </div>
        <p className="text-xs text-[#cfb28c]">
          Preço: {minPriceInput || '0.02'} - {maxPriceInput || '12.30'} ETH
        </p>
        <Button type="submit" size="sm" className="w-28">
          Aplicar
        </Button>
      </form>

      <div className="border-t border-[#3f2319] pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#f5f1eb]">Rede</h2>
          {search.network && (
            <button
              type="button"
              onClick={() => updateFilters({ network: undefined })}
              className="text-xs text-[#e89b55] hover:underline cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>
        <ul className="space-y-1">
          {(data?.facets.networks ?? []).map((net) => {
            const active = search.network === net.key;
            return (
              <li key={net.key}>
                <button
                  type="button"
                  onClick={() => {
                    updateFilters({ network: active ? undefined : net.key });
                    setMobileFiltersOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-sm transition-colors cursor-pointer ${
                    active ? 'bg-[#38220f] font-bold text-[#e89b55]' : 'text-[#cfb28c] hover:text-[#f5f1eb]'
                  }`}
                >
                  <span>{net.label}</span>
                  <span className="font-bold">({net.count})</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-0">
      {/* Mobile Search + Filter Trigger */}
      <div className="mb-6 flex items-center gap-2 md:hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilters({ q: searchInput.trim() || undefined });
          }}
          className="relative flex-1"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a8268]" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Explorar coleções..."
            aria-label="Explorar coleções"
            className="pl-9"
          />
        </form>
        <Button
          type="button"
          size="icon"
          aria-label="Abrir filtros"
          onClick={() => setMobileFiltersOpen(true)}
          className="h-10 w-10 shrink-0"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
      </div>

      {/* Hero Section */}
      <section
        aria-label="Destaques Kurio"
        className="relative overflow-hidden rounded-[12px] border border-[#3f2319] bg-gradient-to-br from-[#241612] via-[#1a100c] to-[#140d0a] p-6 sm:p-10"
      >
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            <p className="text-xs font-medium tracking-[1.4px] text-[#f5f1eb] uppercase">{activeSlide.eyebrow}</p>
            <h1 className="text-2xl font-bold leading-tight text-[#f5f1eb] sm:text-4xl lg:text-[43px] lg:leading-[58px]">
              {activeSlide.title}
            </h1>
            <p className="max-w-[540px] text-xs leading-6 text-[#cfb28c] sm:text-sm">{activeSlide.description}</p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Button asChild size="lg">
                <a href="#catalogo">EXPLORAR</a>
              </Button>
              <Link
                to="/nfts/$nftId"
                params={{ nftId: activeSlide.nftId }}
                className="text-xs font-bold text-[#e89b55] hover:underline"
              >
                Ver destaque →
              </Link>
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[380px] overflow-hidden rounded-[20px] border border-[#3f2319]">
            <img
              src={activeSlide.image}
              alt={activeSlide.title}
              width={450}
              height={450}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.title}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setHeroIndex(idx)}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                idx === heroIndex ? 'w-6 bg-[#d28a4c]' : 'w-2.5 bg-[#55321f]'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Catalog Section */}
      <section id="catalogo" className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-[310px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block space-y-6">
          {filterSidebarContent}

          <div className="overflow-hidden rounded-[8px] border border-[#3f2319] bg-[#241612] p-5 text-center">
            <p className="text-lg font-bold text-[#e89b55]">NFT EM DESTAQUE</p>
            <p className="mt-1 text-xs font-bold tracking-wider text-[#f5f1eb]">OFERTA LIMITADA</p>
            <Link to="/nfts/$nftId" params={{ nftId: 'sage-nomad-009' }} className="mt-4 block overflow-hidden rounded-[8px]">
              <img
                src="/assets/nfts/sage-nomad.webp"
                alt="Sage Nomad #009 em destaque"
                width={270}
                height={320}
                loading="lazy"
                className="aspect-[3/3.5] w-full object-cover hover:scale-[1.03] transition-transform"
              />
            </Link>
          </div>
        </aside>

        {/* Main Grid Area */}
        <div className="min-w-0 space-y-6">
          {/* Desktop Search + Toolbar */}
          <div className="flex flex-col gap-4 border-b border-[#3f2319] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-6 overflow-x-auto" role="tablist" aria-label="Categorias rápidas">
              {[
                { id: 'all', label: 'Todos os NFTs' },
                { id: 'new', label: 'Novos lançamentos' },
                { id: 'trending', label: 'Em alta' },
              ].map((t) => {
                const active = (search.tab ?? 'all') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => updateFilters({ tab: t.id as NftListParams['tab'] })}
                    className={`relative pb-2 text-sm whitespace-nowrap transition-colors cursor-pointer ${
                      active ? 'font-bold text-[#e89b55]' : 'text-[#f5f1eb] hover:text-[#e89b55]'
                    }`}
                  >
                    {t.label}
                    {active && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#e89b55]" />}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateFilters({ q: searchInput.trim() || undefined });
                }}
                className="hidden md:flex items-center gap-1"
              >
                <div className="relative">
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Buscar NFT..."
                    aria-label="Buscar no catálogo"
                    className="h-9 w-44 pr-8 text-xs"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => {
                        setSearchInput('');
                        updateFilters({ q: undefined });
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9a8268] hover:text-[#f5f1eb] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </form>

              <label className="flex items-center gap-2 text-xs text-[#cfb28c]">
                <span className="shrink-0">Ordenar por:</span>
                <SelectField
                  aria-label="Ordenar catálogo"
                  value={search.sort ?? 'recent'}
                  onChange={(e) => updateFilters({ sort: e.target.value as NftListParams['sort'] })}
                  className="h-9 text-xs"
                >
                  <option value="recent">Listados recentemente</option>
                  <option value="price_asc">Menor preço</option>
                  <option value="price_desc">Maior preço</option>
                  <option value="popular">Mais populares</option>
                </SelectField>
              </label>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filtros
              </Button>
            </div>
          </div>

          {/* Active Filter Chips */}
          {(search.q || search.category || search.network || search.minPrice || search.maxPrice || search.inStockOnly) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#cfb28c]">Filtros ativos:</span>
              {search.q && (
                <span className="rounded bg-[#241612] border border-[#3f2319] px-2 py-1 text-[#f5f1eb]">
                  Busca: "{search.q}"
                </span>
              )}
              {search.category && (
                <span className="rounded bg-[#241612] border border-[#3f2319] px-2 py-1 text-[#f5f1eb]">
                  Coleção: {search.category}
                </span>
              )}
              {search.network && (
                <span className="rounded bg-[#241612] border border-[#3f2319] px-2 py-1 text-[#f5f1eb]">
                  Rede: {search.network}
                </span>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[#e89b55] hover:underline cursor-pointer"
              >
                Limpar tudo
              </button>
            </div>
          )}

          {/* Background Refetch Indicator */}
          {isFetching && !isLoading && (
            <div className="text-xs text-[#cfb28c]" aria-live="polite">
              Atualizando catálogo...
            </div>
          )}

          {/* States: Loading / Error / Empty / Grid */}
          {isLoading ? (
            <div
              data-testid="catalog-skeleton-grid"
              className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <NftCardSkeleton key={idx} />
              ))}
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[#7f1d1d] bg-[#241612] p-8 text-center space-y-4"
            >
              <p className="text-base font-bold text-[#f87171]">Não foi possível carregar o catálogo</p>
              <p className="text-xs text-[#cfb28c]">
                {error instanceof Error ? error.message : 'Erro inesperado ao consultar NFTs.'}
              </p>
              <Button type="button" onClick={() => void refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-10 text-center space-y-4">
              <p className="text-base font-bold text-[#f5f1eb]">Nenhum NFT encontrado</p>
              <p className="text-xs text-[#cfb28c]">
                Tente ajustar sua busca ou remover alguns filtros para ver mais obras digitais.
              </p>
              <Button type="button" variant="outline" onClick={clearAllFilters}>
                Limpar filtros
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3">
                {data.items.map((nft) => (
                  <NftCard key={nft.id} nft={nft} />
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <nav aria-label="Paginação" className="flex items-center justify-end gap-2 pt-6">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Página anterior"
                    disabled={data.page <= 1}
                    onClick={() => updateFilters({ page: data.page - 1 }, false)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {Array.from({ length: data.totalPages }).map((_, idx) => {
                    const p = idx + 1;
                    const active = p === data.page;
                    return (
                      <Button
                        key={p}
                        type="button"
                        size="icon"
                        variant={active ? 'default' : 'secondary'}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => updateFilters({ page: p }, false)}
                      >
                        {p}
                      </Button>
                    );
                  })}
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Próxima página"
                    disabled={data.page >= data.totalPages}
                    onClick={() => updateFilters({ page: data.page + 1 }, false)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>

      {/* Banners Promocionais */}
      <section aria-label="Coleções em destaque" className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="grid grid-cols-1 overflow-hidden rounded-[10px] border border-[#3f2319] bg-[#241612] sm:grid-cols-[200px_1fr]">
          <img
            src="/assets/nfts/emerald-ape.webp"
            alt="Lançamentos gênesis de edição limitada"
            width={200}
            height={220}
            loading="lazy"
            className="h-52 w-full object-cover sm:h-full"
          />
          <div className="flex flex-col justify-center space-y-3 p-6 text-right sm:items-end">
            <h2 className="text-base font-bold leading-snug text-[#f5f1eb]">
              Lançamentos gênesis de edição limitada
            </h2>
            <p className="text-xs leading-5 text-[#cfb28c]">
              Colecione edições escassas diretamente dos criadores antes da revelação pública.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                updateFilters({ tab: 'new', category: undefined });
                document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Explorar →
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-[10px] border border-[#3f2319] bg-[#241612] sm:grid-cols-[200px_1fr]">
          <img
            src="/assets/nfts/neon-vessel.webp"
            alt="Arte digital selecionada e muito mais"
            width={200}
            height={220}
            loading="lazy"
            className="h-52 w-full object-cover sm:h-full"
          />
          <div className="flex flex-col justify-center space-y-3 p-6 text-right sm:items-end">
            <h2 className="text-base font-bold leading-snug text-[#f5f1eb]">
              Arte digital selecionada e muito mais
            </h2>
            <p className="text-xs leading-5 text-[#cfb28c]">
              Explore novos artistas, coleções verificadas e obras digitais que definem a cultura on-chain.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                updateFilters({ tab: 'all', category: 'arte-digital' });
                document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Explorar →
            </Button>
          </div>
        </div>
      </section>

      {/* Diário da Cunhagem */}
      <section aria-label="Diário da Cunhagem" className="mt-16 space-y-8">
        <div className="space-y-2 text-center">
          <h2 className="text-2xl font-bold text-[#f5f1eb]">Diário da Cunhagem</h2>
          <p className="text-xs text-[#cfb28c]">
            Histórias, guias e insights para colecionadores sobre o universo da propriedade digital.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              date: '12 de setembro',
              readTime: 'Leitura de 6 min',
              title: 'Como funciona a propriedade de NFTs',
              excerpt: 'Aprenda a colecionar, negociar e verificar ativos digitais.',
              image: '/assets/nfts/neon-vessel.webp',
            },
            {
              date: '13 de setembro',
              readTime: 'Leitura de 2 min',
              title: '10 artistas digitais para acompanhar',
              excerpt: 'Conheça criadores que moldam a cultura digital.',
              image: '/assets/nfts/emerald-ape.webp',
            },
            {
              date: '15 de setembro',
              readTime: 'Leitura de 3 min',
              title: 'Raridade, atributos e procedência',
              excerpt: 'Entenda raridade, procedência, direitos autorais e utilidade.',
              image: '/assets/nfts/sage-nomad.webp',
            },
            {
              date: '15 de setembro',
              readTime: 'Leitura de 2 min',
              title: 'Como proteger sua carteira',
              excerpt: 'Proteja sua carteira, seus ativos e sua identidade.',
              image: '/assets/nfts/golden-beat.webp',
            },
          ].map((post) => (
            <article
              key={post.title}
              className="flex flex-col overflow-hidden rounded-[10px] border border-[#3f2319] bg-[#241612]"
            >
              <img
                src={post.image}
                alt={post.title}
                width={280}
                height={240}
                loading="lazy"
                className="aspect-[4/3.5] w-full object-cover"
              />
              <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                <div className="space-y-2">
                  <p className="text-[11px] text-[#cfb28c]">
                    {post.date} | {post.readTime}
                  </p>
                  <h3 className="text-sm font-bold leading-snug text-[#f5f1eb]">{post.title}</h3>
                  <p className="text-xs leading-5 text-[#cfb28c]">{post.excerpt}</p>
                </div>
                <button
                  type="button"
                  title="Artigo editorial fora do escopo"
                  onClick={() => {}}
                  className="w-fit text-xs font-bold text-[#e89b55] hover:underline cursor-pointer"
                >
                  Ler mais →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <Dialog open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Filtros do catálogo</DialogTitle>
          </DialogHeader>
          <div className="mt-4">{filterSidebarContent}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
