import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowDownRight, ArrowUpRight, Check, X, Sparkles, TrendingUp,
  Eye, MousePointerClick, IndianRupee, Activity, PenLine, Wand2,
  Zap, Database, BarChart3, Users,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis, CartesianGrid, Line, LineChart,
} from "recharts";
import { useUser } from "@clerk/tanstack-react-start";
import { GlassCard } from "@/components/ap/glass-card";
import { StatusBadge } from "@/components/ap/status-badge";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { Button } from "@/components/ui/button";
import { NeuralOrb, AIChip } from "@/components/ap/three-scenes";
import { useCampaigns, useAnalytics, useRecommendations, usePipelines, useGalleryItems } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({ meta: [{ title: "Overview — AdPulse" }] }),
  component: Overview,
});

type KpiCardData = {
  label: string; value: string; delta: string; up: boolean;
  Icon: typeof Activity; accent: "emerald" | "amber" | "rose" | "blue";
};

// ── Sparkline ─────────────────────────────────────────────────────────────────

function Sparkline({ points, color = "#34d399" }: { points: number[]; color?: string }) {
  const data = points.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={data}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.6} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── KPI Card ──────────────────────────────────────────────────────────────────

const ACCENT_COLORS = {
  emerald: { grad: "from-emerald-400 to-emerald-600", bg: "bg-emerald-500/15", text: "text-emerald-300", spark: "#34d399" },
  amber:   { grad: "from-amber-400 to-amber-600",   bg: "bg-amber-500/15",   text: "text-amber-300",   spark: "#fbbf24" },
  rose:    { grad: "from-rose-400 to-rose-600",     bg: "bg-rose-500/15",    text: "text-rose-300",    spark: "#fb7185" },
  blue:    { grad: "from-blue-400 to-blue-600",     bg: "bg-blue-500/15",    text: "text-blue-300",    spark: "#60a5fa" },
} as const;

function KpiCard({ k, i }: { k: KpiCardData; i: number }) {
  const ac = ACCENT_COLORS[k.accent];
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.07 }}>
      <GlassCard className="relative overflow-hidden p-5 hover:ring-1 hover:ring-white/10 transition-all">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-500">{k.label}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-gradient">{k.value}</p>
          </div>
          <div className={cn("rounded-xl p-2.5", ac.bg)}>
            <k.Icon className="h-4 w-4 text-white" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className={cn("inline-flex items-center gap-1 text-xs font-medium", k.up ? "text-emerald-400" : "text-rose-400")}>
            {k.up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {k.delta}
          </span>
          <div className="w-24 opacity-80">
            <Sparkline points={[4, 6, 5, 8, 7, 9, 11, 10, 13, 14, 12, 16]} color={ac.spark} />
          </div>
        </div>
        <div className={cn("absolute inset-x-0 bottom-0 h-px bg-gradient-to-r opacity-70", ac.grad)} />
      </GlassCard>
    </motion.div>
  );
}

// ── Performance Chart ─────────────────────────────────────────────────────────

