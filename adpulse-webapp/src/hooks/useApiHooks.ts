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
    staleTime: 60_000,
    gcTime:    5 * 60_000,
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
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => api.generateAds(data, await getToken()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["gallery-ads"] });
      qc.invalidateQueries({ queryKey: ["gallery-items"] });
    },
  });
}

export function useVoiceover() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { script: string; voice?: string; speaking_rate?: number }) =>
      api.generateVoiceover(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gallery-items"] }),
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

// ── Phase 1: Knowledge Base / Ingestion hooks ────────────────────────────────

export function useDocuments(storeId = STORE_ID, productId?: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["documents", storeId, productId],
    queryFn: async () => api.listDocuments(storeId, productId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 20_000,
  });
}

export function useUploadDocuments() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => api.uploadDocuments(formData, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
}

export function useIngestText() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { text: string; doc_type: string; store_id: string; product_id?: string; title?: string }) =>
      api.ingestText(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
}

export function useDeleteDocument() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (docId: string) => api.deleteDocument(docId, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
}

// ── Market Templates ─────────────────────────────────────────────────────────

export function useGenerateTemplates() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { market_id: string; brief: string; num_variants?: number }) =>
      api.generateTemplates(data, await getToken()),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["templates", variables.market_id] });
    },
  });
}

export function useAnalyzeBrief() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { brief: string }) =>
      api.analyzeBrief(data, await getToken()),
  });
}

export function useTemplates(marketId: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["templates", marketId],
    queryFn: async () => api.listTemplates(marketId, await getToken()),
    enabled: isSignedIn === true && !!marketId,
    staleTime: 60_000,
  });
}

export function useMarketContextManifest(marketId: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["market-context", marketId],
    queryFn: async () => api.getMarketContextManifest(marketId, await getToken()),
    enabled: isSignedIn === true && !!marketId,
    staleTime: 30_000,
  });
}

// ── Workflow Sessions ─────────────────────────────────────────────────────────

export function useCreateWorkflowSession() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { market_id: string; user_id?: string }) =>
      api.createWorkflowSession(data, await getToken()),
  });
}

export function useWorkflowSession(sessionId: string | null) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["workflow-session", sessionId],
    queryFn: async () => api.getWorkflowSession(sessionId!, await getToken()),
    enabled: isSignedIn === true && !!sessionId,
    staleTime: 5_000,
    refetchInterval: 10_000,
  });
}

export function useAdvanceWorkflowStep(sessionId: string | null) {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { step: string; step_data?: Record<string, any> }) =>
      api.advanceWorkflowStep(sessionId!, data, await getToken()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workflow-session", sessionId] });
    },
  });
}

export function useIngestUrl() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { url: string; doc_type: string; store_id: string; product_id?: string; title?: string }) =>
      api.ingestUrl(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });
}

// ── Gallery (AI image gen + canvas) ──────────────────────────────────────────

export function useGalleryItems(marketId?: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["gallery-items", marketId],
    queryFn: async () => api.getGalleryItems(marketId, await getToken()),
    enabled: isSignedIn === true,
    staleTime: 20_000,
  });
}

export function useGenerateGalleryImage() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { market_id: string; brief: string; headline?: string; template_id?: string; label?: string; tags?: string[] }) =>
      api.generateGalleryImage(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gallery-items"] }),
  });
}

export function useSaveCanvasToGallery() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { market_id: string; base64_image: string; headline?: string; label?: string; tags?: string[] }) =>
      api.saveCanvasToGallery(data, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gallery-items"] }),
  });
}

export function useDeleteGalleryItem() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) => api.deleteGalleryItem(itemId, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gallery-items"] }),
  });
}

// ── Social Accounts ───────────────────────────────────────────────────────────

export function useSocialAccounts(userId: string | undefined) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["social-accounts", userId],
    queryFn: async () => api.getSocialAccounts(userId!, await getToken()),
    enabled: isSignedIn === true && !!userId,
    staleTime: 30_000,
  });
}

export function useUnlinkSocialAccount() {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (accountId: string) => api.unlinkSocialAccount(accountId, await getToken()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["social-accounts"] }),
  });
}

export function useTwitterAuthUrl() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async ({ storeId, userId, returnTo }: { storeId: string; userId: string; returnTo?: string }) =>
      api.getTwitterAuthUrl(storeId, userId, returnTo, await getToken()),
  });
}

export function usePublishAdToSocial() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (adId: string) => api.publishAdToSocial({ ad_id: adId }, await getToken()),
  });
}

// ── Boilerplate Engine hooks ──────────────────────────────────────────────────

export function useDiscoverTrends(industry: string, niche: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["trends", industry, niche],
    queryFn: async () => api.discoverTrends(industry, niche, await getToken()),
    enabled: isSignedIn === true && !!industry && !!niche,
    staleTime: 120_000,
  });
}

export function useBoilerplates(industry: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["boilerplates", industry],
    queryFn: async () => api.getTemplates(industry, await getToken()),
    enabled: isSignedIn === true && !!industry,
    staleTime: 120_000,
  });
}

// ── AI Assistant hooks ────────────────────────────────────────────────────────

export function useSuggestStrategy() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { product_name: string; category: string; niche?: string }) =>
      api.suggestStrategy(data, await getToken()),
  });
}

export function useRefineVoice() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { raw_voice: string }) =>
      api.refineVoice(data, await getToken()),
  });
}

// ── Phase 2: KG Product Context hook ─────────────────────────────────────────

export function useProductContext(productId?: string, storeId = STORE_ID, query?: string) {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["product-context", productId, storeId, query],
    queryFn: async () => api.getProductContext(productId!, storeId, query, await getToken()),
    enabled: isSignedIn === true && !!productId,
    staleTime: 60_000,
  });
}

// ── Pipeline status ──────────────────────────────────────────────────────────

export function usePipelineEvents() {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["pipeline-events"],
    queryFn: async () => api.getPipelineEvents(await getToken()),
    enabled: isSignedIn === true,
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: false,
  });
}

export function usePipelineStatus() {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["pipeline-status"],
    queryFn: async () => api.getPipelineStatus(await getToken()),
    enabled: isSignedIn === true,
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useJourneyEvents() {
  const { getToken, isSignedIn } = useAuth();
  return useQuery({
    queryKey: ["journey-events"],
    queryFn: async () => api.getJourneyEvents(await getToken()),
    enabled: isSignedIn === true,
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: false,
  });
}

// ── Boilerplate URL Generator ─────────────────────────────────────────────────

export function useGenerateFromUrl() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { url: string; prompt: string; market_id?: string }) =>
      api.generateFromUrl(data, await getToken()),
  });
}

// ── Canvas AI Suggest ─────────────────────────────────────────────────────────

export function useCanvasSuggest() {
  const { getToken } = useAuth();
  return useMutation({
    mutationFn: async (data: { headline?: string; brief?: string; dominant_color?: string }) =>
      api.canvasSuggest(data, await getToken()),
  });
}
