import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

const DUMMY_STORE_ID = "00000000-0000-0000-0000-000000000000";

export function useCampaigns(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["campaigns", storeId],
    queryFn: () => api.getCampaigns(storeId),
    staleTime: 30_000,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.createCampaign(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["campaigns"] }),
  });
}

export function useGenerateAds() {
  return useMutation({
    mutationFn: (data: any) => api.generateAds(data),
  });
}

export function useAnalytics(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["analytics", storeId],
    queryFn: () => api.getAnalytics(storeId),
    staleTime: 30_000,
  });
}

export function useProducts(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["products", storeId],
    queryFn: () => api.getProducts(storeId),
    staleTime: 60_000,
  });
}

export function useRecommendations(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["recommendations", storeId],
    queryFn: () => api.getRecommendations(storeId),
    staleTime: 120_000,
  });
}

export function useCrmContacts(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["crm", storeId],
    queryFn: () => api.getCrmContacts(storeId),
    staleTime: 30_000,
  });
}

export function usePipelines(storeId: string = DUMMY_STORE_ID) {
  return useQuery({
    queryKey: ["pipelines", storeId],
    queryFn: () => api.getPipelines(storeId),
    staleTime: 10_000,
    refetchInterval: 10_000,
  });
}

export function useCreateSubscription() {
  return useMutation({
    mutationFn: (data: { plan: string; user_id: string }) => api.createSubscription(data),
  });
}

export function useSubscriptionStatus(userId: string | undefined) {
  return useQuery({
    queryKey: ["subscription", userId],
    queryFn: () => api.getSubscriptionStatus(userId!),
    enabled: !!userId,
    staleTime: 60_000,
  });
}