function PerformanceChart({ data }: { data: any[] }) {
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-200">Campaign Performance</h3>
          <p className="text-xs text-gray-500">Engagement over the last 30 days</p>
        </div>
        <div className="flex gap-1 text-[11px]">
          {["7D", "30D", "90D"].map((p, i) => (
            <button
              key={p}
              className={cn(
                "rounded-md px-2 py-1 transition-colors",
                i === 1 ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30" : "text-gray-400 hover:text-white"
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ left: -10, right: 5 }}>
          <defs>
            <linearGradient id="gImp" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.5} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gClk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="date" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{ background: "rgba(12,14,20,0.95)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, backdropFilter: "blur(12px)", fontSize: 11 }}
          />
          <Area type="monotone" dataKey="impressions" stroke="#10b981" strokeWidth={2} fill="url(#gImp)" />
          <Area type="monotone" dataKey="clicks"      stroke="#fbbf24" strokeWidth={2} fill="url(#gClk)" />
        </AreaChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}

// ── Campaign mini bar ─────────────────────────────────────────────────────────

function CampaignMiniBar({ data }: { data: number[] }) {
  const arr = data.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={48}>
      <BarChart data={arr}>
        <Bar dataKey="v" radius={2} fill="#34d399" />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── Active campaigns ──────────────────────────────────────────────────────────

function ActiveCampaigns({ campaignsData }: { campaignsData: any[] }) {
  const featured = campaignsData.filter((c: any) => String(c.status || "").toLowerCase() === "active").slice(0, 3);
  const variants  = [[5, 7, 4, 8, 6, 9, 7], [4, 6, 8, 5, 7, 9, 8], [6, 5, 7, 8, 6, 7, 9]];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {featured.length === 0 && (
        <GlassCard className="p-5 md:col-span-3">
          <p className="text-sm text-gray-300">No active campaigns yet. Create one to start seeing live performance.</p>
        </GlassCard>
      )}
      {featured.map((c: any, i: number) => (
        <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
          <GlassCard className="p-5 hover:ring-1 hover:ring-white/10 transition-all">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold leading-tight">{c.name}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <StatusBadge status={c.status} />
                  <div className="flex gap-1">
                    {(c.platforms || []).map((p: string) => <PlatformIcon key={p} platform={p as any} />)}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4"><CampaignMiniBar data={variants[i % variants.length]} /></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-white/[0.04] p-2">
                <p className="text-[10px] uppercase text-gray-500">CTR</p>
                <p className="font-mono text-base font-semibold text-emerald-300">{c.ctr}%</p>
              </div>
              <div className="rounded-lg bg-white/[0.04] p-2">
                <p className="text-[10px] uppercase text-gray-500">Spent</p>
                <p className="font-mono text-base font-semibold">₹{(c.spent / 1000).toFixed(1)}K</p>
              </div>
            </div>
            <Button size="sm" variant="outline" className="mt-4 w-full glass border-white/10 hover:bg-white/[0.06]">
              View Details
            </Button>
          </GlassCard>
        </motion.div>
      ))}
    </div>
  );
}

// ── Recommendations ───────────────────────────────────────────────────────────

function Recommendations({ recommendationsData }: { recommendationsData: any[] }) {
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-emerald-500/15 p-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
          </div>
          <h3 className="text-sm font-semibold">AI Recommendations</h3>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-gray-500">Live</span>
      </div>
      <div className="space-y-2.5">
        {recommendationsData.length === 0 && (
          <div className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5 text-sm text-gray-300">
            Recommendations appear after analytics sync and model scoring.
          </div>
        )}
        {recommendationsData.map((r: any) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5 hover:ring-white/10 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="mb-1.5 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  {r.tag}
                </span>
                <p className="text-sm text-gray-200">{r.text}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25 transition-colors">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button className="rounded-lg bg-white/5 p-1.5 text-gray-400 hover:bg-white/10 transition-colors">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </GlassCard>
  );
}

// ── Activity feed ─────────────────────────────────────────────────────────────

function ActivityFeed({ events }: { events: Array<{ id: string; type?: string; message?: string; status?: string; time?: string }> }) {
  const dot: Record<string, string> = {
    publish: "bg-emerald-400", lead: "bg-amber-400",
    model: "bg-sky-400", ai: "bg-purple-400", alert: "bg-rose-400",
  };
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Live Activity</h3>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-gray-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Streaming
        </span>
      </div>
      <ol className="space-y-3 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
        {events.map((a) => (
          <li key={a.id} className="flex items-start gap-3">
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", dot[a.type ?? ""] ?? "bg-gray-500")} />
            <div className="flex-1">
              <p className="text-sm text-gray-200">{a.message || "Pipeline event"}</p>
              <p className="text-[11px] text-gray-500">{a.time ?? a.status ?? "recently"}</p>
            </div>
          </li>
        ))}
        {events.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-6">No pipeline events yet.</p>
        )}
      </ol>
    </GlassCard>
  );
}

// ── Infrastructure status strip ───────────────────────────────────────────────

function InfraStrip({ pipelineData }: { pipelineData: any }) {
  const kafka   = pipelineData?.kafka;
  const airflow = pipelineData?.airflow;

  const services = [
    { label: "Kafka",    ok: kafka?.connected   === true, icon: Zap,      note: kafka?.bootstrap_servers ?? "localhost:9092" },
    { label: "Airflow",  ok: airflow?.connected === true, icon: Activity,  note: airflow?.base_url ?? "localhost:8080" },
    { label: "Database", ok: true,                         icon: Database,  note: "Supabase + pgvector" },
    { label: "Analytics",ok: true,                         icon: BarChart3, note: "Real-time pipeline" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {services.map(({ label, ok, icon: Icon, note }, i) => (
        <motion.div key={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
          <GlassCard className="flex items-center gap-3 p-3.5">
            <div className={cn("rounded-xl p-2", ok ? "bg-emerald-500/15" : "bg-white/5")}>
              <Icon className={cn("h-3.5 w-3.5", ok ? "text-emerald-300" : "text-gray-500")} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", ok ? "bg-emerald-400 animate-pulse" : "bg-gray-600")} />
                <p className="text-xs font-medium text-white truncate">{ok ? "Connected" : "Offline"}</p>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      ))}
    </div>
  );
}

// ── Main Overview ─────────────────────────────────────────────────────────────

function Overview() {
  const { user } = useUser();
  const { data: campaignData }       = useCampaigns();
  const { data: analyticsData }      = useAnalytics();
  const { data: recommendationsData } = useRecommendations();
  const { data: pipelineData }       = usePipelines();
  const { data: galleryData }        = useGalleryItems();

  const firstName        = user?.firstName || user?.fullName?.split(" ")[0] || "there";
  const campaigns        = campaignData?.items ?? [];
  const performanceData  = analyticsData?.performance ?? [];
  const recommendations  = recommendationsData?.items ?? [];
  const activityFeed     = pipelineData?.events ?? [];
  const recentCreatives  = (galleryData?.items ?? []).slice(0, 4);

  const activeCampaigns  = campaigns.filter((c: any) => String(c.status).toLowerCase() === "active").length;

  const kpis: KpiCardData[] = [
    { label: "Total Campaigns",  value: String(analyticsData?.kpis?.total_campaigns ?? 0),   delta: `${activeCampaigns} active`, up: activeCampaigns > 0, Icon: Activity,         accent: "emerald" },
    { label: "Total Reach",      value: String(analyticsData?.kpis?.total_reach ?? "—"),      delta: `${analyticsData?.kpis?.reach_change_pct ?? 0}%`,   up: (analyticsData?.kpis?.reach_change_pct ?? 0) >= 0,  Icon: Users,           accent: "blue" },
    { label: "Average CTR",      value: `${analyticsData?.kpis?.average_ctr ?? 0}%`,          delta: `${analyticsData?.kpis?.ctr_change_pct ?? 0}%`,   up: (analyticsData?.kpis?.ctr_change_pct ?? 0) >= 0,   Icon: MousePointerClick, accent: "amber" },
    { label: "Revenue Impact",   value: `₹${analyticsData?.kpis?.revenue_impact ?? 0}`,       delta: "Live",                                             up: true,                                              Icon: IndianRupee,      accent: "rose" },
  ];

  return (
    <div className="space-y-6">

      {/* ── 3D Hero Banner ─────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <GlassCard className="relative overflow-hidden p-7 min-h-[200px]">
          {/* 3D Neural Orb — right side */}
          <NeuralOrb className="pointer-events-none absolute right-0 top-0 h-full w-[380px] opacity-90" />

          {/* Gradient fade so text stays readable */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />

          {/* Content */}
          <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs uppercase tracking-widest text-emerald-300 font-medium">
                Welcome back, {firstName}
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
                Your{" "}
                <span className="text-gradient-emerald">marketing pulse</span>
                {" "}is live.
              </h1>
              <p className="mt-2 text-sm text-gray-400 max-w-md">
                {activeCampaigns} active campaign{activeCampaigns !== 1 ? "s" : ""} running ·{" "}
                AI pipeline synced · Real-time data flowing
              </p>
            </div>
            <Link to="/dashboard/campaigns" className="shrink-0">
              <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald">
                <TrendingUp className="mr-1.5 h-4 w-4" /> Launch campaign
              </Button>
            </Link>
          </div>
        </GlassCard>
      </motion.div>

      {/* ── Infrastructure status ───────────────────────────────────────────── */}
      <InfraStrip pipelineData={pipelineData} />

      {/* ── KPIs ───────────────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}
      </div>

      {/* ── Performance chart + Activity feed ──────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><PerformanceChart data={performanceData} /></div>
        <ActivityFeed events={activityFeed} />
      </div>

      {/* ── Active Campaigns ───────────────────────────────────────────────── */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Active Campaigns</h2>
          <Link to="/dashboard/campaigns" className="text-xs text-emerald-400 hover:underline">See all</Link>
        </div>
        <ActiveCampaigns campaignsData={campaigns} />
      </div>

      {/* ── AI Recommendations + 3D AI Chip side-by-side ──────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Recommendations recommendationsData={recommendations} />
        </div>

        {/* 3D AI Chip card */}
        <GlassCard className="relative overflow-hidden p-5 flex flex-col">
          <div className="mb-3">
            <p className="text-[10px] uppercase tracking-wider text-gray-500">AI Engine</p>
            <p className="mt-1 text-sm font-semibold text-white">Gemini + ML Pipeline</p>
          </div>
          <AIChip className="flex-1 min-h-[180px]" />
          <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white/[0.04] py-2">
              <p className="text-emerald-300 font-mono font-bold text-lg">768</p>
              <p className="text-gray-500 text-[10px]">embed dims</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] py-2">
              <p className="text-amber-300 font-mono font-bold text-lg">CTR</p>
              <p className="text-gray-500 text-[10px]">ML scored</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* ── Recent AI Creatives ─────────────────────────────────────────────── */}
      {recentCreatives.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" /> Recent AI Creatives
            </h2>
            <Link to="/dashboard/gallery" className="text-xs text-emerald-400 hover:underline">View all</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentCreatives.map((item: any, i: number) => (
              <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <GlassCard className="group overflow-hidden p-0 hover:ring-1 hover:ring-white/10 transition-all">
                  <div className="relative aspect-square overflow-hidden bg-white/5">
                    <img
                      src={item.image_url} alt={item.headline} crossOrigin="anonymous"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-107"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                    <div className="absolute inset-x-2 bottom-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <Link
                        to="/dashboard/canvas"
                        search={{ img: item.image_url, headline: item.headline }}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/90 py-1 text-[10px] font-semibold text-black hover:bg-white"
                      >
                        <PenLine className="h-3 w-3" /> Edit
                      </Link>
                    </div>
                  </div>
                  <div className="p-2.5">
                    <p className="text-[11px] font-medium text-white truncate">{item.headline}</p>
                    <p className="text-[10px] text-gray-500">{item.label ?? "ai-generated"}</p>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ── Empty state ─────────────────────────────────────────────────────── */}
      {recentCreatives.length === 0 && (
        <GlassCard className="p-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-violet-500/20 ring-1 ring-white/10">
              <Wand2 className="h-6 w-6 text-emerald-300" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-300">Generate your first AI creative</p>
              <p className="mt-1 text-xs text-gray-500 max-w-sm">
                Upload brand materials to the Knowledge Base, then generate on-brand ad images with Gemini Imagen.
              </p>
            </div>
            <div className="flex gap-2 mt-1">
              <Link to="/dashboard/ingestion" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-gray-300 hover:bg-white/10 hover:text-white transition-all">
                Upload to KB
              </Link>
              <Link to="/dashboard/gallery" className="rounded-xl bg-emerald-gradient px-4 py-2 text-xs font-semibold text-black hover:opacity-90 transition-opacity">
                Generate images
              </Link>
            </div>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
