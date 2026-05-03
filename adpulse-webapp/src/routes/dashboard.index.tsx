import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Check, X, Sparkles, TrendingUp, Eye, MousePointerClick, IndianRupee, Activity } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Line, LineChart } from "recharts";
import { useUser } from "@clerk/tanstack-react-start";
import { GlassCard } from "@/components/ap/glass-card";
import { StatusBadge } from "@/components/ap/status-badge";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { Button } from "@/components/ui/button";
import { useCampaigns, useAnalytics, useRecommendations, usePipelines } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({ meta: [{ title: "Overview — AdPulse" }] }),
  component: Overview,
});

type KpiCardData = { label: string; value: string; delta: string; up: boolean; Icon: typeof Activity; accent: "emerald" | "amber" | "rose" };

function Sparkline({ points }: { points: number[] }) {
  const data = points.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={data}>
        <Line type="monotone" dataKey="v" stroke="#34d399" strokeWidth={1.6} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function KpiCard({ k, i }: { k: KpiCardData; i: number }) {
  const accentColor = k.accent === "emerald" ? "from-emerald-400 to-emerald-600" : k.accent === "amber" ? "from-amber-400 to-amber-600" : "from-rose-400 to-rose-600";
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.06 }}>
      <GlassCard className="relative overflow-hidden p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{k.label}</p>
            <p className="mt-2 text-4xl font-bold tabular-nums text-gradient">{k.value}</p>
          </div>
          <div className="rounded-xl bg-white/[0.04] p-2 ring-1 ring-white/5">
            <k.Icon className="h-4 w-4 text-gray-300" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className={`inline-flex items-center gap-1 text-xs font-medium ${k.up ? "text-emerald-400" : "text-rose-400"}`}>
            {k.up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />} {k.delta}
          </span>
          <div className="w-24 opacity-80"><Sparkline points={[4, 6, 5, 8, 7, 9, 11, 10, 13, 14, 12, 16]} /></div>
        </div>
        <div className={`absolute inset-x-0 bottom-0 h-px bg-gradient-to-r ${accentColor} opacity-70`} />
      </GlassCard>
    </motion.div>
  );
}

