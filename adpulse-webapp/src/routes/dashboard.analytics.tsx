import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar, TrendingUp, TrendingDown, Eye, MousePointerClick,
  ShoppingCart, DollarSign, Brain, Sparkles, AlertTriangle,
  CheckCircle2, Star,
} from "lucide-react";
import { OrbitRings } from "@/components/ap/three-scenes";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend,
  Area, AreaChart, ComposedChart, Scatter, ScatterChart, ZAxis,
  ReferenceLine,
} from "recharts";
import { GlassCard } from "@/components/ap/glass-card";
import { useAnalytics, useCampaigns } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

const API_BASE = (import.meta.env.VITE_API_URL ?? "") + "/api/v1";

export const Route = createFileRoute("/dashboard/analytics")({
  head: () => ({ meta: [{ title: "Analytics – AdPulse" }] }),
  component: AnalyticsPage,
});

const COLORS = ["#34d399", "#fbbf24", "#60a5fa", "#f472b6", "#fb7185"];
const RANGES = ["7d", "30d", "90d"] as const;

const QUADRANT_STYLE: Record<string, { color: string; label: string; desc: string }> = {
  star:          { color: "#fbbf24", label: "Stars",          desc: "High growth · High share" },
  cash_cow:      { color: "#34d399", label: "Cash Cows",      desc: "Low growth · High share" },
  question_mark: { color: "#60a5fa", label: "Question Marks", desc: "High growth · Low share" },
  dog:           { color: "#f472b6", label: "Dogs",           desc: "Low growth · Low share" },
};

const VERDICT_STYLE: Record<string, { color: string; icon: typeof CheckCircle2 }> = {
  excellent:     { color: "text-emerald-300", icon: CheckCircle2 },
  good:          { color: "text-blue-300",    icon: CheckCircle2 },
  needs_attention:{ color: "text-amber-300",  icon: AlertTriangle },
  critical:      { color: "text-rose-300",    icon: AlertTriangle },
};

interface AudienceSegment { name: string; value: number }
interface Campaign { id: string | number; name: string; reach: number; ctr: number; roas: number }
interface BcgProduct { id: string; name: string; market_share: number; growth_rate: number; revenue: number; quadrant: string }

// ── KPI card ──────────────────────────────────────────────────────────────────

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

// ── Sentiment gauge ────────────────────────────────────────────────────────────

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

// ── BCG Matrix ────────────────────────────────────────────────────────────────

type GetToken = () => Promise<string | null>;

function BcgMatrix({ storeId, getToken }: { storeId: string; getToken: GetToken }) {
  const { data, isLoading } = useQuery({
    queryKey: ["bcg", storeId],
    queryFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API_BASE}/analytics/bcg?store_id=${storeId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return r.json();
    },
    staleTime: 300_000,
  });

  const products: BcgProduct[] = data?.products ?? [];
  const share_th = data?.thresholds?.share ?? 1.0;
  const growth_th = data?.thresholds?.growth ?? 10.0;

  const tooltipStyle = {
    background: "rgba(10,10,15,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 12,
    fontSize: 11,
  };

  const CustomDot = (props: {
    cx?: number; cy?: number; payload?: BcgProduct;
  }) => {
    const { cx = 0, cy = 0, payload } = props;
    if (!payload) return null;
    const style = QUADRANT_STYLE[payload.quadrant] ?? QUADRANT_STYLE.dog;
    const r = Math.max(8, Math.min(22, Math.sqrt(payload.revenue / 800)));
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill={style.color} fillOpacity={0.25} stroke={style.color} strokeWidth={1.5} />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize={9} fill="#fff" fontWeight={600}>
          {payload.name.split(" ")[0]}
        </text>
      </g>
    );
  };

  return (
    <GlassCard className="p-5">
      <div className="mb-1 flex items-center gap-2">
        <h3 className="text-sm font-semibold">BCG Product Matrix</h3>
        <span className="text-[10px] text-gray-500 bg-white/5 rounded-full px-2 py-0.5">Portfolio Analysis</span>
      </div>
      <p className="mb-4 text-xs text-gray-500">Relative market share vs. growth rate — bubble size = revenue</p>

      {/* Quadrant labels */}
      <div className="mb-2 grid grid-cols-2 gap-1.5 text-[10px]">
        {Object.entries(QUADRANT_STYLE).map(([k, v]) => (
          <div key={k} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: v.color }} />
            <span className="font-semibold" style={{ color: v.color }}>{v.label}</span>
            <span className="text-gray-500">— {v.desc}</span>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="h-[300px] animate-pulse rounded-xl bg-white/5" />
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <ScatterChart margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis
              type="number" dataKey="market_share" name="Rel. Market Share"
              domain={[0, 2.5]} stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false}
              label={{ value: "Market Share →", position: "insideBottom", offset: -2, fontSize: 10, fill: "#6b7280" }}
            />
            <YAxis
              type="number" dataKey="growth_rate" name="Growth Rate %"
              domain={[0, 30]} stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false}
              label={{ value: "Growth % →", angle: -90, position: "insideLeft", offset: 15, fontSize: 10, fill: "#6b7280" }}
            />
            <ZAxis type="number" dataKey="revenue" range={[60, 400]} />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ strokeDasharray: "3 3", stroke: "rgba(255,255,255,0.1)" }}
              content={({ payload }) => {
                if (!payload?.length) return null;
                const p = payload[0].payload as BcgProduct;
                const s = QUADRANT_STYLE[p.quadrant] ?? QUADRANT_STYLE.dog;
                return (
                  <div style={tooltipStyle} className="p-2.5 text-xs">
                    <p className="font-semibold text-white mb-1">{p.name}</p>
                    <p style={{ color: s.color }}>{s.label}</p>
                    <p className="text-gray-400">Share: {p.market_share.toFixed(2)} · Growth: {p.growth_rate}%</p>
                    <p className="text-gray-400">Revenue: ₹{(p.revenue / 1000).toFixed(1)}K · CTR: {p.ctr}%</p>
                  </div>
                );
              }}
            />
            <ReferenceLine x={share_th} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
            <ReferenceLine y={growth_th} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
            <Scatter data={products} shape={<CustomDot />} />
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </GlassCard>
  );
}

