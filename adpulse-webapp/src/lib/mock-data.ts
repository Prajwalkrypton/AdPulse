export type CampaignStatus = "Active" | "Scheduled" | "Completed" | "Draft";
export type Platform = "instagram" | "facebook" | "x";

export interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  platforms: Platform[];
  budget: number;
  spent: number;
  ctr: number;
  roas: number;
  reach: number;
}

export const campaigns: Campaign[] = [
  { id: "c1", name: "Summer Collection Launch", status: "Active", platforms: ["instagram", "facebook"], budget: 50000, spent: 32400, ctr: 4.2, roas: 3.8, reach: 124300 },
  { id: "c2", name: "Flash Sale Weekend", status: "Active", platforms: ["instagram", "facebook", "x"], budget: 25000, spent: 18900, ctr: 5.1, roas: 4.6, reach: 89200 },
  { id: "c3", name: "Brand Awareness Q3", status: "Scheduled", platforms: ["facebook", "x"], budget: 75000, spent: 0, ctr: 0, roas: 0, reach: 0 },
  { id: "c4", name: "Product Launch — Aurora", status: "Active", platforms: ["instagram"], budget: 40000, spent: 27200, ctr: 3.9, roas: 3.2, reach: 67500 },
  { id: "c5", name: "Holiday Teaser", status: "Draft", platforms: ["instagram", "x"], budget: 30000, spent: 0, ctr: 0, roas: 0, reach: 0 },
  { id: "c6", name: "Customer Win-back", status: "Completed", platforms: ["facebook"], budget: 20000, spent: 19800, ctr: 2.8, roas: 2.4, reach: 54100 },
];

export const performanceData = [
  { date: "Apr 01", impressions: 12400, clicks: 520, conversions: 48 },
  { date: "Apr 04", impressions: 14800, clicks: 612, conversions: 56 },
  { date: "Apr 07", impressions: 13200, clicks: 588, conversions: 51 },
  { date: "Apr 10", impressions: 16900, clicks: 742, conversions: 68 },
  { date: "Apr 13", impressions: 18200, clicks: 821, conversions: 74 },
  { date: "Apr 16", impressions: 17400, clicks: 798, conversions: 71 },
  { date: "Apr 19", impressions: 21200, clicks: 980, conversions: 92 },
  { date: "Apr 22", impressions: 23800, clicks: 1102, conversions: 108 },
  { date: "Apr 25", impressions: 22100, clicks: 1045, conversions: 99 },
  { date: "Apr 28", impressions: 26400, clicks: 1280, conversions: 124 },
  { date: "May 01", impressions: 28900, clicks: 1402, conversions: 138 },
];

export const sparkline = [4, 6, 5, 8, 7, 9, 11, 10, 13, 14, 12, 16];

export const recommendations = [
  { id: "r1", text: "Promote 'Summer Collection' on Instagram — predicted 4.2% CTR", tag: "Targeting" },
  { id: "r2", text: "Best posting time: Tuesday 6PM IST for your audience segment", tag: "Timing" },
  { id: "r3", text: "Increase budget on Variant B — outperforming by 35%", tag: "Budget" },
];

export const activityFeed = [
  { id: "a1", text: "Campaign 'Flash Sale' published to Facebook", time: "2 hours ago", type: "publish" },
  { id: "a2", text: "New lead captured: john@example.com", time: "5 hours ago", type: "lead" },
  { id: "a3", text: "Model retrained — CTR accuracy improved to 87%", time: "1 day ago", type: "model" },
  { id: "a4", text: "Variant C generated for 'Aurora Launch'", time: "1 day ago", type: "ai" },
  { id: "a5", text: "Budget alert: 'Brand Q3' reached 80% spend", time: "2 days ago", type: "alert" },
];

export const platformBreakdown = [
  { name: "Instagram", impressions: 124000, clicks: 5840, conversions: 512 },
  { name: "Facebook", impressions: 98000, clicks: 4210, conversions: 398 },
  { name: "X", impressions: 42000, clicks: 1890, conversions: 142 },
];

export const audienceSegments = [
  { name: "18-24", value: 28 },
  { name: "25-34", value: 38 },
  { name: "35-44", value: 21 },
  { name: "45-54", value: 9 },
  { name: "55+", value: 4 },
];

export type LeadStage = "New" | "Contacted" | "Qualified" | "Proposal" | "Won";
export interface Lead {
  id: string;
  name: string;
  email: string;
  source: string;
  score: number;
  stage: LeadStage;
}

export const initialLeads: Lead[] = [
  { id: "l1", name: "Aarav Patel", email: "aarav@techgrid.io", source: "Summer Collection", score: 92, stage: "New" },
  { id: "l2", name: "Maya Chen", email: "maya@greenleaf.co", source: "Flash Sale", score: 78, stage: "New" },
  { id: "l3", name: "Diego Ruiz", email: "diego@urbanbrew.com", source: "Brand Q3", score: 85, stage: "Contacted" },
  { id: "l4", name: "Priya Iyer", email: "priya@skypetal.in", source: "Aurora Launch", score: 88, stage: "Qualified" },
  { id: "l5", name: "Liam O'Brien", email: "liam@dataforge.dev", source: "Summer Collection", score: 95, stage: "Qualified" },
  { id: "l6", name: "Noor Hassan", email: "noor@neonedge.app", source: "Flash Sale", score: 71, stage: "Proposal" },
  { id: "l7", name: "Sara Kim", email: "sara@crafthive.co", source: "Aurora Launch", score: 81, stage: "Won" },
];

export const pipelineHealth = [
  { name: "Data Sync", status: "healthy" as const, detail: "Last sync 2m ago", metric: "100%" },
  { name: "Kafka Events", status: "healthy" as const, detail: "12.4K events, lag 0.2s", metric: "12.4K" },
  { name: "Model Training", status: "warning" as const, detail: "Drift detected — retrain due", metric: "87%" },
  { name: "Active Jobs", status: "healthy" as const, detail: "4 running, 0 failed", metric: "4" },
];

export const pipelineEvents = [
  { id: "e1", type: "ingest", message: "Catalog sync completed (1,248 items)", status: "success", time: "2m ago" },
  { id: "e2", type: "kafka", message: "ad_click_event consumed", status: "success", time: "3m ago" },
  { id: "e3", type: "model", message: "CTR model evaluation finished", status: "success", time: "12m ago" },
  { id: "e4", type: "model", message: "Drift threshold exceeded on segment 25-34", status: "warning", time: "34m ago" },
  { id: "e5", type: "publish", message: "Ad 'Summer-IG-V3' pushed to Instagram", status: "success", time: "1h ago" },
  { id: "e6", type: "ingest", message: "HubSpot contact sync", status: "success", time: "2h ago" },
];

export const trustedBrands = ["TechNova", "GreenLeaf Co", "UrbanBrew", "SkyPetal", "DataForge", "NeonEdge", "CraftHive", "PulseMedia"];
