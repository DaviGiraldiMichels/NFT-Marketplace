import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient, ApiClientError } from '@/api/client';
import type { CartResponse } from '@/api/contracts';
import { queryClient } from '@/queries/queryClient';
import { useSession } from '@/queries/useAuth';

export function useCart() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useQuery({
    queryKey: ['cart', ownerKey],
    queryFn: async () => {
      const { data } = await apiClient.get<CartResponse>('/cart');
      return data;
    },
  });
}

export function useAddToCart() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useMutation({
    mutationFn: async (payload: { nftId: string; editionId?: string; quantity?: number }) => {
      const { data } = await apiClient.post<CartResponse>('/cart/items', payload);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart', ownerKey], data);
      toast.success('NFT adicionado ao carrinho');
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Não foi possível adicionar ao carrinho.';
      toast.error(msg);
    },
  });
}

export function useUpdateCartItem() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      const { data } = await apiClient.patch<CartResponse>(
        `/cart/items/${encodeURIComponent(itemId)}`,
        { quantity },
      );
      return data;
    },
    onMutate: async ({ itemId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: ['cart', ownerKey] });
      const previous = queryClient.getQueryData<CartResponse>(['cart', ownerKey]);
      if (previous) {
        const updatedItems =
          quantity <= 0
            ? previous.items.filter((i) => i.id !== itemId)
            : previous.items.map((i) => (i.id === itemId ? { ...i, quantity } : i));
        queryClient.setQueryData<CartResponse>(['cart', ownerKey], {
          ...previous,
          items: updatedItems,
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(['cart', ownerKey], ctx.previous);
      }
      const msg = err instanceof ApiClientError ? err.message : 'Não foi possível atualizar a quantidade.';
      toast.error(msg);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart', ownerKey], data);
    },
  });
}

export function useRemoveCartItem() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useMutation({
    mutationFn: async (itemId: string) => {
      const { data } = await apiClient.delete<CartResponse>(`/cart/items/${encodeURIComponent(itemId)}`);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart', ownerKey], data);
      toast.info('Item removido do carrinho');
    },
  });
}

export function useApplyCoupon() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useMutation({
    mutationFn: async (code: string) => {
      const { data } = await apiClient.post<CartResponse>('/cart/coupon', { code });
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart', ownerKey], data);
      toast.success('Cupom aplicado com sucesso');
    },
  });
}

export function useRemoveCoupon() {
  const { data: session } = useSession();
  const ownerKey = session?.user?.id ?? 'guest';

  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete<CartResponse>('/cart/coupon');
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart', ownerKey], data);
      toast.info('Cupom removido');
    },
  });
}
