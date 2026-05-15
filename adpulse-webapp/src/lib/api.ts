/**
 * Typed API Client for AdPulse
 *
 * In development the Vite dev server proxies /api → http://localhost:8000,
 * so there is no cross-origin request and no CORS preflight.
 * In production set VITE_API_URL to the deployed backend URL.
 */

const API_BASE = import.meta.env.VITE_API_URL ?? "";   // "" → same-origin proxy in dev

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/api/v1${endpoint}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    let msg = "An unexpected error occurred";
    if (typeof body.detail === "string") {
      msg = body.detail;
    } else if (typeof body.detail === "object" && body.detail !== null) {
      msg = body.detail.message || body.detail.error || JSON.stringify(body.detail);
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getCampaigns:       (storeId: string, token?: string | null) => fetchApi<any>(`/campaigns?store_id=${storeId}`, {}, token),
  getCampaign:        (id: string,      token?: string | null) => fetchApi<any>(`/campaigns/${id}`, {}, token),
  createCampaign:     (data: any,       token?: string | null) => fetchApi<any>("/campaigns", { method: "POST", body: JSON.stringify(data) }, token),
  createVariant:      (campaignId: string, data: any, token?: string | null) => fetchApi<any>(`/campaigns/${campaignId}/variants`, { method: "POST", body: JSON.stringify(data) }, token),
  generateAds:        (data: any,       token?: string | null) => fetchApi<any>("/ads/generate", { method: "POST", body: JSON.stringify(data) }, token),
  generateVoiceover:  (data: any,       token?: string | null) => fetchApi<{ audio_url: string }>("/ads/generate-voiceover", { method: "POST", body: JSON.stringify(data) }, token),
  getAnalytics:       (storeId: string, token?: string | null) => fetchApi<any>(`/analytics?store_id=${storeId}`, {}, token),
  getProducts:        (storeId: string, token?: string | null) => fetchApi<any>(`/products?store_id=${storeId}`, {}, token),
  createProduct:      (data: any,       token?: string | null) => fetchApi<any>("/products", { method: "POST", body: JSON.stringify(data) }, token),
  getRecommendations: (storeId: string, token?: string | null) => fetchApi<any>(`/recommendations/${storeId}`, {}, token),
  getCrmContacts:     (storeId: string, token?: string | null) => fetchApi<any>(`/crm/leads?store_id=${storeId}`, {}, token),
  getPipelines:       (storeId: string, token?: string | null) => fetchApi<any>(`/pipeline?store_id=${storeId}`, {}, token),
  getGalleryAds:      (token?: string | null) => fetchApi<any>("/ads/gallery", {}, token),
  publishAd:          (adId: string, token?: string | null) => fetchApi<any>("/ads/publish", { method: "POST", body: JSON.stringify({ ad_id: adId }) }, token),

  // Boilerplate Engine
  discoverTrends: (industry: string, niche: string, token?: string | null) =>
    fetchApi<any>(`/boilerplates/discover?industry=${industry}&niche=${niche}`, {}, token),
  getTemplates: (industry: string, token?: string | null) =>
    fetchApi<any>(`/boilerplates/templates?industry=${industry}`, {}, token),
  generateFromUrl: (data: { url: string; prompt: string; market_id?: string }, token?: string | null) =>
    fetchApi<any>("/boilerplates/generate-from-url", { method: "POST", body: JSON.stringify(data) }, token),

  // Canvas AI
  canvasSuggest: (data: { headline?: string; brief?: string; dominant_color?: string }, token?: string | null) =>
    fetchApi<any>("/gallery/canvas-suggest", { method: "POST", body: JSON.stringify(data) }, token),

  // AI Assistant
  suggestStrategy: (data: any, token?: string | null) => 
    fetchApi<any>("/assistant/suggest-strategy", { method: "POST", body: JSON.stringify(data) }, token),
  refineVoice: (data: any, token?: string | null) => 
    fetchApi<any>("/assistant/refine-voice", { method: "POST", body: JSON.stringify(data) }, token),

  createSubscription: (data: { plan: string; user_id: string }, token?: string | null) =>
    fetchApi<{ razorpay_subscription_id: string; plan: string; key_id: string }>(
      "/payments/create-subscription", { method: "POST", body: JSON.stringify(data) }, token,
    ),

  getSubscriptionStatus: (userId: string, token?: string | null) =>
    fetchApi<{ plan: string; status: string; current_period_end: string | null }>(
      `/payments/status/${userId}`, {}, token,
    ),

  // ── Knowledge Base / Ingestion (Phase 1) ──────────────────────────────────
  uploadDocuments: (formData: FormData, token?: string | null) => {
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return fetch(`${API_BASE}/api/v1/ingestion/upload`, {
      method: "POST",
      headers,
      body: formData,
    }).then(async (r) => {
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.detail ?? `Upload failed: ${r.status}`);
      }
      return r.json();
    });
  },

  ingestText: (data: { text: string; doc_type: string; store_id: string; product_id?: string; title?: string }, token?: string | null) =>
    fetchApi<any>("/ingestion/text", { method: "POST", body: JSON.stringify(data) }, token),

  getIngestionStatus: (jobId: string, token?: string | null) =>
    fetchApi<any>(`/ingestion/status/${jobId}`, {}, token),

  listDocuments: (storeId: string, productId?: string, token?: string | null) =>
    fetchApi<any>(`/ingestion/documents?store_id=${storeId}${productId ? `&product_id=${productId}` : ""}`, {}, token),

  deleteDocument: (docId: string, token?: string | null) =>
    fetchApi<any>(`/ingestion/document/${docId}`, { method: "DELETE" }, token),

  // ── KG Product Context (Phase 2) ─────────────────────────────────────────
  getProductContext: (productId: string, storeId: string, query?: string, token?: string | null) =>
    fetchApi<any>(
      `/recommendations/product-context?product_id=${productId}&store_id=${storeId}${query ? `&query=${encodeURIComponent(query)}` : ""}`,
      {},
      token,
    ),

  // ── Market Templates (NLP-Enhanced) ─────────────────────────────────────
  generateTemplates: (data: { market_id: string; brief: string; num_variants?: number }, token?: string | null) =>
    fetchApi<any>("/templates/generate", { method: "POST", body: JSON.stringify(data) }, token),

  analyzeBrief: (data: { brief: string }, token?: string | null) =>
    fetchApi<any>("/templates/analyze-brief", { method: "POST", body: JSON.stringify(data) }, token),

  listTemplates: (marketId: string, token?: string | null) =>
    fetchApi<any>(`/templates/${marketId}`, {}, token),

  getMarketContextManifest: (marketId: string, token?: string | null) =>
    fetchApi<any>(`/templates/context/${marketId}`, {}, token),

  // ── Workflow Sessions ─────────────────────────────────────────────────────
  createWorkflowSession: (data: { market_id: string; user_id?: string }, token?: string | null) =>
    fetchApi<any>("/workflow/sessions", { method: "POST", body: JSON.stringify(data) }, token),

  getWorkflowSession: (sessionId: string, token?: string | null) =>
    fetchApi<any>(`/workflow/sessions/${sessionId}`, {}, token),

  advanceWorkflowStep: (sessionId: string, data: { step: string; step_data?: Record<string, any> }, token?: string | null) =>
    fetchApi<any>(`/workflow/sessions/${sessionId}/step`, { method: "PUT", body: JSON.stringify(data) }, token),

  abandonWorkflowSession: (sessionId: string, token?: string | null) =>
    fetchApi<any>(`/workflow/sessions/${sessionId}`, { method: "DELETE" }, token),

  getWorkflowSteps: (token?: string | null) =>
    fetchApi<any>("/workflow/steps", {}, token),

  // ── URL Ingestion ─────────────────────────────────────────────────────────
  ingestUrl: (data: { url: string; doc_type: string; store_id: string; product_id?: string; title?: string }, token?: string | null) =>
    fetchApi<any>("/ingestion/url", { method: "POST", body: JSON.stringify(data) }, token),

  // ── Gallery (AI image generation) ────────────────────────────────────────
  getGalleryItems: (marketId?: string, token?: string | null) =>
    fetchApi<any>(`/gallery${marketId ? `?market_id=${marketId}` : ""}`, {}, token),

  generateGalleryImage: (data: { market_id: string; brief: string; headline?: string; template_id?: string; label?: string; tags?: string[] }, token?: string | null) =>
    fetchApi<any>("/gallery/generate", { method: "POST", body: JSON.stringify(data) }, token),

  saveCanvasToGallery: (data: { market_id: string; base64_image: string; headline?: string; label?: string; tags?: string[] }, token?: string | null) =>
    fetchApi<any>("/gallery/save-canvas", { method: "POST", body: JSON.stringify(data) }, token),

  deleteGalleryItem: (itemId: string, token?: string | null) =>
    fetchApi<any>(`/gallery/${itemId}`, { method: "DELETE" }, token),

  // ── Social Account Management ─────────────────────────────────────────────
  getSocialAccounts: (userId: string, token?: string | null) =>
    fetchApi<{ accounts: any[] }>(`/auth/social-accounts/${userId}`, {}, token),

  unlinkSocialAccount: (accountId: string, token?: string | null) =>
    fetchApi<any>(`/auth/social-accounts/${accountId}`, { method: "DELETE" }, token),

  getTwitterAuthUrl: (storeId: string, userId: string, returnTo = "/dashboard/ads", token?: string | null) =>
    fetchApi<{ auth_url: string; state: string }>(
      `/auth/twitter/authorize?store_id=${storeId}&user_id=${encodeURIComponent(userId)}&return_to=${encodeURIComponent(returnTo)}`,
      {},
      token,
    ),

  publishAdToSocial: (data: { ad_id: string }, token?: string | null) =>
    fetchApi<any>("/ads/publish", { method: "POST", body: JSON.stringify(data) }, token),

  // Public — no auth token needed, no CORS issue via proxy
  getSystemHealth: (): Promise<{
    env: string;
    mock_mode: boolean;
    services: Record<string, string>;
  }> =>
    fetch(`${API_BASE}/api/v1/health/detailed`)
      .then((r) => r.json())
      .catch(() => ({
        env: "unknown",
        mock_mode: true,
        services: { redis: "down", airflow: "down", kafka: "disabled", celery: "down" },
      })),

  getPipelineEvents: (token?: string | null) =>
    fetchApi<any>("/pipeline/events?page_size=20", {}, token),

  getPipelineStatus: (token?: string | null) =>
    fetchApi<any>("/pipeline", {}, token),

  getJourneyEvents: (token?: string | null) =>
    fetchApi<any>("/pipeline/journey", {}, token),
};
