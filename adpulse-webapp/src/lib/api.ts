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
    throw new Error(body.detail ?? `API ${res.status} ${res.statusText}`);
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
};
