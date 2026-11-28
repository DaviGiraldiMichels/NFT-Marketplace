import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import { AccountLayout } from '@/components/layout/AccountLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useChangePassword, useProfile, useUpdateProfile } from '@/queries/useAccount';

const AVATAR_PRESETS = [
  '/assets/nfts/emerald-ape.webp',
  '/assets/nfts/sage-nomad.webp',
  '/assets/nfts/neon-vessel.webp',
  '/assets/nfts/golden-beat.webp',
];

const profileSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  username: z.string().min(3, 'Usuário deve ter pelo menos 3 caracteres'),
  email: z.string().email('E-mail inválido'),
  ensName: z.string().min(2, 'Nome ENS obrigatório'),
  ensTld: z.enum(['.eth', '.sol', '.matic']),
  walletAlias: z.string().min(2, 'Apelido da carteira obrigatório'),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual'),
    newPassword: z.string().min(6, 'Nova senha deve ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(6, 'Confirme a nova senha'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'As senhas não conferem',
    path: ['confirmPassword'],
  });

export function ProfilePage() {
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showPw, setShowPw] = useState(false);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
  });

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
  });

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        name: profile.name,
        username: profile.username,
        email: profile.email,
        ensName: profile.ensName,
        ensTld: profile.ensTld,
        walletAlias: profile.walletAlias,
      });
      setAvatarUrl(profile.avatarUrl);
    }
  }, [profile, profileForm]);

  const onSaveProfile = (values: z.infer<typeof profileSchema>) => {
    updateProfile.mutate(
      { ...values, avatarUrl },
      {
        onError: (err) => {
          if (err instanceof ApiClientError && err.fieldErrors) {
            for (const [k, msg] of Object.entries(err.fieldErrors)) {
              if (k === 'name' || k === 'username' || k === 'email') {
                profileForm.setError(k, { message: msg });
              }
            }
          }
        },
      },
    );
  };

  const onSavePassword = (values: z.infer<typeof passwordSchema>) => {
    changePassword.mutate(values, {
      onSuccess: () => {
        passwordForm.reset();
      },
      onError: (err) => {
        if (err instanceof ApiClientError && err.fieldErrors) {
          for (const [k, msg] of Object.entries(err.fieldErrors)) {
            if (k === 'currentPassword' || k === 'newPassword' || k === 'confirmPassword') {
              passwordForm.setError(k, { message: msg });
            }
          }
        }
      },
    });
  };

  return (
    <AccountLayout>
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="space-y-10">
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-6">
            <h1 className="text-lg font-bold text-[#f5f1eb]">Perfil do colecionador</h1>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Nome de exibição <span className="text-[#f87171]">*</span>
                </label>
                <Input
                  id="prof-name"
                  {...profileForm.register('name')}
                  aria-invalid={Boolean(profileForm.formState.errors.name)}
                />
                {profileForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-[#f87171]">{profileForm.formState.errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="prof-username" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Nome de usuário <span className="text-[#f87171]">*</span>
                </label>
                <Input
                  id="prof-username"
                  {...profileForm.register('username')}
                  aria-invalid={Boolean(profileForm.formState.errors.username)}
                />
                {profileForm.formState.errors.username && (
                  <p className="mt-1 text-xs text-[#f87171]">{profileForm.formState.errors.username.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="prof-email" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  E-mail <span className="text-[#f87171]">*</span>
                </label>
                <Input
                  id="prof-email"
                  type="email"
                  {...profileForm.register('email')}
                  aria-invalid={Boolean(profileForm.formState.errors.email)}
                />
                {profileForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#f87171]">{profileForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="prof-ens" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Nome ENS <span className="text-[#f87171]">*</span>
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label="Sufixo ENS"
                    {...profileForm.register('ensTld')}
                    className="h-10 rounded-[6px] border border-[#3f2319] bg-[#1a100c] px-2 text-xs text-[#f5f1eb]"
                  >
                    <option value=".eth">.eth</option>
                    <option value=".sol">.sol</option>
                    <option value=".matic">.matic</option>
                  </select>
                  <Input id="prof-ens" {...profileForm.register('ensName')} />
                </div>
              </div>

              <div>
                <label htmlFor="prof-alias" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Apelido da carteira <span className="text-[#f87171]">*</span>
                </label>
                <Input id="prof-alias" {...profileForm.register('walletAlias')} />
              </div>

              <div>
                <span className="mb-1.5 block text-xs text-[#f5f1eb]">Avatar</span>
                <div className="flex items-center gap-3">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Avatar do colecionador"
                      className="h-10 w-10 rounded-full border border-[#3f2319] object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#3f2319] bg-[#241612] text-xs text-[#cfb28c]">
                      ?
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const nextIdx = (avatarIdx + 1) % AVATAR_PRESETS.length;
                      setAvatarIdx(nextIdx);
                      setAvatarUrl(AVATAR_PRESETS[nextIdx]);
                    }}
                  >
                    Alterar
                  </Button>
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="text-xs text-[#cfb28c] hover:text-[#f87171] cursor-pointer"
                  >
                    Remover
                  </button>
                </div>
              </div>
            </div>

            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Salvando...' : 'Salvar perfil'}
            </Button>
          </form>

          <form onSubmit={passwordForm.handleSubmit(onSavePassword)} className="space-y-4 border-t border-[#3f2319] pt-8">
            <h2 className="text-base font-bold text-[#f5f1eb]">Alterar senha</h2>

            <div className="max-w-md space-y-4">
              <div>
                <label htmlFor="pw-current" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Senha atual
                </label>
                <div className="relative">
                  <Input
                    id="pw-current"
                    type={showPw ? 'text' : 'password'}
                    {...passwordForm.register('currentPassword')}
                    aria-invalid={Boolean(passwordForm.formState.errors.currentPassword)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label="Alternar visibilidade da senha"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#cfb28c] cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {passwordForm.formState.errors.currentPassword && (
                  <p className="mt-1 text-xs text-[#f87171]">
                    {passwordForm.formState.errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pw-new" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Nova senha
                </label>
                <Input
                  id="pw-new"
                  type={showPw ? 'text' : 'password'}
                  {...passwordForm.register('newPassword')}
                  aria-invalid={Boolean(passwordForm.formState.errors.newPassword)}
                />
                {passwordForm.formState.errors.newPassword && (
                  <p className="mt-1 text-xs text-[#f87171]">{passwordForm.formState.errors.newPassword.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="pw-confirm" className="mb-1.5 block text-xs text-[#f5f1eb]">
                  Confirmar nova senha
                </label>
                <Input
                  id="pw-confirm"
                  type={showPw ? 'text' : 'password'}
                  {...passwordForm.register('confirmPassword')}
                  aria-invalid={Boolean(passwordForm.formState.errors.confirmPassword)}
                />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#f87171]">
                    {passwordForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={changePassword.isPending}>
                {changePassword.isPending ? 'Salvando...' : 'Salvar'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </AccountLayout>
  );
}
