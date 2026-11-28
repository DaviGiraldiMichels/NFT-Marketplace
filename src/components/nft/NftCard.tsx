import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { Eye, Heart, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import type { NftItem } from '@/api/contracts';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay } from '@/lib/eth';
import { useFavorites, useToggleFavorite } from '@/queries/useAccount';
import { useSession } from '@/queries/useAuth';
import { useAddToCart } from '@/queries/useCart';

export function NftCard({ nft }: { nft: NftItem }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session } = useSession();
  const { data: favorites } = useFavorites();
  const toggleFavorite = useToggleFavorite();
  const addToCart = useAddToCart();

  const isFavorite = favorites?.ids.includes(nft.id) ?? false;
  const defaultEdition =
    nft.editions.find((e) => e.stock > 0 && e.priceEth === nft.priceEth) ??
    nft.editions.find((e) => e.stock > 0) ??
    nft.editions[0];

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session?.user) {
      toast.info('Faça login para salvar favoritos');
      void navigate({ to: '/login', search: { redirect: location.href } });
      return;
    }
    toggleFavorite.mutate({ nftId: nft.id, isFavorite });
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!defaultEdition || defaultEdition.stock <= 0) {
      toast.error('Este NFT está esgotado no momento');
      return;
    }
    addToCart.mutate({ nftId: nft.id, editionId: defaultEdition.id, quantity: 1 });
  };

  return (
    <article
      data-testid={`nft-card-${nft.id}`}
      className="group flex flex-col"
    >
      <div className="relative aspect-[258/300] w-full overflow-hidden rounded-[8px] border border-[#3f2319]/60 bg-[#241612] p-3">
        {nft.badge && (
          <span className="absolute left-3 top-3 z-10 rounded-[4px] bg-[#d28a4c] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#140d0a]">
            {nft.badge}
          </span>
        )}
        {nft.stock <= 0 && (
          <span className="absolute right-3 top-3 z-10 rounded-[4px] bg-[#3f2319] px-2 py-0.5 text-[10px] font-bold text-[#f5f1eb]">
            ESGOTADO
          </span>
        )}

        <Link to="/nfts/$nftId" params={{ nftId: nft.id }} className="block h-full w-full overflow-hidden rounded-[6px]">
          <img
            src={nft.imageUrl}
            alt={`${nft.title} por ${nft.creator}`}
            width={250}
            height={250}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-[6px] border border-[#3f2319] bg-[#140d0a]/90 p-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            aria-label={`Adicionar ${nft.title} ao carrinho`}
            disabled={nft.stock <= 0 || addToCart.isPending}
            onClick={handleAddToCart}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#241612] text-[#f5f1eb] hover:bg-[#d28a4c] hover:text-[#140d0a] disabled:opacity-40 cursor-pointer"
          >
            <ShoppingCart className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={isFavorite ? `Remover ${nft.title} dos favoritos` : `Favoritar ${nft.title}`}
            aria-pressed={isFavorite}
            onClick={handleFavorite}
            className={`flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#241612] hover:bg-[#38220f] cursor-pointer ${
              isFavorite ? 'text-[#e89b55]' : 'text-[#f5f1eb]'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#e89b55]' : ''}`} />
          </button>
          <Link
            to="/nfts/$nftId"
            params={{ nftId: nft.id }}
            aria-label={`Ver detalhes de ${nft.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#241612] text-[#f5f1eb] hover:bg-[#d28a4c] hover:text-[#140d0a]"
          >
            <Eye className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <Link
          to="/nfts/$nftId"
          params={{ nftId: nft.id }}
          className="block truncate text-sm font-bold text-[#f5f1eb] hover:text-[#e89b55] transition-colors"
        >
          {nft.title}
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <span className="font-bold text-[#e89b55]">{formatEthDisplay(nft.priceEth)}</span>
          {nft.originalPriceEth && (
            <span className="text-xs text-[#9a8268] line-through">{formatEthDisplay(nft.originalPriceEth)}</span>
          )}
        </div>
      </div>
    </article>
  );
}

export function NftCardSkeleton() {
  return (
    <div className="flex flex-col" aria-hidden="true">
      <Skeleton className="aspect-[258/300] w-full rounded-[8px]" />
      <Skeleton className="mt-3 h-4 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
    </div>
  );
}
