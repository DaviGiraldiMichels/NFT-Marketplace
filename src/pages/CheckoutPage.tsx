import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, Wallet as WalletIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import type { BlockchainNetwork, QuoteSummary } from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay, mulEthInt } from '@/lib/eth';
import { useWallets } from '@/queries/useAccount';
import { useSession } from '@/queries/useAuth';
import { useCart } from '@/queries/useCart';
import { useCreateOrder } from '@/queries/useOrders';

const checkoutSchema = z.object({
  collectorName: z.string().min(2, 'Nome de exibição é obrigatório'),
  collectorUsername: z.string().min(3, 'Nome de usuário é obrigatório'),
  collectorEmail: z.string().email('E-mail inválido'),
  network: z.enum(['ethereum', 'polygon', 'solana']),
  walletId: z.string().min(1, 'Selecione uma carteira cadastrada'),
  walletProvider: z.enum(['metamask', 'walletconnect', 'coinbase']),
  collectorNote: z.string().max(240).optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const { data: cart, isLoading: cartLoading, refetch: refetchCart } = useCart();
  const { data: wallets, isLoading: walletsLoading } = useWallets();
  const createOrder = useCreateOrder();

  const [walletConnState, setWalletConnState] = useState<'disconnected' | 'connecting' | 'connected' | 'rejected'>(
    'disconnected',
  );
  const [quoteMismatch, setQuoteMismatch] = useState<QuoteSummary | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [simulateOutcome, setSimulateOutcome] = useState<
    'pending_then_confirm' | 'confirm' | 'decline' | 'pending_then_decline'
  >('pending_then_confirm');

  // Stable Idempotency-Key per checkout attempt; reset only when cart quoteHash changes intentionally
  const idempotencyKeyRef = useRef<string>(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const lastQuoteHashRef = useRef<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      collectorName: session?.user?.name ?? '',
      collectorUsername: session?.user?.username ?? '',
      collectorEmail: session?.user?.email ?? '',
      network: 'ethereum',
      walletId: '',
      walletProvider: 'metamask',
      collectorNote: '',
    },
  });

  useEffect(() => {
    if (session?.user) {
      setValue('collectorName', session.user.name);
      setValue('collectorUsername', session.user.username);
      setValue('collectorEmail', session.user.email);
    }
  }, [session?.user, setValue]);

  useEffect(() => {
    if (wallets && wallets.length > 0) {
      const primary = wallets.find((w) => w.isPrimary) ?? wallets[0];
      setValue('walletId', primary.id);
      setValue('network', primary.network);
      setValue('walletProvider', primary.provider);
    }
  }, [wallets, setValue]);

  useEffect(() => {
    if (cart?.quote.quoteHash && lastQuoteHashRef.current && lastQuoteHashRef.current !== cart.quote.quoteHash) {
      // Price or cart changed in real-time: require fresh review & new idempotency key
      setQuoteMismatch(cart.quote);
      setReviewed(false);
      idempotencyKeyRef.current = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    if (cart?.quote.quoteHash) {
      lastQuoteHashRef.current = cart.quote.quoteHash;
    }
  }, [cart?.quote]);

  const selectedWalletId = watch('walletId');
  const selectedWallet = wallets?.find((w) => w.id === selectedWalletId);

  const handleWalletConnect = (action: 'connect' | 'reject' | 'disconnect') => {
    if (action === 'disconnect') {
      setWalletConnState('disconnected');
      toast.info('Carteira desconectada');
      return;
    }
    setWalletConnState('connecting');
    setTimeout(() => {
      if (action === 'reject') {
        setWalletConnState('rejected');
        toast.error('Conexão recusada pela carteira');
      } else {
        setWalletConnState('connected');
        toast.success('Carteira conectada com sucesso');
      }
    }, 250);
  };

  const submitOrder = (values: CheckoutFormValues, acceptedUpdatedQuote = false) => {
    if (!cart || cart.items.length === 0) return;
    if (createOrder.isPending) return;

    if (walletConnState !== 'connected') {
      setSubmitError('Conecte sua carteira antes de confirmar a compra.');
      return;
    }

    setSubmitError(null);

    createOrder.mutate(
      {
        idempotencyKey: idempotencyKeyRef.current,
        payload: {
          collectorName: values.collectorName,
          collectorUsername: values.collectorUsername,
          collectorEmail: values.collectorEmail,
          walletId: values.walletId,
          network: values.network as BlockchainNetwork,
          walletProvider: values.walletProvider,
          collectorNote: values.collectorNote,
          expectedQuoteHash: cart.quote.quoteHash,
          acceptedUpdatedQuote,
          selectedItemIds: cart.items.map((i) => `${i.nftId}::${i.editionId}`),
          simulateOutcome,
        },
      },
      {
        onSuccess: (order) => {
          void navigate({ to: '/orders/$orderId', params: { orderId: order.id } });
        },
        onError: (err) => {
          if (err instanceof ApiClientError && err.code === 'PRICE_CHANGED') {
            const updatedQuote = (err.details?.quote as QuoteSummary | undefined) ?? cart.quote;
            setQuoteMismatch(updatedQuote);
            void refetchCart();
            toast.warning('Cotação atualizada! Confirme os novos valores para prosseguir.');
            return;
          }
          const msg = err instanceof ApiClientError ? err.message : 'Erro ao processar pagamento.';
          setSubmitError(msg);
          toast.error(msg);
        },
      },
    );
  };

  if (cartLoading || walletsLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-[420px] w-full" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-14 text-center lg:px-0">
        <div className="mx-auto max-w-md rounded-[8px] border border-[#3f2319] bg-[#241612] p-8 space-y-4">
          <h1 className="text-lg font-bold text-[#f5f1eb]">Nenhum item para pagamento</h1>
          <p className="text-xs text-[#cfb28c]">Adicione NFTs ao carrinho antes de prosseguir para o checkout.</p>
          <Button asChild>
            <Link to="/">Voltar ao catálogo</Link>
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
        <Link to="/cart" className="hover:text-[#e89b55]">
          Carrinho
        </Link>
        <span>/</span>
        <span className="text-[#f5f1eb]">Pagamento</span>
      </nav>

      {(() => {
        const activeQuoteMismatch = quoteMismatch ?? (cart.quote.hasPriceOrStockChanges ? cart.quote : null);
        if (!activeQuoteMismatch) return null;
        return (
          <div
            role="alert"
            data-testid="price-changed-banner"
            className="mb-6 rounded-[8px] border border-[#f59e0b] bg-[#38220f] p-4 space-y-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#f59e0b]" />
              <div className="space-y-1 text-xs">
                <p className="font-bold text-[#f5f1eb]">Cotação atualizada antes da confirmação</p>
                <p className="text-[#cfb28c]">
                  O preço ou a disponibilidade de um item mudou. Novo total:{' '}
                  <strong className="text-[#e89b55]">{formatEthDisplay(activeQuoteMismatch.totalEth)}</strong>.
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setQuoteMismatch(null);
                void handleSubmit((vals) => submitOrder(vals, true))();
              }}
            >
              Confirmar novo valor e enviar pedido
            </Button>
          </div>
        );
      })()}

      <form
        onSubmit={handleSubmit((vals) => submitOrder(vals, false))}
        className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]"
      >
        {/* Left: Collector & Wallet Details */}
        <div className="space-y-6 rounded-[8px] border border-[#3f2319] bg-[#1a100c] p-6">
          <h1 className="text-lg font-bold text-[#f5f1eb]">Perfil do colecionador</h1>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="collectorName" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Nome de exibição <span className="text-[#f87171]">*</span>
              </label>
              <Input id="collectorName" {...register('collectorName')} aria-invalid={Boolean(errors.collectorName)} />
              {errors.collectorName && <p className="mt-1 text-xs text-[#f87171]">{errors.collectorName.message}</p>}
            </div>

            <div>
              <label htmlFor="collectorUsername" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Nome de usuário <span className="text-[#f87171]">*</span>
              </label>
              <Input
                id="collectorUsername"
                {...register('collectorUsername')}
                aria-invalid={Boolean(errors.collectorUsername)}
              />
              {errors.collectorUsername && (
                <p className="mt-1 text-xs text-[#f87171]">{errors.collectorUsername.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="network" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Rede <span className="text-[#f87171]">*</span>
              </label>
              <select
                id="network"
                {...register('network')}
                className="h-10 w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-3 text-sm text-[#f5f1eb]"
              >
                <option value="ethereum">Ethereum</option>
                <option value="polygon">Polygon</option>
                <option value="solana">Solana</option>
              </select>
            </div>

            <div>
              <label htmlFor="collectorEmail" className="mb-1.5 block text-xs text-[#f5f1eb]">
                E-mail <span className="text-[#f87171]">*</span>
              </label>
              <Input
                id="collectorEmail"
                type="email"
                {...register('collectorEmail')}
                aria-invalid={Boolean(errors.collectorEmail)}
              />
              {errors.collectorEmail && (
                <p className="mt-1 text-xs text-[#f87171]">{errors.collectorEmail.message}</p>
              )}
            </div>
          </div>

          <div className="border-t border-[#3f2319] pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="walletId" className="text-xs font-bold text-[#f5f1eb]">
                Carteira cadastrada <span className="text-[#f87171]">*</span>
              </label>
              <Link to="/wallets" className="text-xs text-[#e89b55] hover:underline">
                Gerenciar carteiras
              </Link>
            </div>

            {wallets && wallets.length > 0 ? (
              <select
                id="walletId"
                {...register('walletId')}
                className="h-10 w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-3 text-sm text-[#f5f1eb]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label} ({w.address.slice(0, 6)}...{w.address.slice(-4)}) · {w.network.toUpperCase()}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-[6px] border border-[#f59e0b]/50 bg-[#241612] p-3 text-xs text-[#cfb28c]">
                Você ainda não possui carteiras cadastradas.{' '}
                <Link to="/wallets" className="font-bold text-[#e89b55] underline">
                  Cadastrar carteira
                </Link>
              </div>
            )}
            {errors.walletId && <p className="text-xs text-[#f87171]">{errors.walletId.message}</p>}

            {selectedWallet && (
              <p className="text-[11px] text-[#cfb28c]">
                Endereço selecionado: <code className="text-[#f5f1eb]">{selectedWallet.address}</code>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="collectorNote" className="mb-1.5 block text-xs text-[#f5f1eb]">
              Observação do colecionador (opcional)
            </label>
            <textarea
              id="collectorNote"
              rows={3}
              {...register('collectorNote')}
              placeholder="Instruções de entrega ou nota para o criador..."
              className="w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] p-3 text-sm text-[#f5f1eb] placeholder:text-[#9a8268]"
            />
          </div>
        </div>

        {/* Right: Order Summary + Wallet Connection Simulation */}
        <aside className="space-y-5 rounded-[8px] border border-[#3f2319] bg-[#241612] p-6 h-fit">
          <div className="flex items-center justify-between border-b border-[#3f2319] pb-3">
            <h2 className="text-base font-bold text-[#f5f1eb]">Seus NFTs</h2>
            <span className="text-xs text-[#cfb28c]">Subtotal</span>
          </div>

          <div className="space-y-3">
            {cart.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={item.imageUrl} alt={item.title} className="h-11 w-11 rounded-[6px] object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#f5f1eb]">{item.title}</p>
                    <p className="text-[#cfb28c]">
                      {item.tokenId} · (x {item.quantity})
                    </p>
                  </div>
                </div>
                <span className="font-bold text-[#e89b55] shrink-0">
                  {formatEthDisplay(mulEthInt(item.unitPriceEth, item.quantity))}
                </span>
              </div>
            ))}
          </div>

          <dl className="space-y-2 border-t border-[#3f2319] pt-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-[#cfb28c]">Subtotal</dt>
              <dd className="font-bold text-[#f5f1eb]">{formatEthDisplay(cart.quote.subtotalEth)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cfb28c]">Desconto do lançamento</dt>
              <dd className="text-[#f5f1eb]">(-) {formatEthDisplay(cart.quote.discountEth)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cfb28c]">Taxa de rede</dt>
              <dd className="text-[#f5f1eb]">{formatEthDisplay(cart.quote.networkFeeEth)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#3f2319] pt-3 text-sm">
              <dt className="font-bold text-[#f5f1eb]">Total</dt>
              <dd data-testid="checkout-total" className="font-bold text-[#e89b55]">
                {formatEthDisplay(cart.quote.totalEth)}
              </dd>
            </div>
          </dl>

          {/* Wallet Provider & Simulated Connection */}
          <div className="space-y-3 border-t border-[#3f2319] pt-4">
            <h3 className="text-xs font-bold text-[#f5f1eb]">Carteira e conexão simulada</h3>
            <div className="space-y-2">
              {(
                [
                  { id: 'metamask', label: 'MetaMask' },
                  { id: 'walletconnect', label: 'WalletConnect' },
                  { id: 'coinbase', label: 'Coinbase Wallet' },
                ] as const
              ).map((provider) => (
                <label
                  key={provider.id}
                  className="flex items-center justify-between rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-3 py-2.5 text-xs cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-[#f5f1eb]">
                    <input
                      type="radio"
                      value={provider.id}
                      {...register('walletProvider')}
                      className="accent-[#d28a4c]"
                    />
                    {provider.label}
                  </span>
                  <WalletIcon className="h-3.5 w-3.5 text-[#cfb28c]" />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {walletConnState !== 'connected' ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleWalletConnect('connect')}
                    disabled={walletConnState === 'connecting'}
                  >
                    {walletConnState === 'connecting' ? 'Conectando...' : 'Conectar carteira'}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleWalletConnect('reject')}>
                    Simular recusa
                  </Button>
                </>
              ) : (
                <div className="flex w-full items-center justify-between rounded-[6px] border border-[#4ade80]/40 bg-[#140d0a] px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 text-[#4ade80]">
                    <CheckCircle2 className="h-4 w-4" /> Carteira conectada
                  </span>
                  <button
                    type="button"
                    onClick={() => handleWalletConnect('disconnect')}
                    className="text-[#cfb28c] hover:text-[#f87171] cursor-pointer"
                  >
                    Desconectar
                  </button>
                </div>
              )}
            </div>

            {walletConnState === 'rejected' && (
              <p role="alert" className="flex items-center gap-1.5 text-xs text-[#f87171]">
                <ShieldAlert className="h-4 w-4" /> Conexão recusada pelo usuário na carteira.
              </p>
            )}
          </div>

          {/* Review Checkbox & Outcome Simulator */}
          <div className="space-y-3 border-t border-[#3f2319] pt-4 text-xs">
            <label className="flex items-start gap-2 text-[#cfb28c] cursor-pointer">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#d28a4c]"
              />
              <span>Revisei os itens, a rede selecionada e o valor total em ETH.</span>
            </label>

            <div>
              <label htmlFor="sim-outcome" className="mb-1 block text-[11px] text-[#9a8268]">
                Simulação de pagamento:
              </label>
              <select
                id="sim-outcome"
                value={simulateOutcome}
                onChange={(e) => setSimulateOutcome(e.target.value as typeof simulateOutcome)}
                className="h-8 w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-2 text-xs text-[#cfb28c]"
              >
                <option value="pending_then_confirm">Pendente → Confirmado (Socket.IO)</option>
                <option value="confirm">Confirmar imediatamente</option>
                <option value="decline">Recusar pagamento</option>
                <option value="pending_then_decline">Pendente → Recusado (Socket.IO)</option>
              </select>
            </div>
          </div>

          {submitError && (
            <div role="alert" className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-3 text-xs text-[#f87171]">
              {submitError}
            </div>
          )}

          <Button
            type="submit"
            disabled={!reviewed || createOrder.isPending || Boolean(quoteMismatch)}
            className="w-full"
          >
            {createOrder.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Processando pedido...
              </>
            ) : (
              'Confirmar compra'
            )}
          </Button>
        </aside>
      </form>
    </div>
  );
}