// ── Stock-market style chart ───────────────────────────────────────────────────

function StockChart({ storeId, getToken }: { storeId: string; getToken: GetToken }) {
  const { data, isLoading } = useQuery({
    queryKey: ["stock-series", storeId],
    queryFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API_BASE}/analytics/stock-series?store_id=${storeId}&days=30`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return r.json();
    },
    staleTime: 300_000,
  });

  const series = data?.series ?? [];

  const tooltipStyle = {
    background: "rgba(10,10,15,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 12,
    fontSize: 11,
  };

  return (
    <GlassCard className="p-5">
      <div className="mb-1 flex items-center gap-2">
        <h3 className="text-sm font-semibold">Engagement OHLC — 30d</h3>
        <span className="text-[10px] text-gray-500 bg-white/5 rounded-full px-2 py-0.5">Market-style</span>
      </div>
      <p className="mb-3 text-xs text-gray-500">Engagement as open/high/low/close · volume bars · MA7 &amp; MA14</p>
      <div className="mb-2 flex items-center gap-4 text-[10px]">
        {[
          { color: "#34d399", label: "Close" },
          { color: "#fbbf24", label: "MA 7d" },
          { color: "#60a5fa", label: "MA 14d" },
          { color: "rgba(99,102,241,0.5)", label: "Volume" },
        ].map(({ color, label }) => (
          <span key={label} className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: color }} />
            <span className="text-gray-400">{label}</span>
          </span>
        ))}
      </div>

      {isLoading ? (
        <div className="h-[320px] animate-pulse rounded-xl bg-white/5" />
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={series} margin={{ left: -10, right: 10 }}>
            <defs>
              <linearGradient id="closeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#34d399" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={10} tickLine={false} axisLine={false}
              tickFormatter={(v: string) => v.slice(5)} interval={4} />
            <YAxis yAxisId="price" stroke="#6b7280" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis yAxisId="vol" orientation="right" stroke="#6b7280" fontSize={10} tickLine={false} axisLine={false}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
            <Tooltip contentStyle={tooltipStyle}
              content={({ payload, label }) => {
                if (!payload?.length) return null;
                const d = payload[0]?.payload;
                return (
                  <div style={tooltipStyle} className="p-2.5 text-xs space-y-0.5">
                    <p className="font-semibold text-white">{label}</p>
                    <p className="text-gray-400">O: <span className="text-white">{d?.open?.toFixed(0)}</span> H: <span className="text-emerald-300">{d?.high?.toFixed(0)}</span> L: <span className="text-rose-300">{d?.low?.toFixed(0)}</span> C: <span className="text-white">{d?.close?.toFixed(0)}</span></p>
                    <p className="text-gray-400">Volume: <span className="text-violet-300">{d?.volume?.toLocaleString()}</span></p>
                    <p className="text-gray-400">MA7: <span className="text-amber-300">{d?.ma7?.toFixed(0)}</span> · MA14: <span className="text-blue-300">{d?.ma14?.toFixed(0)}</span></p>
                  </div>
                );
              }}
            />
            {/* High-Low candle effect using error bars via two areas */}
            <Area yAxisId="price" type="monotone" dataKey="high" stroke="none" fill="rgba(52,211,153,0.06)" />
            <Area yAxisId="price" type="monotone" dataKey="low" stroke="none" fill="rgba(10,10,15,1)" />
            <Area yAxisId="price" type="monotone" dataKey="close"
              stroke="#34d399" strokeWidth={2} fill="url(#closeGrad)" dot={false} />
            <Line yAxisId="price" type="monotone" dataKey="ma7"
              stroke="#fbbf24" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
            <Line yAxisId="price" type="monotone" dataKey="ma14"
              stroke="#60a5fa" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
            <Bar yAxisId="vol" dataKey="volume" fill="rgba(99,102,241,0.35)" radius={[2, 2, 0, 0]} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </GlassCard>
  );
}

// ── Groq AI Validation panel ───────────────────────────────────────────────────

function AiValidationPanel({ kpis, getToken }: { kpis: Record<string, number>; getToken: GetToken }) {
  const [triggered, setTriggered] = useState(false);

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["ai-validate", JSON.stringify(kpis)],
    queryFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API_BASE}/analytics/ai-validate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ kpis, period_days: 30 }),
      });
      return r.json();
    },
    enabled: triggered,
    staleTime: 300_000,
  });

  const verdict = data?.verdict ?? null;
  const style = verdict ? (VERDICT_STYLE[verdict] ?? VERDICT_STYLE.good) : null;
  const Icon = style?.icon ?? Sparkles;

  return (
    <GlassCard className="p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold">Groq AI Validation</h3>
        </div>
        <button
          onClick={() => { setTriggered(true); refetch(); }}
          disabled={isFetching}
          className="flex items-center gap-1.5 rounded-xl bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-300 hover:bg-violet-500/25 transition-colors disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isFetching ? "Analyzing…" : "Run Analysis"}
        </button>
      </div>

      <AnimatePresence>
        {!triggered && !data && (
          <p className="text-xs text-gray-500 py-4 text-center">Click "Run Analysis" to get Groq AI validation of your current KPIs.</p>
        )}
        {isFetching && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2 py-2">
            {[80, 60, 70, 50].map((w, i) => (
              <div key={i} className={`h-3 animate-pulse rounded-full bg-white/8`} style={{ width: `${w}%` }} />
            ))}
          </motion.div>
        )}
        {data && !isFetching && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            {/* Score + verdict */}
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 shrink-0">
                <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3.8" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke={style?.color?.replace("text-", "") === "emerald-300" ? "#34d399" : "#a78bfa"} strokeWidth="3.8"
                    strokeDasharray={`${(data.score / 100) * 100} 100`} strokeLinecap="round" />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">{data.score}</span>
              </div>
              <div>
                <div className={cn("flex items-center gap-1.5 font-semibold text-sm capitalize", style?.color)}>
                  <Icon className="h-4 w-4" />
                  {verdict?.replace("_", " ")}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">{data.bcg_hint}</p>
              </div>
            </div>

            {/* Signals */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">Positive Signals</p>
              <div className="space-y-1">
                {(data.signals ?? []).map((s: string, i: number) => (
                  <div key={i} className="flex items-start gap-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    {s}
                  </div>
                ))}
              </div>
            </div>

            {/* Risks */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">Risk Flags</p>
              <div className="space-y-1">
                {(data.risks ?? []).map((r: string, i: number) => (
                  <div key={i} className="flex items-start gap-1.5 text-xs text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    {r}
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendation */}
            <div className="rounded-xl bg-violet-500/10 px-3 py-2.5 text-xs text-violet-200 leading-relaxed border border-violet-500/20">
              <Star className="inline h-3 w-3 mr-1 text-violet-400" />
              {data.recommendation}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

function AnalyticsPage() {
  const { getToken, isLoaded } = useAuth();
  const [range, setRange] = useState<(typeof RANGES)[number]>("30d");
  const { data: analyticsData } = useAnalytics();
  const { data: campaignData } = useCampaigns();

  const STORE_ID = "00000000-0000-0000-0000-000000000001";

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
    { label: "Ad spend", value: "₹1.2L", change: 6, icon: DollarSign, color: "bg-amber-500/20" },
  ];

  const kpiNums = {
    total_impressions: 2400000,
    total_clicks: 84200,
    conversions: 3210,
    ad_spend: 120000,
    average_ctr: analyticsData?.kpis?.average_ctr ?? 3.5,
    active_campaigns: analyticsData?.kpis?.active_campaigns ?? 4,
    revenue_impact: analyticsData?.kpis?.revenue_impact ?? 384000,
  };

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
              Apr 1 – May 1, 2026
            </div>
          </div>
        </div>
      </GlassCard>

      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, i) => <KpiCard key={k.label} {...k} index={i} />)}
      </div>

      {/* Stock-market engagement chart */}
      {isLoaded && <StockChart storeId={STORE_ID} getToken={getToken} />}

      {/* Main area chart */}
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

      {/* BCG Matrix full width */}
      {isLoaded && <BcgMatrix storeId={STORE_ID} getToken={getToken} />}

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

      {/* Campaigns + Sentiment + AI Validation */}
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
                .map((c: Campaign) => (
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

      {/* AI Validation panel */}
      {isLoaded && <AiValidationPanel kpis={kpiNums} getToken={getToken} />}
    </div>
  );
}
