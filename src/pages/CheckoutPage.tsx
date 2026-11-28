import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import type { BlockchainNetwork, QuoteSummary } from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton } from '@/components/ui/skeleton';
import { formatEthDisplay, mulEthInt } from '@/lib/eth';
import { useWallets } from '@/queries/useAccount';
import { useSession } from '@/queries/useAuth';
import { useCart } from '@/queries/useCart';
import { useCreateOrder } from '@/queries/useOrders';

const checkoutSchema = z.object({
  collectorName: z.string().min(2, 'Nome de exibição é obrigatório'),
  collectorUsername: z.string().min(3, 'Nome de usuário é obrigatório'),
  network: z.enum(['ethereum', 'polygon', 'solana']),
  profileName: z.string().min(2, 'Nome do perfil é obrigatório'),
  walletAddress: z
    .string()
    .refine(
      (v) => /^0x[a-fA-F0-9]{40}$/.test(v.trim()) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v.trim()),
      'Endereço inválido (use 0x... com 42 caracteres ou Solana)',
    ),
  secondaryAddressOrEns: z.string().optional(),
  walletProvider: z.enum(['walletconnect', 'metamask', 'coinbase']),
  referralCode: z.string().min(1, 'Código de indicação é obrigatório'),
  collectorEmail: z.string().email('E-mail inválido'),
  ensTld: z.enum(['.eth', '.sol', '.matic']),
  ensName: z.string().min(2, 'Nome ENS é obrigatório'),
  collectorNote: z.string().max(240).optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const { data: cart, isLoading: cartLoading, refetch: refetchCart } = useCart();
  const { data: wallets, isLoading: walletsLoading } = useWallets();
  const createOrder = useCreateOrder();

  const [useOtherWallet, setUseOtherWallet] = useState(false);
  const [quoteMismatch, setQuoteMismatch] = useState<QuoteSummary | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const idempotencyKeyRef = useRef<string>(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const lastQuoteHashRef = useRef<string>('');

  const primaryWallet = wallets?.find((w) => w.isPrimary) ?? wallets?.[0];
  const secondaryWallet = wallets?.find((w) => w.slot === 'secondary');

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
      network: 'ethereum',
      profileName: session?.user?.username ?? '',
      walletAddress: '',
      secondaryAddressOrEns: '',
      walletProvider: 'coinbase',
      referralCode: 'KURIO-2026',
      collectorEmail: session?.user?.email ?? '',
      ensTld: '.eth',
      ensName: session?.user?.ensName ?? '',
      collectorNote: '',
    },
  });

  useEffect(() => {
    const activeWallet = useOtherWallet && secondaryWallet ? secondaryWallet : primaryWallet;
    if (session?.user) {
      setValue('collectorName', activeWallet?.displayName || session.user.name);
      setValue('collectorUsername', session.user.username);
      setValue('collectorEmail', activeWallet?.email || session.user.email);
      setValue('profileName', activeWallet?.profileName || session.user.username);
      setValue('ensName', activeWallet?.ensName || session.user.ensName);
      setValue('ensTld', activeWallet?.ensTld || session.user.ensTld);
    }
    if (activeWallet) {
      setValue('network', activeWallet.network);
      setValue('walletAddress', useOtherWallet && !secondaryWallet ? '' : activeWallet.address);
      setValue('secondaryAddressOrEns', activeWallet.secondaryAddressOrEns ?? '');
      setValue('walletProvider', activeWallet.provider);
      setValue('referralCode', activeWallet.referralCode || 'KURIO-2026');
    }
  }, [session?.user, primaryWallet, secondaryWallet, useOtherWallet, setValue]);

  useEffect(() => {
    if (cart?.quote.quoteHash && lastQuoteHashRef.current && lastQuoteHashRef.current !== cart.quote.quoteHash) {
      setQuoteMismatch(cart.quote);
      idempotencyKeyRef.current = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    if (cart?.quote.quoteHash) {
      lastQuoteHashRef.current = cart.quote.quoteHash;
    }
  }, [cart?.quote]);

  const selectedProvider = watch('walletProvider');

  const submitOrder = (values: CheckoutFormValues, acceptedUpdatedQuote = false) => {
    if (!cart || cart.items.length === 0) return;
    if (createOrder.isPending) return;

    const targetWallet = (useOtherWallet && secondaryWallet ? secondaryWallet : primaryWallet) ?? wallets?.[0];
    if (!targetWallet) {
      setSubmitError('Cadastre ao menos uma carteira em Minha Conta antes de finalizar.');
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
          walletId: targetWallet.id,
          network: values.network as BlockchainNetwork,
          walletProvider: values.walletProvider,
          collectorNote: values.collectorNote,
          expectedQuoteHash: cart.quote.quoteHash,
          acceptedUpdatedQuote,
          selectedItemIds: cart.items.map((i) => `${i.nftId}::${i.editionId}`),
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
          <Skeleton className="h-[480px] w-full" />
          <Skeleton className="h-[480px] w-full" />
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

  const activeQuoteMismatch = quoteMismatch ?? (cart.quote.hasPriceOrStockChanges ? cart.quote : null);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-0">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#cfb28c]">
        <Link to="/" className="hover:text-[#e89b55]">
          Início
        </Link>
        <span>/</span>
        <Link to="/cart" className="hover:text-[#e89b55]">
          Mercado
        </Link>
        <span>/</span>
        <span className="text-[#f5f1eb]">Pagamento</span>
      </nav>

      {activeQuoteMismatch && (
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
      )}

      <form
        onSubmit={handleSubmit((vals) => submitOrder(vals, false))}
        className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]"
      >
        {/* Left: Perfil do colecionador */}
        <div className="space-y-5 rounded-[8px] border border-[#3f2319] bg-[#1a100c] p-6">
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
              <SelectField id="network" {...register('network')}>
                <option value="ethereum">Ethereum</option>
                <option value="polygon">Polygon</option>
                <option value="solana">Solana</option>
              </SelectField>
            </div>

            <div>
              <label htmlFor="profileName" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Nome do perfil <span className="text-[#f87171]">*</span>
              </label>
              <Input id="profileName" {...register('profileName')} aria-invalid={Boolean(errors.profileName)} />
              {errors.profileName && <p className="mt-1 text-xs text-[#f87171]">{errors.profileName.message}</p>}
            </div>

            <div>
              <label htmlFor="walletAddress" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Endereço da carteira <span className="text-[#f87171]">*</span>
              </label>
              <Input
                id="walletAddress"
                placeholder="Endereço 0x da carteira"
                {...register('walletAddress')}
                aria-invalid={Boolean(errors.walletAddress)}
              />
              {errors.walletAddress && <p className="mt-1 text-xs text-[#f87171]">{errors.walletAddress.message}</p>}
            </div>

            <div className="sm:pt-5">
              <label htmlFor="secondaryAddressOrEns" className="sr-only">
                ENS ou carteira secundária (opcional)
              </label>
              <Input
                id="secondaryAddressOrEns"
                placeholder="ENS ou carteira secundária (opcional)"
                {...register('secondaryAddressOrEns')}
              />
            </div>

            <div>
              <label htmlFor="walletProvider" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Tipo de carteira <span className="text-[#f87171]">*</span>
              </label>
              <SelectField id="walletProvider" {...register('walletProvider')}>
                <option value="metamask">MetaMask</option>
                <option value="walletconnect">WalletConnect</option>
                <option value="coinbase">Coinbase Wallet</option>
              </SelectField>
            </div>

            <div>
              <label htmlFor="referralCode" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Código de indicação <span className="text-[#f87171]">*</span>
              </label>
              <Input id="referralCode" {...register('referralCode')} aria-invalid={Boolean(errors.referralCode)} />
              {errors.referralCode && <p className="mt-1 text-xs text-[#f87171]">{errors.referralCode.message}</p>}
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

            <div>
              <label htmlFor="ensName" className="mb-1.5 block text-xs text-[#f5f1eb]">
                Nome ENS <span className="text-[#f87171]">*</span>
              </label>
              <div className="grid grid-cols-[96px_1fr] gap-2">
                <SelectField aria-label="Sufixo ENS" {...register('ensTld')}>
                  <option value=".eth">.eth</option>
                  <option value=".sol">.sol</option>
                  <option value=".matic">.matic</option>
                </SelectField>
                <Input id="ensName" {...register('ensName')} aria-invalid={Boolean(errors.ensName)} />
              </div>
              {errors.ensName && <p className="mt-1 text-xs text-[#f87171]">{errors.ensName.message}</p>}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#f5f1eb] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={useOtherWallet}
              onChange={(e) => setUseOtherWallet(e.target.checked)}
              className="h-4 w-4 accent-[#d28a4c]"
            />
            Usar outra carteira?
          </label>

          <div>
            <label htmlFor="collectorNote" className="mb-1.5 block text-xs text-[#f5f1eb]">
              Observação do colecionador (opcional)
            </label>
            <textarea
              id="collectorNote"
              rows={4}
              {...register('collectorNote')}
              className="w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] p-3 text-sm text-[#f5f1eb] placeholder:text-[#9a8268]"
            />
          </div>
        </div>

        {/* Right: Seus NFTs + Carteira e rede */}
        <aside className="space-y-5 rounded-[8px] border border-[#3f2319] bg-[#241612] p-6 h-fit">
          <div>
            <h2 className="text-base font-bold text-[#f5f1eb]">Seus NFTs</h2>
            <div className="mt-3 flex items-center justify-between border-b border-[#3f2319] pb-2 text-xs font-bold text-[#f5f1eb]">
              <span>NFTs</span>
              <span>Subtotal</span>
            </div>
          </div>

          <div className="space-y-3">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-[6px] bg-[#1a100c] p-2.5 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={item.imageUrl} alt={item.title} className="h-11 w-11 rounded-[6px] object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#f5f1eb]">{item.title}</p>
                    <p className="text-[#cfb28c]">ID do token: {item.tokenId}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[#cfb28c]">(x {item.quantity})</span>
                  <span className="font-bold text-[#e89b55]">
                    {formatEthDisplay(mulEthInt(item.unitPriceEth, item.quantity))}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-[#cfb28c]">
            Tem um código promocional?{' '}
            <Link to="/cart" className="text-[#e89b55] hover:underline">
              Aplique aqui
            </Link>
          </p>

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
              <dd className="text-right">
                <span className="block text-[#f5f1eb]">{formatEthDisplay(cart.quote.networkFeeEth)}</span>
                <span className="text-[10px] text-[#e89b55]">Taxa estimada</span>
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#3f2319] pt-3 text-sm">
              <dt className="font-bold text-[#f5f1eb]">Total</dt>
              <dd data-testid="checkout-total" className="font-bold text-[#e89b55]">
                {formatEthDisplay(cart.quote.totalEth)}
              </dd>
            </div>
          </dl>

          <div className="space-y-3 border-t border-[#3f2319] pt-4">
            <h3 className="text-center text-sm font-bold text-[#f5f1eb]">Carteira e rede</h3>
            <div className="space-y-2.5">
              <label
                className={`flex items-center gap-3 rounded-[6px] border px-3.5 py-3 text-xs cursor-pointer ${
                  selectedProvider === 'walletconnect'
                    ? 'border-[#e89b55] bg-[#1a100c]'
                    : 'border-[#3f2319] bg-[#1a100c]'
                }`}
              >
                <input
                  type="radio"
                  value="walletconnect"
                  {...register('walletProvider')}
                  className="accent-[#d28a4c]"
                />
                <span className="rounded bg-[#38220f] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#cfb28c]">
                  METAMASK • WALLETCONNECT • COINBASE
                </span>
              </label>

              <label
                className={`flex items-center gap-3 rounded-[6px] border px-3.5 py-3 text-xs cursor-pointer ${
                  selectedProvider === 'metamask'
                    ? 'border-[#e89b55] bg-[#1a100c]'
                    : 'border-[#3f2319] bg-[#1a100c]'
                }`}
              >
                <input type="radio" value="metamask" {...register('walletProvider')} className="accent-[#d28a4c]" />
                <span className="font-medium text-[#f5f1eb]">MetaMask</span>
              </label>

              <label
                className={`flex items-center gap-3 rounded-[6px] border px-3.5 py-3 text-xs cursor-pointer ${
                  selectedProvider === 'coinbase'
                    ? 'border-[#e89b55] bg-[#1a100c]'
                    : 'border-[#3f2319] bg-[#1a100c]'
                }`}
              >
                <input type="radio" value="coinbase" {...register('walletProvider')} className="accent-[#d28a4c]" />
                <span className="font-medium text-[#f5f1eb]">Coinbase Wallet</span>
              </label>
            </div>
          </div>

          {submitError && (
            <div role="alert" className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-3 text-xs text-[#f87171]">
              {submitError}
            </div>
          )}

          <Button type="submit" disabled={createOrder.isPending || Boolean(activeQuoteMismatch)} className="w-full">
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
