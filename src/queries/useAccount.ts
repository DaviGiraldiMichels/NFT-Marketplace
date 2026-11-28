import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient, ApiClientError } from '@/api/client';
import type { NftItem, SessionResponse, User, Wallet } from '@/api/contracts';
import { queryClient } from '@/queries/queryClient';
import { SESSION_QUERY_KEY, useSession } from '@/queries/useAuth';

interface FavoritesResponse {
  ids: string[];
  items: NftItem[];
}

export function useFavorites() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useQuery({
    queryKey: ['favorites', userId],
    queryFn: async () => {
      const { data } = await apiClient.get<FavoritesResponse>('/favorites');
      return data;
    },
    enabled: Boolean(userId),
  });
}

export function useToggleFavorite() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useMutation({
    mutationFn: async ({ nftId, isFavorite }: { nftId: string; isFavorite: boolean }) => {
      if (isFavorite) {
        const { data } = await apiClient.delete<{ ids: string[] }>(`/favorites/${nftId}`);
        return data;
      }
      const { data } = await apiClient.post<{ ids: string[] }>(`/favorites/${nftId}`);
      return data;
    },
    onMutate: async ({ nftId, isFavorite }) => {
      if (!userId) return { previous: undefined };
      await queryClient.cancelQueries({ queryKey: ['favorites', userId] });
      const previous = queryClient.getQueryData<FavoritesResponse>(['favorites', userId]);
      if (previous) {
        const nextIds = isFavorite
          ? previous.ids.filter((id) => id !== nftId)
          : [...previous.ids, nftId];
        const nextItems = isFavorite
          ? previous.items.filter((item) => item.id !== nftId)
          : previous.items;
        queryClient.setQueryData<FavoritesResponse>(['favorites', userId], {
          ids: nextIds,
          items: nextItems,
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (userId && ctx?.previous) {
        queryClient.setQueryData(['favorites', userId], ctx.previous);
      }
      const msg = err instanceof ApiClientError ? err.message : 'Não foi possível atualizar favorito.';
      toast.error(msg);
    },
    onSuccess: (_data, vars) => {
      toast.success(vars.isFavorite ? 'Removido dos favoritos' : 'Adicionado aos favoritos');
    },
    onSettled: () => {
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: ['favorites', userId] });
      }
    },
  });
}

export function useProfile() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useQuery({
    queryKey: ['profile', userId],
    queryFn: async () => {
      const { data } = await apiClient.get<{ user: User }>('/profile');
      return data.user;
    },
    enabled: Boolean(userId),
  });
}

export function useUpdateProfile() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useMutation({
    mutationFn: async (payload: Partial<User>) => {
      const { data } = await apiClient.patch<{ user: User }>('/profile', payload);
      return data.user;
    },
    onSuccess: (updatedUser) => {
      if (userId) {
        queryClient.setQueryData(['profile', userId], updatedUser);
      }
      queryClient.setQueryData<SessionResponse | null>(SESSION_QUERY_KEY, (old) =>
        old ? { ...old, user: updatedUser } : old,
      );
      toast.success('Perfil atualizado com sucesso');
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) => {
      await apiClient.post('/profile/password', payload);
    },
    onSuccess: () => {
      toast.success('Senha alterada com sucesso');
    },
  });
}

export function useWallets() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useQuery({
    queryKey: ['wallets', userId],
    queryFn: async () => {
      const { data } = await apiClient.get<{ wallets: Wallet[] }>('/wallets');
      return data.wallets;
    },
    enabled: Boolean(userId),
  });
}

export function useSaveWallet() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useMutation({
    mutationFn: async ({ slot, wallet }: { slot: 'primary' | 'secondary'; wallet: Partial<Wallet> }) => {
      const { data } = await apiClient.put<{ wallet: Wallet }>(`/wallets/${slot}`, wallet);
      return data.wallet;
    },
    onSuccess: () => {
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: ['wallets', userId] });
      }
      toast.success('Carteira salva com sucesso');
    },
  });
}
