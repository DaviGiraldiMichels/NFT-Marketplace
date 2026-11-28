import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import type { NftItem, NftListParams, NftListResponse } from '@/api/contracts';

export function useNftCatalog(params: NftListParams) {
  return useQuery({
    queryKey: ['nfts', params],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<NftListResponse>('/nfts', {
        params,
        signal,
      });
      return data;
    },
    placeholderData: keepPreviousData,
  });
}

export function useNftDetail(nftId: string) {
  return useQuery({
    queryKey: ['nft', nftId],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<{ nft: NftItem; related: NftItem[] }>(`/nfts/${nftId}`, {
        signal,
      });
      return data;
    },
    enabled: Boolean(nftId),
  });
}
