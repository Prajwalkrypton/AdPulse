import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Calendar, TrendingUp, TrendingDown, Eye, MousePointerClick, ShoppingCart, DollarSign } from "lucide-react";
import { OrbitRings } from "@/components/ap/three-scenes";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, Area, AreaChart,
} from "recharts";
import { GlassCard } from "@/components/ap/glass-card";
import { useAnalytics, useCampaigns } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/analytics")({
  head: () => ({ meta: [{ title: "Analytics â€” AdPulse" }] }),
  component: AnalyticsPage,
});

const COLORS = ["#34d399", "#fbbf24", "#60a5fa", "#f472b6", "#fb7185"];
const RANGES = ["7d", "30d", "90d"] as const;

interface AudienceSegment { name: string; value: number }
interface Campaign { id: string | number; name: string; reach: number; ctr: number; roas: number }

// â”€â”€ KPI card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function KpiCard({
  label, value, change, icon: Icon, color, index,
}: {
  label: string; value: string; change?: number;
  icon: typeof Eye; color: string; index: number;
}) {
  const up = (change ?? 0) >= 0;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07 }}>
      <GlassCard className="p-5 hover:ring-1 hover:ring-white/10 transition-all">
        <div className="flex items-start justify-between">
          <div className={cn("rounded-xl p-2", color)}>
            <Icon className="h-4 w-4 text-white" />
          </div>
          {change !== undefined && (
            <span className={cn("flex items-center gap-0.5 text-[11px] font-medium", up ? "text-emerald-300" : "text-rose-300")}>
              {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(change)}%
            </span>
          )}
        </div>
        <p className="mt-4 text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</p>
      </GlassCard>
    </motion.div>
  );
}

