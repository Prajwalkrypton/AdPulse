import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, LayoutGrid, List, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { DataParticles } from "@/components/ap/three-scenes";
import { StatusBadge } from "@/components/ap/status-badge";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { useCampaigns } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/campaigns")({
  head: () => ({ meta: [{ title: "Campaigns — AdPulse" }] }),
  component: CampaignsPage,
});

function CampaignsPage() {
  const [view, setView] = useState<"table" | "card">("table");
  const [filter, setFilter] = useState<string>("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  
  const { data, isLoading } = useCampaigns();
  const campaigns = data?.items ?? [];
  
  const filtered = filter === "All" ? campaigns : campaigns.filter((c: any) => c.status === filter);

  return (
    <div className="space-y-6">
      <GlassCard className="relative overflow-hidden p-6">
        <DataParticles className="pointer-events-none absolute inset-0 opacity-45" />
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
      </GlassCard>

      <GlassCard hover={false} className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
          <Input placeholder="Search campaigns…" className="glass border-white/10 pl-9" />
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
                <span className="font-mono text-gray-300">₹{(c.budget || 0).toLocaleString("en-IN")}</span>
                <span className="font-mono text-gray-300">₹{(c.spent || 0).toLocaleString("en-IN")}</span>
                <span className="font-mono text-emerald-300">{c.ctr || 0}%</span>
                <span className="font-mono text-amber-300">{c.roas || 0}x</span>
                <ChevronRight className={cn("h-4 w-4 text-gray-500 transition-transform", expanded === c.id && "rotate-90")} />
              </button>
              {expanded === c.id && (
                <div className="border-b border-white/[0.04] bg-white/[0.02] px-8 py-4 text-sm animate-fade-in">
                  <p className="mb-2 text-xs uppercase tracking-wider text-gray-500">Variants</p>
                  <div className="grid gap-2 md:grid-cols-3">
                    {["A", "B", "C"].map((v, i) => (
                      <div key={v} className="rounded-xl glass-strong p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Variant {v}</span>
                          <span className="font-mono text-xs text-emerald-300">{(c.ctr + i * 0.4).toFixed(1)}%</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-400">Reach {((c.reach || 50000) / 1000 * (1 - i * 0.15)).toFixed(0)}K</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
