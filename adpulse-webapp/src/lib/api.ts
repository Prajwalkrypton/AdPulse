/**
 * Typed API Client for AdPulse
 * Communicates with FastAPI backend.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

declare global {
  interface Window {
    Clerk?: {
      session?: {
        getToken: () => Promise<string | null>;
      };
    };
  }
}

// Helper to get Clerk token if it exists (using window.Clerk if available)
async function getAuthToken(): Promise<string | null> {
  try {
    // If Clerk is fully integrated and loaded on window
    if (window.Clerk && window.Clerk.session) {
      return await window.Clerk.session.getToken();
    }
  } catch (err) {
    console.warn("Failed to get Clerk token", err);
  }
  return null;
}

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/api/v1${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail || `API Error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// ------------------------------------------------------------------
// Specific API wrappers based on the TanStack hooks we need
// ------------------------------------------------------------------

export const api = {
  getCampaigns: (storeId: string) => fetchApi<any>(`/campaigns?store_id=${storeId}`),
  getCampaign: (campaignId: string) => fetchApi<any>(`/campaigns/${campaignId}`),
  createCampaign: (data: any) => fetchApi<any>("/campaigns", { method: "POST", body: JSON.stringify(data) }),
  
  generateAds: (data: any) => fetchApi<any>("/ads/generate", { method: "POST", body: JSON.stringify(data) }),
  
  getAnalytics: (storeId: string) => fetchApi<any>(`/analytics?store_id=${storeId}`),
  
  getProducts: (storeId: string) => fetchApi<any>(`/products?store_id=${storeId}`),
  
  getRecommendations: (storeId: string) => fetchApi<any>(`/recommendations/${storeId}`),
  
  getCrmContacts: (storeId: string) => fetchApi<any>(`/crm/leads?store_id=${storeId}`),
  
  getPipelines: (storeId: string) => fetchApi<any>(`/pipeline?store_id=${storeId}`),

  createSubscription: (data: { plan: string; user_id: string }) =>
    fetchApi<{ razorpay_subscription_id: string; plan: string; key_id: string }>(
      "/payments/create-subscription",
      { method: "POST", body: JSON.stringify(data) },
    ),

  getSubscriptionStatus: (userId: string) =>
    fetchApi<{ plan: string; status: string; current_period_end: string | null }>(
      `/payments/status/${userId}`,
    ),
};
