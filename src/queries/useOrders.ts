import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import type { CreateOrderPayload, Order } from '@/api/contracts';
import { queryClient } from '@/queries/queryClient';
import { useSession } from '@/queries/useAuth';

export function useOrders() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useQuery({
    queryKey: ['orders', userId],
    queryFn: async () => {
      const { data } = await apiClient.get<{ orders: Order[] }>('/orders');
      return data.orders;
    },
    enabled: Boolean(userId),
  });
}

export function useOrderDetail(orderId: string) {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useQuery({
    queryKey: ['order', userId, orderId],
    queryFn: async () => {
      const { data } = await apiClient.get<{ order: Order }>(`/orders/${orderId}`);
      return data.order;
    },
    enabled: Boolean(userId && orderId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'pending' ? 1200 : false;
    },
  });
}

export function useCreateOrder() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  return useMutation({
    mutationFn: async ({ payload, idempotencyKey }: { payload: CreateOrderPayload; idempotencyKey: string }) => {
      const { data } = await apiClient.post<{ order: Order }>('/orders', payload, {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      });
      return data.order;
    },
    onSuccess: (order) => {
      if (userId) {
        queryClient.setQueryData(['order', userId, order.id], order);
        void queryClient.invalidateQueries({ queryKey: ['orders', userId] });
      }
      if (order.status === 'confirmed') {
        void queryClient.invalidateQueries({ queryKey: ['cart'] });
        void queryClient.invalidateQueries({ queryKey: ['nfts'] });
      }
    },
  });
}
