import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import {
  ChevronRight,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  Loader2,
  TrendingUp,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { NetworkMesh } from "@/components/ap/three-scenes";
import { StatusBadge } from "@/components/ap/status-badge";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { useCampaigns, useProducts, useCreateCampaign, useSuggestStrategy } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const STORE_ID = "00000000-0000-0000-0000-000000000000";

export const Route = createFileRoute("/dashboard/campaigns")({
  head: () => ({ meta: [{ title: "Campaigns â€” AdPulse" }] }),
  component: CampaignsPage,
});

const TOOLTIP_STYLE = {
  contentStyle: { background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, fontSize: 11 },
  labelStyle: { color: "#9ca3af" },
};

function CampaignDetail({ campaign: c }: { campaign: any }) {
  const { getToken } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["campaign-variants", c.id],
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch(`/api/v1/ads/variants/${c.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return { variants: [] };
      return res.json();
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  const variants: any[] = data?.variants ?? [];

  // Performance chart data — use real variants if available, simulate from campaign metrics otherwise
  const chartData = variants.length > 0
    ? variants.map((v: any) => ({
        name: `Variant ${v.variant_label}`,
        CTR: v.predicted_ctr ?? (v.clicks && v.impressions ? ((v.clicks / v.impressions) * 100).toFixed(2) : 0),
        Clicks: v.clicks ?? 0,
        Impressions: v.impressions ?? 0,
      }))
    : ["A", "B", "C"].map((label, i) => ({
        name: `Variant ${label}`,
        CTR: parseFloat(((c.ctr || 2) + i * 0.4).toFixed(2)),
        Clicks: Math.round((c.spent || 1000) * (0.02 + i * 0.005)),
        Impressions: Math.round((c.budget || 5000) * (10 + i * 2)),
      }));

  return (
    <div className="border-b border-white/[0.04] bg-white/[0.02] px-6 py-5 space-y-4 animate-fade-in">
      {/* Variant cards */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          <p className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">
            {variants.length > 0 ? `${variants.length} Live Variants` : "Variant Simulation"}
          </p>
          {isLoading && <Loader2 className="h-3 w-3 animate-spin text-gray-500" />}
        </div>
        <div className="grid gap-2 md:grid-cols-3">
          {chartData.map((v: any) => (
            <div key={v.name} className="rounded-xl glass-strong p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{v.name}</span>
                <span className="font-mono text-xs text-emerald-300">{v.CTR}%</span>
              </div>
              {variants.length > 0 && variants.find((rv: any) => `Variant ${rv.variant_label}` === v.name)?.headline && (
                <p className="text-[11px] text-gray-400 leading-snug truncate">
                  {variants.find((rv: any) => `Variant ${rv.variant_label}` === v.name)?.headline}
                </p>
              )}
              <div className="flex gap-3 text-[10px] text-gray-600 pt-0.5">
                <span>{v.Clicks.toLocaleString()} clicks</span>
                <span>{v.Impressions.toLocaleString()} impr.</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Performance bar chart */}
      <div className="rounded-xl bg-white/[0.02] border border-white/[0.04] p-4">
        <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-3">CTR by Variant</p>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart data={chartData} barCategoryGap="30%">
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
            <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} unit="%" />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v: any) => [`${v}%`, "CTR"]} />
            <Bar dataKey="CTR" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Budget usage bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">Budget utilisation</span>
          <span className="font-mono text-white">₹{(c.spent || 0).toLocaleString()} / ₹{(c.budget || 0).toLocaleString()}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${Math.min(100, c.budget ? Math.round((c.spent / c.budget) * 100) : 0)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function CampaignsPage() {
  const [view, setView] = useState<"table" | "card">("table");
  const [filter, setFilter] = useState<string>("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  
  const { data, isLoading } = useCampaigns();
  const { data: productsData } = useProducts();
  const { mutate: suggest, isPending: isSuggesting } = useSuggestStrategy();
  const { mutate: createCampaign, isPending: isCreating } = useCreateCampaign();

  const campaigns = data?.items ?? [];
  const products = productsData?.items ?? [];
  
  const [formData, setFormData] = useState({
    name: "",
    goal: "",
    audience: "",
    budget: "5000",
    productId: ""
  });

  const handleCreate = () => {
    if (!formData.name || !formData.productId) return;
    
    createCampaign({
      store_id: STORE_ID,
      name: formData.name,
      objective: "conversion", // Awareness, engagement, conversion, or traffic
      platforms: ["instagram", "facebook"],
      budget: parseFloat(formData.budget) || 5000,
      start_date: new Date().toISOString(),
    }, {
      onSuccess: () => {
        setOpen(false);
        setFormData({ name: "", goal: "", audience: "", budget: "5000", productId: "" });
      }
    });
  };

  const handleMagicSuggest = () => {
    const product = products.find((p: any) => p.id === formData.productId);
    if (!product) return;
    
    suggest({
      product_name: product.name || product.title,
      category: product.category || "General",
      niche: ""
    }, {
      onSuccess: (data: any) => {
        setFormData(prev => ({
          ...prev,
          goal: data.suggested_goal,
          audience: data.target_audience
        }));
      }
    });
  };

  const filtered = filter === "All" ? campaigns : campaigns.filter((c: any) => c.status === filter);

  return (
    <div className="space-y-6">
      <GlassCard className="relative overflow-hidden p-6">
        <NetworkMesh className="pointer-events-none absolute inset-0 opacity-45" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14]/95 via-[#0B0F14]/75 to-[#0B0F14]/40" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Multi-Platform</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Campaigns</h1>
            <p className="mt-1 text-sm text-gray-400">Track, edit, and launch your marketing campaigns.</p>
          </div>
          <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald shrink-0">
            <Plus className="mr-1.5 h-4 w-4" /> Create Campaign
          </Button>
        </div>
        
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald">
              <Plus className="mr-1.5 h-4 w-4" /> Create Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="glass border-white/10 sm:max-w-[500px]">
            <div className="space-y-6 py-4">
              <DialogHeader>
                <DialogTitle className="text-2xl font-black">New Campaign</DialogTitle>
                <DialogDescription className="text-gray-400">
                  Let AdPulse AI help you craft a winning strategy.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-[10px] uppercase font-black text-gray-500">Campaign Name</Label>
                    <Input 
                      placeholder="e.g. Summer Launch" 
                      className="glass border-white/5" 
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] uppercase font-black text-gray-500">Focus Product</Label>
                    <select 
                      className="flex h-9 w-full rounded-md border border-white/5 bg-white/[0.03] px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                      value={formData.productId}
                      onChange={e => setFormData({...formData, productId: e.target.value})}
                    >
                      <option value="" disabled>Select Product</option>
                      {products.map((p: any) => (
                        <option key={p.id} value={p.id}>{p.name || p.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[10px] uppercase font-black text-gray-500">Strategy & Goals</Label>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-6 px-2 text-[9px] text-emerald-500 bg-emerald-500/5 hover:bg-emerald-500/10 gap-1"
                      onClick={handleMagicSuggest}
                      disabled={isSuggesting || !formData.productId}
                    >
                      {isSuggesting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      Magic Suggest
                    </Button>
                  </div>
                  <Textarea 
                    placeholder="What do you want to achieve?" 
                    className="glass border-white/5 h-20 text-sm"
                    value={formData.goal}
                    onChange={e => setFormData({...formData, goal: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] uppercase font-black text-gray-500">Target Audience</Label>
                  <Textarea 
                    placeholder="Who are we talking to?" 
                    className="glass border-white/5 h-20 text-sm"
                    value={formData.audience}
                    onChange={e => setFormData({...formData, audience: e.target.value})}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button 
                  className="w-full bg-emerald-gradient text-black font-black uppercase tracking-widest text-xs h-12 shadow-glow-emerald"
                  onClick={handleCreate}
                  disabled={isCreating}
                >
                  {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Initialize AdPulse-Powered Campaign"}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      </GlassCard>

      <GlassCard hover={false} className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
          <Input placeholder="Search campaignsâ€¦" className="glass border-white/10 pl-9" />
        </div>
        <div className="flex gap-1 rounded-xl bg-white/[0.03] p-1">
          {["All", "Active", "Draft", "Completed"].map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={cn("rounded-lg px-3 py-1 text-xs", filter === s ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30" : "text-gray-400 hover:text-white")}>{s}</button>
          ))}
        </div>
        <div className="ml-auto flex gap-1 rounded-xl bg-white/[0.03] p-1">
          <button onClick={() => setView("table")} className={cn("rounded-lg p-1.5", view === "table" ? "bg-white/10" : "text-gray-400")}><List className="h-4 w-4" /></button>
          <button onClick={() => setView("card")} className={cn("rounded-lg p-1.5", view === "card" ? "bg-white/10" : "text-gray-400")}><LayoutGrid className="h-4 w-4" /></button>
        </div>
      </GlassCard>

      {view === "table" ? (
        <GlassCard hover={false} className="overflow-hidden p-0">
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_1fr_40px] items-center gap-3 border-b border-white/5 px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-gray-500">
            <span>Name</span><span>Status</span><span>Platforms</span><span>Budget</span><span>Spent</span><span>CTR</span><span>ROAS</span><span></span>
          </div>
          {filtered.map((c: any) => (
            <div key={c.id}>
              <button onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                className="grid w-full grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_1fr_40px] items-center gap-3 border-b border-white/[0.04] px-5 py-4 text-sm transition-colors hover:bg-white/[0.02]">
                <span className="text-left font-medium">{c.name}</span>
                <span><StatusBadge status={c.status} /></span>
                <span className="flex gap-1">{c.platforms?.map((p: string) => <PlatformIcon key={p} platform={p as any} />)}</span>
                <span className="font-mono text-gray-300">â‚¹{(c.budget || 0).toLocaleString("en-IN")}</span>
                <span className="font-mono text-gray-300">â‚¹{(c.spent || 0).toLocaleString("en-IN")}</span>
                <span className="font-mono text-emerald-300">{c.ctr || 0}%</span>
                <span className="font-mono text-amber-300">{c.roas || 0}x</span>
                <ChevronRight className={cn("h-4 w-4 text-gray-500 transition-transform", expanded === c.id && "rotate-90")} />
              </button>
              {expanded === c.id && <CampaignDetail campaign={c} />}
            </div>
          ))}
          {!isLoading && filtered.length === 0 && (
            <div className="px-5 py-8 text-sm text-gray-300">No campaigns yet. Create your first campaign to start tracking performance.</div>
          )}
        </GlassCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c: any) => (
            <GlassCard key={c.id} className="p-5">
              <div className="flex items-start justify-between">
                <p className="font-semibold">{c.name}</p>
                <StatusBadge status={c.status} />
              </div>
              <div className="mt-3 flex gap-1.5">{c.platforms?.map((p: string) => <PlatformIcon key={p} platform={p as any} />)}</div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-white/[0.04] p-2"><p className="text-[10px] uppercase text-gray-500">CTR</p><p className="font-mono text-emerald-300">{c.ctr || 0}%</p></div>
                <div className="rounded-lg bg-white/[0.04] p-2"><p className="text-[10px] uppercase text-gray-500">ROAS</p><p className="font-mono text-amber-300">{c.roas || 0}x</p></div>
              </div>
            </GlassCard>
          ))}
          {!isLoading && filtered.length === 0 && (
            <GlassCard className="p-5 md:col-span-2 xl:col-span-3">
              <p className="text-sm text-gray-300">No campaigns found for the selected filter.</p>
            </GlassCard>
          )}
        </div>
      )}
    </div>
  );
}


