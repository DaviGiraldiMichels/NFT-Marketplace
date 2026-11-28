import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient, getStoredToken, setStoredToken } from '@/api/client';
import type { AuthResponse, SessionResponse } from '@/api/contracts';
import { clearPrivateUserCache, queryClient } from '@/queries/queryClient';
import { socketManager } from '@/realtime/socketManager';

export const SESSION_QUERY_KEY = ['session'] as const;

export function useSession() {
  return useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => {
      const token = getStoredToken();
      if (!token) return null;
      const { data } = await apiClient.get<SessionResponse>('/auth/session');
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: async (payload: { email: string; password: string }) => {
      const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
      return data;
    },
    onSuccess: (data) => {
      clearPrivateUserCache();
      setStoredToken(data.token);
      queryClient.setQueryData<SessionResponse>(SESSION_QUERY_KEY, {
        user: data.user,
        expiresAt: data.expiresAt,
      });
      socketManager.setUser(data.user.id);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      void queryClient.invalidateQueries({ queryKey: ['favorites', data.user.id] });
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (payload: { name: string; email: string; username: string; password: string }) => {
      const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
      return data;
    },
    onSuccess: (data) => {
      clearPrivateUserCache();
      setStoredToken(data.token);
      queryClient.setQueryData<SessionResponse>(SESSION_QUERY_KEY, {
        user: data.user,
        expiresAt: data.expiresAt,
      });
      socketManager.setUser(data.user.id);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/auth/logout');
    },
    onSettled: () => {
      setStoredToken(null);
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      clearPrivateUserCache();
      socketManager.setUser(null);
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}
