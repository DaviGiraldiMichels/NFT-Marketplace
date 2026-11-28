import { Link, useNavigate } from '@tanstack/react-router';
import { AlertTriangle, Minus, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError } from '@/api/client';
import { NftCard } from '@/components/nft/NftCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay, mulEthInt } from '@/lib/eth';
import { useSession } from '@/queries/useAuth';
import {
  useApplyCoupon,
  useCart,
  useRemoveCartItem,
  useRemoveCoupon,
  useUpdateCartItem,
} from '@/queries/useCart';
import { useNftCatalog } from '@/queries/useCatalog';

export function CartPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const { data: cart, isLoading, isError, refetch } = useCart();
  const { data: recommendedCatalog } = useNftCatalog({ page: 1, pageSize: 5, sort: 'popular' });
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const applyCoupon = useApplyCoupon();
  const removeCoupon = useRemoveCoupon();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    const code = couponInput.trim();
    if (!code) {
      setCouponError('Digite um código promocional.');
      return;
    }
    applyCoupon.mutate(code, {
      onSuccess: () => {
        setCouponInput('');
      },
      onError: (err) => {
        setCouponError(err instanceof ApiClientError ? err.message : 'Não foi possível aplicar o cupom.');
      },
    });
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
        <Skeleton className="mb-6 h-4 w-48" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !cart) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 text-center lg:px-0">
        <div className="mx-auto max-w-md rounded-[8px] border border-[#7f1d1d] bg-[#241612] p-6 space-y-3">
          <p className="font-bold text-[#f87171]">Erro ao carregar seu carrinho</p>
          <Button type="button" onClick={() => void refetch()}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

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
        <span className="text-[#f5f1eb]">Carrinho</span>
      </nav>

      {cart.quote.hasPriceOrStockChanges && cart.quote.changeWarnings.length > 0 && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-[8px] border border-[#f59e0b]/60 bg-[#38220f] p-4 text-xs text-[#f5f1eb]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#f59e0b]" />
          <div className="space-y-1">
            <p className="font-bold text-[#e89b55]">Atualização de mercado no seu carrinho</p>
            {cart.quote.changeWarnings.map((w) => (
              <p key={w} className="text-[#cfb28c]">
                {w}
              </p>
            ))}
          </div>
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-12 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#f5f1eb]">Seu carrinho está vazio</h1>
          <p className="text-xs text-[#cfb28c]">
            Explore o catálogo da Kurio para adicionar obras digitais exclusivas.
          </p>
          <Button asChild>
            <Link to="/">Explorar NFTs</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          {/* Cart Items */}
          <div className="space-y-3">
            <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_40px] px-4 pb-2 text-xs font-bold text-[#f5f1eb] border-b border-[#3f2319]">
              <span>NFTs</span>
              <span>Preço</span>
              <span>Edições</span>
              <span>Total</span>
              <span className="sr-only">Remover</span>
            </div>

            {cart.items.map((item) => {
              const lineTotal = mulEthInt(item.unitPriceEth, item.quantity);
              const maxAllowed = Math.min(item.availableStock, item.maxPerOrder);
              return (
                <div
                  key={item.id}
                  data-testid={`cart-item-${item.nftId}`}
                  className="grid grid-cols-1 gap-4 rounded-[8px] border border-[#3f2319] bg-[#241612] p-4 sm:grid-cols-[2fr_1fr_1fr_1fr_40px] sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-14 w-14 rounded-[6px] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <Link
                        to="/nfts/$nftId"
                        params={{ nftId: item.nftId }}
                        className="block truncate text-sm font-bold text-[#f5f1eb] hover:text-[#e89b55]"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-[#cfb28c]">
                        ID do token: {item.tokenId} · {item.editionLabel}
                      </p>
                    </div>
                  </div>

                  <div className="text-sm font-medium text-[#f5f1eb]">{formatEthDisplay(item.unitPriceEth)}</div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Diminuir quantidade de ${item.title}`}
                      disabled={item.quantity <= 1 || updateItem.isPending}
                      onClick={() => updateItem.mutate({ itemId: item.id, quantity: item.quantity - 1 })}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d28a4c] text-[#140d0a] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-5 text-center text-sm font-bold text-[#f5f1eb]">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Aumentar quantidade de ${item.title}`}
                      disabled={item.quantity >= maxAllowed || updateItem.isPending}
                      onClick={() => updateItem.mutate({ itemId: item.id, quantity: item.quantity + 1 })}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d28a4c] text-[#140d0a] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div data-testid={`cart-line-total-${item.nftId}`} className="text-sm font-bold text-[#e89b55]">
                    {formatEthDisplay(lineTotal)}
                  </div>

                  <button
                    type="button"
                    aria-label={`Remover ${item.title} do carrinho`}
                    onClick={() => removeItem.mutate(item.id)}
                    className="justify-self-end text-[#cfb28c] hover:text-[#f87171] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <aside className="rounded-[8px] border border-[#3f2319] bg-[#241612] p-6 h-fit space-y-5">
            <h1 className="border-b border-[#3f2319] pb-3 text-base font-bold text-[#f5f1eb]">
              Resumo da carteira
            </h1>

            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label htmlFor="coupon-input" className="block text-xs font-bold text-[#f5f1eb]">
                Código promocional
              </label>
              <div className="flex gap-2">
                <Input
                  id="coupon-input"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Digite o código promocional..."
                  aria-invalid={Boolean(couponError)}
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" disabled={applyCoupon.isPending} className="h-9 shrink-0">
                  Aplicar
                </Button>
              </div>
              {couponError && (
                <p role="alert" className="text-xs text-[#f87171]">
                  {couponError}
                </p>
              )}
              {cart.quote.couponCode && (
                <div className="flex items-center justify-between rounded bg-[#1a100c] px-2.5 py-1.5 text-xs text-[#e89b55]">
                  <span>{cart.quote.couponLabel ?? cart.quote.couponCode}</span>
                  <button
                    type="button"
                    aria-label="Remover cupom"
                    onClick={() => removeCoupon.mutate()}
                    className="text-[#cfb28c] hover:text-[#f87171] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </form>

            <dl className="space-y-2.5 border-t border-[#3f2319] pt-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#cfb28c]">Subtotal</dt>
                <dd data-testid="cart-subtotal" className="font-bold text-[#f5f1eb]">
                  {formatEthDisplay(cart.quote.subtotalEth)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#cfb28c]">Desconto do lançamento</dt>
                <dd data-testid="cart-discount" className="text-[#f5f1eb]">
                  (-) {formatEthDisplay(cart.quote.discountEth)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#cfb28c]">Taxa de rede</dt>
                <dd data-testid="cart-fee" className="text-[#f5f1eb]">
                  {formatEthDisplay(cart.quote.networkFeeEth)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#3f2319] pt-3 text-sm">
                <dt className="font-bold text-[#f5f1eb]">Total</dt>
                <dd data-testid="cart-total" className="font-bold text-[#e89b55]">
                  {formatEthDisplay(cart.quote.totalEth)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5 pt-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  if (!session?.user) {
                    void navigate({ to: '/login', search: { redirect: '/checkout' } });
                    return;
                  }
                  void navigate({ to: '/checkout' });
                }}
              >
                Conectar e finalizar
              </Button>
              <Link
                to="/"
                className="block text-center text-xs text-[#cfb28c] hover:text-[#e89b55]"
              >
                Continuar explorando
              </Link>
            </div>
          </aside>
        </div>
      )}

      {recommendedCatalog?.items && recommendedCatalog.items.length > 0 && (
        <section aria-label="Colecionadores também viram" className="mt-16">
          <h2 className="mb-6 border-b border-[#3f2319] pb-3 text-lg font-bold text-[#f5f1eb]">
            Colecionadores também viram
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {recommendedCatalog.items.map((nft) => (
              <NftCard key={nft.id} nft={nft} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
