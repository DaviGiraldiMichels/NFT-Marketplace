import { Link } from '@tanstack/react-router';
import { AccountLayout } from '@/components/layout/AccountLayout';
import { NftCard, NftCardSkeleton } from '@/components/nft/NftCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay } from '@/lib/eth';
import { useFavorites } from '@/queries/useAccount';
import { useOrders } from '@/queries/useOrders';

export function FavoritesPage() {
  const { data, isLoading } = useFavorites();

  return (
    <AccountLayout>
      <div className="space-y-6">
        <h1 className="text-lg font-bold text-[#f5f1eb]">Lista de interesse</h1>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <NftCardSkeleton />
            <NftCardSkeleton />
            <NftCardSkeleton />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#f5f1eb]">Nenhum NFT favoritado</p>
            <p className="text-xs text-[#cfb28c]">Explore o catálogo e clique no coração para salvar seus favoritos.</p>
            <Button asChild size="sm">
              <Link to="/">Explorar catálogo</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {data.items.map((nft) => (
              <NftCard key={nft.id} nft={nft} />
            ))}
          </div>
        )}
      </div>
    </AccountLayout>
  );
}

export function OrdersPage() {
  const { data: orders, isLoading } = useOrders();

  return (
    <AccountLayout>
      <div className="space-y-6">
        <h1 className="text-lg font-bold text-[#f5f1eb]">Meus pedidos</h1>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !orders || orders.length === 0 ? (
          <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#f5f1eb]">Você ainda não realizou pedidos</p>
            <Button asChild size="sm">
              <Link to="/">Explorar catálogo</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                to="/orders/$orderId"
                params={{ orderId: order.id }}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-[#3f2319] bg-[#241612] p-4 hover:border-[#d28a4c] transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#f5f1eb]">{order.id}</p>
                  <p className="text-xs text-[#cfb28c]">
                    {order.items.length} item(ns) · {order.network.toUpperCase()} · {order.status.toUpperCase()}
                  </p>
                </div>
                <span className="text-sm font-bold text-[#e89b55]">{formatEthDisplay(order.totalEth)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AccountLayout>
  );
}
