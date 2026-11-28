import { Link, useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { Heart, Minus, Plus, Share2, Star, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { NftCard } from '@/components/nft/NftCard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay } from '@/lib/eth';
import { useFavorites, useToggleFavorite } from '@/queries/useAccount';
import { useSession } from '@/queries/useAuth';
import { useAddToCart } from '@/queries/useCart';
import { useNftDetail } from '@/queries/useCatalog';

export function NftDetailPage() {
  const { nftId } = useParams({ from: '/nfts/$nftId' });
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session } = useSession();
  const { data: favorites } = useFavorites();
  const toggleFavorite = useToggleFavorite();
  const addToCart = useAddToCart();
  const { data, isLoading, isError, refetch } = useNftDetail(nftId);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedEditionId, setSelectedEditionId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'details' | 'reviews'>('details');
  const [zoomOpen, setZoomOpen] = useState(false);

  const nft = data?.nft;

  useEffect(() => {
    if (nft) {
      const available =
        nft.editions.find((e) => e.stock > 0 && e.priceEth === nft.priceEth) ??
        nft.editions.find((e) => e.stock > 0) ??
        nft.editions[0];
      setSelectedEditionId(available?.id ?? '');
      setQuantity(1);
      setSelectedImageIdx(0);
    }
  }, [nft?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
        <Skeleton className="mb-6 h-4 w-48" />
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col-reverse gap-4 sm:flex-row">
            <div className="flex gap-3 sm:flex-col">
              <Skeleton className="h-20 w-20 rounded-[8px]" />
              <Skeleton className="h-20 w-20 rounded-[8px]" />
              <Skeleton className="h-20 w-20 rounded-[8px]" />
            </div>
            <Skeleton className="aspect-square flex-1 rounded-[12px]" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !nft) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 text-center lg:px-0">
        <div className="mx-auto max-w-md rounded-[8px] border border-[#3f2319] bg-[#241612] p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#f5f1eb]">NFT não encontrado</h1>
          <p className="text-sm text-[#cfb28c]">
            O item solicitado não existe ou foi removido do catálogo.
          </p>
          <div className="flex justify-center gap-3">
            <Button asChild>
              <Link to="/">Voltar ao início</Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const activeEdition = nft.editions.find((e) => e.id === selectedEditionId) ?? nft.editions[0];
  const maxAllowed = activeEdition ? Math.min(activeEdition.stock, activeEdition.maxPerOrder) : 0;
  const isOutOfStock = !activeEdition || activeEdition.stock <= 0;
  const isFavorite = favorites?.ids.includes(nft.id) ?? false;

  const handleFavorite = () => {
    if (!session?.user) {
      toast.info('Faça login para favoritar NFTs');
      void navigate({ to: '/login', search: { redirect: location.href } });
      return;
    }
    toggleFavorite.mutate({ nftId: nft.id, isFavorite });
  };

  const handleBuy = () => {
    if (!activeEdition || isOutOfStock) return;
    addToCart.mutate(
      { nftId: nft.id, editionId: activeEdition.id, quantity },
      {
        onSuccess: () => {
          void navigate({ to: '/cart' });
        },
      },
    );
  };

  const handleAddOnly = () => {
    if (!activeEdition || isOutOfStock) return;
    addToCart.mutate({ nftId: nft.id, editionId: activeEdition.id, quantity });
  };

  const mainImage = nft.gallery[selectedImageIdx] ?? nft.imageUrl;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#cfb28c]">
        <Link to="/" className="hover:text-[#e89b55]">
          Início
        </Link>
        <span>/</span>
        <Link to="/" className="hover:text-[#e89b55]">
          Mercado
        </Link>
        <span>/</span>
        <span className="text-[#f5f1eb]">{nft.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Gallery */}
        <div className="flex flex-col-reverse gap-4 sm:flex-row">
          <div className="flex gap-3 sm:flex-col">
            {nft.gallery.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                aria-label={`Miniatura ${idx + 1} de ${nft.title}`}
                onClick={() => setSelectedImageIdx(idx)}
                className={`h-20 w-20 overflow-hidden rounded-[8px] border-2 p-1 bg-[#241612] cursor-pointer ${
                  selectedImageIdx === idx ? 'border-[#e89b55]' : 'border-[#3f2319]'
                }`}
              >
                <img src={img} alt="" className="h-full w-full rounded-[4px] object-cover" />
              </button>
            ))}
          </div>

          <div className="relative flex-1 overflow-hidden rounded-[12px] border border-[#3f2319] bg-[#241612] p-4">
            <img
              src={mainImage}
              alt={nft.title}
              className="aspect-square w-full rounded-[8px] object-cover"
            />
            <button
              type="button"
              aria-label="Ampliar imagem"
              onClick={() => setZoomOpen(true)}
              className="absolute right-6 top-6 rounded-full bg-[#140d0a]/80 p-2 text-[#f5f1eb] hover:bg-[#d28a4c] hover:text-[#140d0a] cursor-pointer"
            >
              <ZoomIn className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Info & Purchase */}
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-[#f5f1eb] sm:text-3xl">{nft.title}</h1>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span data-testid="detail-price" className="text-2xl font-bold text-[#e89b55]">
                  {formatEthDisplay(activeEdition?.priceEth ?? nft.priceEth)}
                </span>
                {activeEdition?.originalPriceEth && (
                  <span className="text-sm text-[#9a8268] line-through">
                    {formatEthDisplay(activeEdition.originalPriceEth)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#cfb28c]">
                <span className="flex text-[#e89b55]" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-[#e89b55]" />
                  ))}
                </span>
                <span>{nft.reviewCount} avaliações de colecionadores</span>
              </div>
            </div>
          </div>

          <div className="border-t border-[#3f2319] pt-4">
            <h2 className="text-sm font-bold text-[#f5f1eb]">Sobre este NFT:</h2>
            <p className="mt-2 text-xs leading-6 text-[#cfb28c]">{nft.description}</p>
          </div>

          {/* Editions */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-[#f5f1eb]">Edição:</span>
              <span className="text-xs text-[#cfb28c]">
                {isOutOfStock ? 'Edição esgotada' : `${activeEdition.stock} disponíveis (máx ${activeEdition.maxPerOrder}/pedido)`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {nft.editions.map((ed) => {
                const selected = ed.id === activeEdition?.id;
                const disabled = ed.stock <= 0;
                return (
                  <button
                    key={ed.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedEditionId(ed.id);
                      setQuantity(1);
                    }}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-[#e89b55] bg-[#38220f] text-[#e89b55]'
                        : 'border-[#3f2319] bg-[#241612] text-[#cfb28c] hover:border-[#d28a4c]'
                    }`}
                  >
                    {ed.name} {disabled ? '(Esgotada)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center gap-3 rounded-[6px] border border-[#3f2319] bg-[#241612] px-2 py-1">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={quantity <= 1 || isOutOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d28a4c] text-[#140d0a] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span data-testid="detail-qty" className="min-w-6 text-center text-sm font-bold text-[#f5f1eb]">
                {isOutOfStock ? 0 : quantity}
              </span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                disabled={quantity >= maxAllowed || isOutOfStock}
                onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d28a4c] text-[#140d0a] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <Button
              type="button"
              disabled={isOutOfStock || addToCart.isPending}
              onClick={handleBuy}
              className="flex-1 min-w-[140px]"
            >
              {isOutOfStock ? 'ESGOTADO' : 'COMPRAR'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={isOutOfStock || addToCart.isPending}
              onClick={handleAddOnly}
            >
              + Carrinho
            </Button>

            <Button
              type="button"
              variant="outline"
              aria-pressed={isFavorite}
              onClick={handleFavorite}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#e89b55] text-[#e89b55]' : ''}`} />
              {isFavorite ? 'Favoritado' : 'Favoritar'}
            </Button>
          </div>

          <dl className="space-y-1.5 border-t border-[#3f2319] pt-4 text-xs">
            <div className="flex gap-2">
              <dt className="font-bold text-[#f5f1eb]">ID do token:</dt>
              <dd className="text-[#cfb28c]">{nft.tokenId}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-bold text-[#f5f1eb]">Coleção:</dt>
              <dd className="text-[#cfb28c]">{nft.collection}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-bold text-[#f5f1eb]">Atributos:</dt>
              <dd className="text-[#cfb28c]">{nft.attributes.map((a) => a.value).join(', ')}</dd>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <dt className="font-bold text-[#f5f1eb]">Compartilhar:</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(window.location.href);
                    toast.success('Link copiado');
                  }}
                  className="inline-flex items-center gap-1 text-[#e89b55] hover:underline cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" /> Copiar link
                </button>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Details & Reviews Tabs */}
      <section className="mt-14">
        <div className="flex gap-8 border-b border-[#3f2319]">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-3 text-sm font-bold cursor-pointer ${
              activeTab === 'details' ? 'border-b-2 border-[#e89b55] text-[#e89b55]' : 'text-[#cfb28c]'
            }`}
          >
            Detalhes do NFT
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`pb-3 text-sm font-bold cursor-pointer ${
              activeTab === 'reviews' ? 'border-b-2 border-[#e89b55] text-[#e89b55]' : 'text-[#cfb28c]'
            }`}
          >
            Avaliações de colecionadores ({nft.reviewCount})
          </button>
        </div>

        {activeTab === 'details' ? (
          <div className="mt-6 space-y-4 text-xs leading-6 text-[#cfb28c]">
            <p>{nft.description}</p>
            <div>
              <h3 className="font-bold text-[#f5f1eb]">Rede:</h3>
              <p>Cunhado na rede {nft.network.toUpperCase()} com procedência imutável e metadados armazenados no IPFS.</p>
            </div>
            <div>
              <h3 className="font-bold text-[#f5f1eb]">Contrato:</h3>
              <p>
                Direitos autorais do criador: {nft.royaltyPercent}% nas vendas secundárias · {nft.contractAddress} · ERC-721 verificado.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-4 text-xs">
              <p className="font-bold text-[#f5f1eb]">@marinasilva · ★★★★★</p>
              <p className="mt-1 text-[#cfb28c]">Arte impecável e metadados verificados instantaneamente.</p>
            </div>
            <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-4 text-xs">
              <p className="font-bold text-[#f5f1eb]">@lucasandrade · ★★★★★</p>
              <p className="mt-1 text-[#cfb28c]">Excelente curadoria da coleção Kurio.</p>
            </div>
          </div>
        )}
      </section>

      {/* Related */}
      {data?.related && data.related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 border-b border-[#3f2319] pb-3 text-lg font-bold text-[#f5f1eb]">
            Mais desta coleção
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {data.related.map((rel) => (
              <NftCard key={rel.id} nft={rel} />
            ))}
          </div>
        </section>
      )}

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{nft.title}</DialogTitle>
          </DialogHeader>
          <img src={mainImage} alt={nft.title} className="mt-2 w-full rounded-[8px] object-cover" />
        </DialogContent>
      </Dialog>
    </div>
  );
}
