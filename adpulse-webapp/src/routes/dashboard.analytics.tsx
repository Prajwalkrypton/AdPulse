import { createFileRoute } from "@tanstack/react-router";
import { Calendar } from "lucide-react";
import { 
  Bar, 
  BarChart, 
  CartesianGrid, 
  Cell, 
  Line, 
  LineChart, 
  Pie, 
  PieChart, 
  ResponsiveContainer, 
  Tooltip, 
  XAxis, 
  YAxis, 
  Legend 
} from "recharts";
import { GlassCard } from "@/components/ap/glass-card";
import { useAnalytics, useCampaigns } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/analytics")({
  head: () => ({ meta: [{ title: "Analytics — AdPulse" }] }),
  component: AnalyticsPage,
});

const COLORS = ["#34d399", "#fbbf24", "#60a5fa", "#f472b6", "#fb7185"];

// ADDED: TypeScript interfaces so TS knows what your data looks like
interface AudienceSegment {
  name: string;
  value: number;
}

interface Campaign {
  id: string | number;
  name: string;
  reach: number;
  ctr: number;
  roas: number;
}

function SentimentGauge() {
  const value = 72; // positive %
  const angle = (value / 100) * 180;
  return (
    <GlassCard className="p-5">
      <h3 className="mb-1 text-sm font-semibold">Sentiment Analysis</h3>
      <p className="mb-4 text-xs text-gray-500">From 4,820 comments analyzed</p>
      <div className="relative mx-auto h-40 w-64">
        <svg viewBox="0 0 200 110" className="h-full w-full">
          <defs>
            <linearGradient id="gauge" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <path d="M 20 100 A 80 80 0 0 1 180 100" stroke="rgba(255,255,255,0.06)" strokeWidth="14" fill="none" strokeLinecap="round" />
          <path d="M 20 100 A 80 80 0 0 1 180 100" stroke="url(#gauge)" strokeWidth="14" fill="none" strokeLinecap="round"
            strokeDasharray={`${(angle / 180) * 251} 251`} />
          <circle cx={100 + 80 * Math.cos((Math.PI * (180 - angle)) / 180)} cy={100 - 80 * Math.sin((Math.PI * (180 - angle)) / 180)} r="5" fill="#fff" />
        </svg>
        <div className="absolute inset-x-0 bottom-1 text-center">
          <p className="text-3xl font-bold tabular-nums text-gradient-emerald">{value}%</p>
          <p className="text-[11px] uppercase tracking-wider text-gray-500">Positive</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div><p className="text-emerald-300 font-mono">72%</p><p className="text-gray-500">Positive</p></div>
        <div><p className="text-amber-300 font-mono">21%</p><p className="text-gray-500">Neutral</p></div>
        <div><p className="text-rose-300 font-mono">7%</p><p className="text-gray-500">Negative</p></div>
      </div>
    </GlassCard>
  );
}

function AnalyticsPage() {
  const { data: analyticsData } = useAnalytics();
  const { data: campaignData } = useCampaigns();

  const performanceData = analyticsData?.performance ?? [];
  const platformBreakdown = analyticsData?.platforms ?? [];
  
  // FIXED: Cast the default arrays so TS infers the types correctly
  const audienceSegments = (analyticsData?.audience ?? []) as AudienceSegment[];
  const campaigns = (campaignData?.items ?? []) as Campaign[];

  const tooltipStyle = { background: "rgba(15,15,20,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 };
  
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-gray-400">Performance signals from every platform, in one view.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl glass px-3 py-2 text-xs">
          <Calendar className="h-3.5 w-3.5 text-gray-400" />
          <span className="text-gray-300">Apr 1 — May 1, 2026</span>
        </div>
      </div>

      <GlassCard className="p-5">
        <h3 className="mb-4 text-sm font-semibold">Impressions, Clicks & Conversions</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={performanceData} margin={{ left: -10, right: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
            <Line type="monotone" dataKey="impressions" stroke="#34d399" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="clicks" stroke="#fbbf24" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="conversions" stroke="#60a5fa" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold">Platform Comparison</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={platformBreakdown}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
              <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
              <Bar dataKey="impressions" fill="#34d399" radius={[6, 6, 0, 0]} />
              <Bar dataKey="clicks" fill="#fbbf24" radius={[6, 6, 0, 0]} />
              <Bar dataKey="conversions" fill="#60a5fa" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="mb-4 text-sm font-semibold">Audience Breakdown</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={audienceSegments} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                {/* FIXED: Added types to map parameters */}
                {audienceSegments.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
            {/* FIXED: Added types to map parameters */}
            {audienceSegments.map((s: AudienceSegment, i: number) => (
              <div key={s.name} className="flex items-center gap-2 text-gray-400">
                <span className="h-2 w-2 rounded-sm" style={{ background: COLORS[i] }} />
                {s.name} <span className="ml-auto font-mono text-gray-200">{s.value}%</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold">Top Performing Campaigns</h3>
          <table className="w-full text-sm">
            <thead className="text-[10px] uppercase tracking-wider text-gray-500">
              <tr><th className="pb-2 text-left">Campaign</th><th className="pb-2 text-right">Reach</th><th className="pb-2 text-right">CTR</th><th className="pb-2 text-right">ROAS</th></tr>
            </thead>
            <tbody>
              {/* FIXED: Added types to filter, sort, and map parameters */}
              {campaigns
                .filter((c: Campaign) => c.ctr > 0)
                .sort((a: Campaign, b: Campaign) => b.ctr - a.ctr)
                .slice(0, 5)
                .map((c: Campaign) => (
                  <tr key={c.id} className="border-t border-white/5">
                    <td className="py-2.5">{c.name}</td>
                    <td className="py-2.5 text-right font-mono text-gray-300">{(c.reach / 1000).toFixed(1)}K</td>
                    <td className="py-2.5 text-right font-mono text-emerald-300">{c.ctr}%</td>
                    <td className="py-2.5 text-right font-mono text-amber-300">{c.roas}x</td>
                  </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
        <SentimentGauge />
      </div>
    </div>
  );
}