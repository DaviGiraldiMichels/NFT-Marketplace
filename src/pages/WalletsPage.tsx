import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import type { Wallet } from '@/api/contracts';
import { AccountLayout } from '@/components/layout/AccountLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useSaveWallet, useWallets } from '@/queries/useAccount';

const walletSchema = z.object({
  displayName: z.string().min(2, 'Nome de exibição obrigatório'),
  label: z.string().min(2, 'Apelido da carteira obrigatório'),
  network: z.enum(['ethereum', 'polygon', 'solana']),
  profileName: z.string().min(2, 'Nome do perfil obrigatório'),
  address: z
    .string()
    .refine(
      (v) => /^0x[a-fA-F0-9]{40}$/.test(v.trim()) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v.trim()),
      'Endereço inválido (use 0x... com 42 caracteres ou Solana)',
    ),
  secondaryAddressOrEns: z.string().optional(),
  provider: z.enum(['metamask', 'walletconnect', 'coinbase']),
  referralCode: z.string().optional(),
  email: z.string().email('E-mail inválido'),
  ensName: z.string().min(2, 'Nome ENS obrigatório'),
  ensTld: z.enum(['.eth', '.sol', '.matic']),
});

type WalletFormValues = z.infer<typeof walletSchema>;

function WalletSlotForm({
  slot,
  title,
  initialWallet,
}: {
  slot: 'primary' | 'secondary';
  title: string;
  initialWallet?: Wallet;
}) {
  const saveWallet = useSaveWallet();

  const form = useForm<WalletFormValues>({
    resolver: zodResolver(walletSchema),
    defaultValues: {
      displayName: initialWallet?.displayName ?? '',
      label: initialWallet?.label ?? '',
      network: initialWallet?.network ?? 'ethereum',
      profileName: initialWallet?.profileName ?? '',
      address: initialWallet?.address ?? '',
      secondaryAddressOrEns: initialWallet?.secondaryAddressOrEns ?? '',
      provider: initialWallet?.provider ?? 'metamask',
      referralCode: initialWallet?.referralCode ?? '',
      email: initialWallet?.email ?? '',
      ensName: initialWallet?.ensName ?? '',
      ensTld: initialWallet?.ensTld ?? '.eth',
    },
  });

  useEffect(() => {
    if (initialWallet) {
      form.reset({
        displayName: initialWallet.displayName,
        label: initialWallet.label,
        network: initialWallet.network,
        profileName: initialWallet.profileName,
        address: initialWallet.address,
        secondaryAddressOrEns: initialWallet.secondaryAddressOrEns ?? '',
        provider: initialWallet.provider,
        referralCode: initialWallet.referralCode ?? '',
        email: initialWallet.email,
        ensName: initialWallet.ensName,
        ensTld: initialWallet.ensTld,
      });
    }
  }, [initialWallet, form]);

  const onSubmit = (values: WalletFormValues) => {
    saveWallet.mutate(
      { slot, wallet: values },
      {
        onError: (err) => {
          if (err instanceof ApiClientError && err.fieldErrors) {
            for (const [k, msg] of Object.entries(err.fieldErrors)) {
              form.setError(k as keyof WalletFormValues, { message: msg });
            }
          }
        },
      },
    );
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <h2 className="text-base font-bold text-[#f5f1eb]">{title}</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${slot}-displayName`} className="mb-1 block text-xs text-[#f5f1eb]">
            Nome de exibição <span className="text-[#f87171]">*</span>
          </label>
          <Input id={`${slot}-displayName`} {...form.register('displayName')} />
          {form.formState.errors.displayName && (
            <p className="mt-1 text-xs text-[#f87171]">{form.formState.errors.displayName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${slot}-label`} className="mb-1 block text-xs text-[#f5f1eb]">
            Apelido da carteira <span className="text-[#f87171]">*</span>
          </label>
          <Input id={`${slot}-label`} {...form.register('label')} />
          {form.formState.errors.label && (
            <p className="mt-1 text-xs text-[#f87171]">{form.formState.errors.label.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${slot}-network`} className="mb-1 block text-xs text-[#f5f1eb]">
            Rede <span className="text-[#f87171]">*</span>
          </label>
          <select
            id={`${slot}-network`}
            {...form.register('network')}
            className="h-10 w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-3 text-sm text-[#f5f1eb]"
          >
            <option value="ethereum">Ethereum</option>
            <option value="polygon">Polygon</option>
            <option value="solana">Solana</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${slot}-profileName`} className="mb-1 block text-xs text-[#f5f1eb]">
            Nome do perfil <span className="text-[#f87171]">*</span>
          </label>
          <Input id={`${slot}-profileName`} {...form.register('profileName')} />
          {form.formState.errors.profileName && (
            <p className="mt-1 text-xs text-[#f87171]">{form.formState.errors.profileName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${slot}-address`} className="mb-1 block text-xs text-[#f5f1eb]">
            Endereço da carteira <span className="text-[#f87171]">*</span>
          </label>
          <Input
            id={`${slot}-address`}
            placeholder="Endereço 0x da carteira"
            {...form.register('address')}
            aria-invalid={Boolean(form.formState.errors.address)}
          />
          {form.formState.errors.address && (
            <p className="mt-1 text-xs text-[#f87171]">{form.formState.errors.address.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${slot}-secondary`} className="mb-1 block text-xs text-[#f5f1eb]">
            ENS ou carteira secundária (opcional)
          </label>
          <Input id={`${slot}-secondary`} placeholder="Ex.: colecionador.eth" {...form.register('secondaryAddressOrEns')} />
        </div>

        <div>
          <label htmlFor={`${slot}-provider`} className="mb-1 block text-xs text-[#f5f1eb]">
            Tipo de carteira <span className="text-[#f87171]">*</span>
          </label>
          <select
            id={`${slot}-provider`}
            {...form.register('provider')}
            className="h-10 w-full rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-3 text-sm text-[#f5f1eb]"
          >
            <option value="metamask">MetaMask</option>
            <option value="walletconnect">WalletConnect</option>
            <option value="coinbase">Coinbase Wallet</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${slot}-referral`} className="mb-1 block text-xs text-[#f5f1eb]">
            Código de indicação
          </label>
          <Input id={`${slot}-referral`} {...form.register('referralCode')} />
        </div>

        <div>
          <label htmlFor={`${slot}-email`} className="mb-1 block text-xs text-[#f5f1eb]">
            E-mail <span className="text-[#f87171]">*</span>
          </label>
          <Input id={`${slot}-email`} type="email" {...form.register('email')} />
          {form.formState.errors.email && (
            <p className="mt-1 text-xs text-[#f87171]">{form.formState.errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${slot}-ensName`} className="mb-1 block text-xs text-[#f5f1eb]">
            Nome ENS <span className="text-[#f87171]">*</span>
          </label>
          <div className="flex gap-2">
            <select
              aria-label="TLD ENS"
              {...form.register('ensTld')}
              className="h-10 rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-2 text-xs text-[#f5f1eb]"
            >
              <option value=".eth">.eth</option>
              <option value=".sol">.sol</option>
              <option value=".matic">.matic</option>
            </select>
            <Input id={`${slot}-ensName`} {...form.register('ensName')} />
          </div>
        </div>
      </div>

      <Button type="submit" disabled={saveWallet.isPending}>
        {saveWallet.isPending ? 'Salvando...' : 'Salvar carteira'}
      </Button>
    </form>
  );
}

export function WalletsPage() {
  const { data: wallets, isLoading } = useWallets();
  const [showSecondary, setShowSecondary] = useState(true);

  const primary = wallets?.find((w) => w.slot === 'primary');
  const secondary = wallets?.find((w) => w.slot === 'secondary');

  return (
    <AccountLayout>
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="space-y-10">
          <div>
            <h1 className="text-lg font-bold text-[#f5f1eb]">Carteiras</h1>
            <p className="mt-1 text-xs text-[#cfb28c]">
              Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.
            </p>
          </div>

          <WalletSlotForm slot="primary" title="Carteira principal" initialWallet={primary} />

          <div className="border-t border-[#3f2319] pt-8 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#f5f1eb]">Carteira secundária</h2>
                {!secondary && !showSecondary && (
                  <p className="text-xs text-[#cfb28c]">Você ainda não adicionou uma carteira secundária.</p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSecondary((v) => !v)}
              >
                {showSecondary ? 'Ocultar' : 'Adicionar'}
              </Button>
            </div>

            {showSecondary && (
              <WalletSlotForm slot="secondary" title="Dados da carteira secundária" initialWallet={secondary} />
            )}
          </div>
        </div>
      )}
    </AccountLayout>
  );
}