// â”€â”€ Sentiment gauge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function SentimentGauge() {
  const value = 72;
  const angle = (value / 100) * 180;
  return (
    <GlassCard className="p-5">
      <h3 className="mb-1 text-sm font-semibold">Sentiment Analysis</h3>
      <p className="mb-4 text-xs text-gray-500">From 4,820 comments analyzed</p>
      <div className="relative mx-auto h-40 w-64">
        <svg viewBox="0 0 200 110" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id="gauge2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <path d="M 20 100 A 80 80 0 0 1 180 100" stroke="rgba(255,255,255,0.06)" strokeWidth="14" fill="none" strokeLinecap="round" />
          <motion.path d="M 20 100 A 80 80 0 0 1 180 100"
            stroke="url(#gauge2)" strokeWidth="14" fill="none" strokeLinecap="round"
            initial={{ strokeDasharray: "0 251" }}
            animate={{ strokeDasharray: `${(angle / 180) * 251} 251` }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
          <motion.circle
            initial={{ cx: 20, cy: 100 }}
            animate={{
              cx: 100 + 80 * Math.cos((Math.PI * (180 - angle)) / 180),
              cy: 100 - 80 * Math.sin((Math.PI * (180 - angle)) / 180),
            }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            r="5" fill="#fff"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 text-center">
          <p className="text-3xl font-bold tabular-nums text-emerald-300">{value}%</p>
          <p className="text-[11px] uppercase tracking-wider text-gray-500">Positive</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div><p className="text-emerald-300 font-mono font-semibold">72%</p><p className="text-gray-500">Positive</p></div>
        <div><p className="text-amber-300 font-mono font-semibold">21%</p><p className="text-gray-500">Neutral</p></div>
        <div><p className="text-rose-300 font-mono font-semibold">7%</p><p className="text-gray-500">Negative</p></div>
      </div>
    </GlassCard>
  );
}

// â”€â”€ Main page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AnalyticsPage() {
  const [range, setRange] = useState<(typeof RANGES)[number]>("30d");
  const { data: analyticsData } = useAnalytics();
  const { data: campaignData } = useCampaigns();

  const performanceData = analyticsData?.performance ?? [];
  const platformBreakdown = analyticsData?.platforms ?? [];
  const audienceSegments = (analyticsData?.audience ?? []) as AudienceSegment[];
  const campaigns = (campaignData?.items ?? []) as Campaign[];

  const tooltipStyle = {
    background: "rgba(10,10,15,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 12,
    fontSize: 11,
  };

  const kpis = [
    { label: "Total impressions", value: "2.4M", change: 18, icon: Eye, color: "bg-blue-500/20" },
    { label: "Total clicks", value: "84.2K", change: 12, icon: MousePointerClick, color: "bg-emerald-500/20" },
    { label: "Conversions", value: "3,210", change: -4, icon: ShoppingCart, color: "bg-violet-500/20" },
    { label: "Ad spend", value: "â‚¹1.2L", change: 6, icon: DollarSign, color: "bg-amber-500/20" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <OrbitRings className="pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14]/90 via-[#0B0F14]/70 to-[#0B0F14]/40" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Live Data</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-gray-400">Performance signals from every platform, in one view.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Date range */}
          <div className="flex rounded-xl ring-1 ring-white/10 overflow-hidden">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium transition-colors",
                  range === r ? "bg-emerald-500/15 text-emerald-300" : "text-gray-400 hover:text-white hover:bg-white/5",
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl glass px-3 py-1.5 text-xs text-gray-400">
            <Calendar className="h-3.5 w-3.5" />
            Apr 1 â€” May 1, 2026
          </div>
        </div>
        </div>
      </GlassCard>

      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, i) => <KpiCard key={k.label} {...k} index={i} />)}
      </div>

      {/* Main chart */}
      <GlassCard className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Impressions, Clicks & Conversions</h3>
          <div className="flex items-center gap-3 text-[11px] text-gray-500">
            {["impressions", "clicks", "conversions"].map((k, i) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} />
                <span className="capitalize">{k}</span>
              </span>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={performanceData} margin={{ left: -10, right: 5 }}>
            <defs>
              {["impressions", "clicks", "conversions"].map((k, i) => (
                <linearGradient key={k} id={`grad_${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS[i]} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={COLORS[i]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area type="monotone" dataKey="impressions" stroke={COLORS[0]} fill="url(#grad_impressions)" strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="clicks" stroke={COLORS[1]} fill="url(#grad_clicks)" strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="conversions" stroke={COLORS[2]} fill="url(#grad_conversions)" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </GlassCard>

      {/* Platform + Audience */}
      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold">Platform Comparison</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={platformBreakdown}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
              <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
              <Bar dataKey="impressions" fill="#34d399" radius={[6, 6, 0, 0]} name="Impressions" />
              <Bar dataKey="clicks" fill="#fbbf24" radius={[6, 6, 0, 0]} name="Clicks" />
              <Bar dataKey="conversions" fill="#60a5fa" radius={[6, 6, 0, 0]} name="Conversions" />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="mb-4 text-sm font-semibold">Audience Breakdown</h3>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={audienceSegments} dataKey="value" nameKey="name" innerRadius={45} outerRadius={72} paddingAngle={3}>
                {audienceSegments.map((_: AudienceSegment, i: number) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
            {audienceSegments.map((s: AudienceSegment, i: number) => (
              <div key={s.name} className="flex items-center gap-1.5 text-gray-400">
                <span className="h-2 w-2 rounded-sm shrink-0" style={{ background: COLORS[i] }} />
                <span className="truncate">{s.name}</span>
                <span className="ml-auto font-mono text-gray-200">{s.value}%</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Campaigns + Sentiment */}
      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard hover={false} className="overflow-hidden p-0 lg:col-span-2">
          <div className="border-b border-white/5 px-5 py-3">
            <h3 className="text-sm font-semibold">Top Performing Campaigns</h3>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-5 py-2.5 text-left text-[10px] font-medium uppercase tracking-wider text-gray-500">Campaign</th>
                <th className="px-5 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-gray-500">Reach</th>
                <th className="px-5 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-gray-500">CTR</th>
                <th className="px-5 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-gray-500">ROAS</th>
              </tr>
            </thead>
            <tbody>
              {campaigns
                .filter((c: Campaign) => c.ctr > 0)
                .sort((a: Campaign, b: Campaign) => b.ctr - a.ctr)
                .slice(0, 5)
                .map((c: Campaign, i: number) => (
                  <tr key={c.id} className="border-b border-white/[0.04] transition-colors hover:bg-white/[0.02] last:border-0">
                    <td className="px-5 py-3 font-medium text-gray-200">{c.name}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-gray-400">{(c.reach / 1000).toFixed(1)}K</td>
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
                        {c.ctr}%
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-amber-300">{c.roas}x</td>
                  </tr>
                ))}
              {campaigns.filter((c: Campaign) => c.ctr > 0).length === 0 && (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-sm text-gray-500">No campaign data available.</td></tr>
              )}
            </tbody>
          </table>
        </GlassCard>
        <SentimentGauge />
      </div>
    </div>
  );
}


