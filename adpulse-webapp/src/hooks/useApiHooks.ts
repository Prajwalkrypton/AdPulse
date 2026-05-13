import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import { api } from "../lib/api";

const STORE_ID = "00000000-0000-0000-0000-000000000000";

// Helper: resolve token once and pass it to the API call.
// All data queries are gated on isSignedIn so they never fire with a null token.

export function useCampaigns(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["campaigns", storeId],
    queryFn: async () => api.getCampaigns(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 30_000,
  });
}

export function useCreateCampaign() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => api.createCampaign(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["campaigns"] }),
  });
}

export function useCreateVariant() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaignId, data }: { campaignId: string; data: any }) =>
      api.createVariant(campaignId, data, await getToken()),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      qc.invalidateQueries({ queryKey: ["campaign", variables.campaignId] });
    },
  });
}

export function useGenerateAds() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: any) => api.generateAds(data, await getToken()),
  });
}

export function useVoiceover() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { script: string; voice?: string; speaking_rate?: number }) =>
      api.generateVoiceover(data, await getToken()),
  });
}

export function useAnalytics(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["analytics", storeId],
    queryFn: async () => api.getAnalytics(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 30_000,
  });
}

export function useProducts(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["products", storeId],
    queryFn: async () => api.getProducts(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 60_000,
  });
}

export function useCreateProduct() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => api.createProduct(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useRecommendations(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["recommendations", storeId],
    queryFn: async () => api.getRecommendations(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 120_000,
  });
}

export function useCrmContacts(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["crm", storeId],
    queryFn: async () => api.getCrmContacts(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 30_000,
  });
}

export function usePipelines(storeId = STORE_ID) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["pipelines", storeId],
    queryFn: async () => api.getPipelines(storeId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 10_000,
    refetchInterval: 10_000,
  });
}

export function useGalleryAds() {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["gallery-ads"],
    queryFn: async () => api.getGalleryAds(await getToken()),
    enabled: isSignedIn === true,
    staleTime: 30_000,
  });
}

export function useCreateSubscription() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { plan: string; user_id: string }) =>
      api.createSubscription(data, await getToken()),
    onSuccess: (_data, variables) => {
      if (variables?.user_id) qc.invalidateQueries({ queryKey: ["subscription", variables.user_id] });
    },
  });
}

export function useSubscriptionStatus(userId: string | undefined) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["subscription", userId],
    queryFn: async () => api.getSubscriptionStatus(userId!, await getToken()),
    enabled: isSignedIn === true && !!userId,
    staleTime: 60_000,
  });
}

export function useSystemHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => api.getSystemHealth(),
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useDiscoverTrends(industry: string, niche: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["trends", industry, niche],
    queryFn: async () => api.discoverTrends(industry, niche, await getToken()),
    enabled: isSignedIn === true && !!industry && !!niche,
    staleTime: 300_000,
  });
}

export function useBoilerplates(industry: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["boilerplates", industry],
    queryFn: async () => api.getTemplates(industry, await getToken()),
    enabled: isSignedIn === true && !!industry,
    staleTime: 600_000,
  });
}

export function useSuggestStrategy() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: any) => api.suggestStrategy(data, await getToken()),
  });
}

export function useRefineVoice() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: any) => api.refineVoice(data, await getToken()),
  });
}