function PerformanceChart({ data }: { data: any[] }) {
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-200">Campaign Performance</h3>
          <p className="text-xs text-gray-500">Engagement over the last 30 days</p>
        </div>
        <div className="flex gap-1.5 text-[11px]">
          {["7D", "30D", "90D"].map((p, i) => (
            <button key={p} className={`rounded-md px-2 py-1 ${i === 1 ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30" : "text-gray-400 hover:text-white"}`}>{p}</button>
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
          <Tooltip contentStyle={{ background: "rgba(15,15,20,0.9)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, backdropFilter: "blur(12px)" }} labelStyle={{ color: "#9ca3af", fontSize: 11 }} />
          <Area type="monotone" dataKey="impressions" stroke="#10b981" strokeWidth={2} fill="url(#gImp)" />
          <Area type="monotone" dataKey="clicks" stroke="#fbbf24" strokeWidth={2} fill="url(#gClk)" />
        </AreaChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}

function CampaignMiniBar({ data }: { data: number[] }) {
  const arr = data.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={48}>
      <BarChart data={arr}><Bar dataKey="v" radius={2} fill="#34d399" /></BarChart>
    </ResponsiveContainer>
  );
}

function ActiveCampaigns({ campaignsData }: { campaignsData: any[] }) {
  const featured = campaignsData.filter((c) => String(c.status || "").toLowerCase() === "active").slice(0, 3);
  const variants = [[5, 7, 4, 8, 6, 9, 7], [4, 6, 8, 5, 7, 9, 8], [6, 5, 7, 8, 6, 7, 9]];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {featured.length === 0 && (
        <GlassCard className="p-5 md:col-span-3">
          <p className="text-sm text-gray-300">No active campaigns yet. Create one to start seeing live performance.</p>
        </GlassCard>
      )}
      {featured.map((c, i) => (
        <GlassCard key={c.id} className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-semibold leading-tight">{c.name}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={c.status} />
                <div className="flex gap-1">
                  {c.platforms.map((p) => <PlatformIcon key={p} platform={p} />)}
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
          <Button size="sm" variant="outline" className="mt-4 w-full glass border-white/10 hover:bg-white/[0.06]">View Details</Button>
        </GlassCard>
      ))}
    </div>
  );
}

function Recommendations({ recommendationsData }: { recommendationsData: any[] }) {
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-emerald-500/15 p-1.5"><Sparkles className="h-3.5 w-3.5 text-emerald-300" /></div>
          <h3 className="text-sm font-semibold">AI Recommendations</h3>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-gray-500">Updated 4m ago</span>
      </div>
      <div className="space-y-2.5">
        {recommendationsData.length === 0 && (
          <div className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5 text-sm text-gray-300">
            Recommendations will appear after analytics data sync and model scoring.
          </div>
        )}
        {recommendationsData.map((r) => (
          <div key={r.id} className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="mb-1.5 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">{r.tag}</span>
                <p className="text-sm text-gray-200">{r.text}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"><Check className="h-3.5 w-3.5" /></button>
                <button className="rounded-lg bg-white/5 p-1.5 text-gray-400 hover:bg-white/10"><X className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function ActivityFeed({ events }: { events: Array<{ id: string; type?: string; message?: string; status?: string; time?: string }> }) {
  const dot: Record<string, string> = { publish: "bg-emerald-400", lead: "bg-amber-400", model: "bg-sky-400", ai: "bg-purple-400", alert: "bg-rose-400" };
  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Recent Activity</h3>
        <a href="#" className="text-xs text-emerald-400 hover:underline">View all</a>
      </div>
      <ol className="space-y-3 scrollbar-thin max-h-72 overflow-y-auto pr-2">
        {events.map((a) => (
          <li key={a.id} className="flex items-start gap-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[a.type || ""] ?? "bg-gray-500"}`} />
            <div className="flex-1">
              <p className="text-sm text-gray-200">{a.message || "Pipeline event"}</p>
              <p className="text-[11px] text-gray-500">{a.time || a.status || "recently"}</p>
            </div>
          </li>
        ))}
        {events.length === 0 && <p className="text-sm text-gray-300">No recent pipeline activity yet.</p>}
      </ol>
    </GlassCard>
  );
}

function Overview() {
  const { user } = useUser();
  const { data: campaignData } = useCampaigns();
  const { data: analyticsData } = useAnalytics();
  const { data: recommendationsData } = useRecommendations();
  const { data: pipelineData } = usePipelines();

  const firstName = user?.firstName || user?.fullName?.split(" ")[0] || "there";

  const campaigns = campaignData?.items ?? [];
  const performanceData = analyticsData?.performance ?? [];
  const recommendations = recommendationsData?.items ?? [];
  const activityFeed = pipelineData?.events ?? [];
  const kpis: KpiCardData[] = [
    { label: "Total Campaigns", value: String(analyticsData?.kpis?.total_campaigns ?? 0), delta: "Live", up: true, Icon: Activity, accent: "emerald" },
    { label: "Total Reach", value: String(analyticsData?.kpis?.total_reach ?? 0), delta: "Live", up: true, Icon: Eye, accent: "emerald" },
    { label: "Average CTR", value: `${analyticsData?.kpis?.average_ctr ?? 0}%`, delta: `${analyticsData?.kpis?.ctr_change_pct ?? 0}%`, up: (analyticsData?.kpis?.ctr_change_pct ?? 0) >= 0, Icon: MousePointerClick, accent: "amber" },
    { label: "Revenue Impact", value: `₹${analyticsData?.kpis?.revenue_impact ?? 0}`, delta: `${analyticsData?.kpis?.reach_change_pct ?? 0}%`, up: (analyticsData?.kpis?.reach_change_pct ?? 0) >= 0, Icon: IndianRupee, accent: "rose" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <GlassCard className="relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 right-1/3 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-2 md:flex-row md:items-end">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-300">Welcome back, {firstName}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">Here's your <span className="text-gradient-emerald">marketing pulse</span>.</h1>
            <p className="mt-2 text-sm text-gray-400">
              {campaigns.filter(c => String(c.status).toLowerCase() === "active").length} active campaigns.{" "}
              AI pipeline ready.
            </p>
          </div>
          <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald"><TrendingUp className="mr-1.5 h-4 w-4" /> Launch campaign</Button>
        </div>
      </GlassCard>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}
      </div>

      {/* Chart + activity */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><PerformanceChart data={performanceData} /></div>
        <ActivityFeed events={activityFeed} />
      </div>

      {/* Active campaigns */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Active Campaigns</h2>
          <a href="/dashboard/campaigns" className="text-xs text-emerald-400 hover:underline">See all</a>
        </div>
        <ActiveCampaigns campaignsData={campaigns} />
      </div>

      {/* Recommendations */}
      <Recommendations recommendationsData={recommendations} />
    </div>
  );
}
