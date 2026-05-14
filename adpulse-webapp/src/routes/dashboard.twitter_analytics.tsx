import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  Twitter, RefreshCw, Download, Loader2, Send, Sparkles,
  TrendingUp, Heart, Repeat2, MessageCircle, Users, BarChart2,
  Table, Brain, Megaphone, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Textarea } from "@/components/ui/textarea";
import { SocialGraph } from "@/components/ap/three-scenes";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/twitter_analytics")({
  head: () => ({ meta: [{ title: "Twitter Analytics — AdPulse" }] }),
  component: TwitterAnalyticsPage,
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function exportCSV(tweets: any[]) {
  const headers = ["text", "likes", "retweets", "replies", "created_at"];
  const escape = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = tweets.map((t) => headers.map((h) => escape(t[h])).join(","));
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: "twitter_analytics.csv",
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

const CHART_TOOLTIP_STYLE = {
  contentStyle: { background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 11 },
  labelStyle: { color: "#9ca3af" },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, color = "text-emerald-400" }: any) {
  return (
    <GlassCard className="p-4 flex items-center gap-3">
      <div className={cn("rounded-xl p-2.5 bg-white/5", color.replace("text-", "bg-").replace("400", "500/10"))}>
        <Icon className={cn("h-4 w-4", color)} />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-lg font-bold text-white">{value ?? "—"}</p>
      </div>
    </GlassCard>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const TABS = ["Overview", "Charts", "Data", "Feed", "AI Insights", "Publish"] as const;
type Tab = typeof TABS[number];

function TweetCard({ tweet, username }: { tweet: any; username: string }) {
  const date = tweet.created_at
    ? new Date(tweet.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
  return (
    <div className="rounded-2xl border border-[#1d9bf0]/15 bg-[#0d1117] p-4 space-y-3 hover:border-[#1d9bf0]/30 transition-colors">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#1d9bf0] to-[#0d5f9e] flex items-center justify-center shrink-0">
          <Twitter className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">@{username || "user"}</p>
          <p className="text-[11px] text-gray-500">{date}</p>
        </div>
      </div>
      <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{tweet.text}</p>
      <div className="flex items-center gap-5 pt-1 border-t border-white/[0.04]">
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-rose-400 transition-colors cursor-default">
          <Heart className="h-3.5 w-3.5" /> {tweet.likes ?? 0}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-emerald-400 transition-colors cursor-default">
          <Repeat2 className="h-3.5 w-3.5" /> {tweet.retweets ?? 0}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#1d9bf0] transition-colors cursor-default">
          <MessageCircle className="h-3.5 w-3.5" /> {tweet.replies ?? 0}
        </span>
        {tweet.id && (
          <a
            href={`https://x.com/${username}/status/${tweet.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-[11px] text-[#1d9bf0]/60 hover:text-[#1d9bf0] transition-colors"
          >
            View on X ↗
          </a>
        )}
      </div>
    </div>
  );
}

function TwitterAnalyticsPage() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  const [maxTweets, setMaxTweets] = useState(10);
  const [tone, setTone] = useState("professional");
  const [captionDraft, setCaptionDraft] = useState("");
  const [captionMeta, setCaptionMeta] = useState<any>(null);
  const [captionError, setCaptionError] = useState("");
  const [captionLoading, setCaptionLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishResult, setPublishResult] = useState<any>(null);
  const [sortCol, setSortCol] = useState<"likes" | "retweets" | "replies">("likes");

  const fetchAnalytics = async () => {
    const token = await getToken();
    if (!token) throw new Error("Sign in to run Twitter analytics.");
    const res = await fetch("/api/v1/twitter/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ max_tweets: maxTweets }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail ?? "Failed to fetch analytics");
    }
    return res.json();
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["twitter-analytics", maxTweets],
    queryFn: fetchAnalytics,
    enabled: false,
    retry: false,
  });

  const tweets: any[] = data?.tweets ?? [];
  const profile: any  = data?.profile ?? {};
  const analysis: any = data?.analysis ?? {};
  const audience: any = data?.audience ?? {};

  // Derived chart data
  const engagementData = useMemo(() =>
    tweets.map((t, i) => ({
      name: `T${i + 1}`,
      likes: t.likes ?? 0,
      retweets: t.retweets ?? 0,
      replies: t.replies ?? 0,
      total: (t.likes ?? 0) + (t.retweets ?? 0) + (t.replies ?? 0),
    })),
    [tweets]
  );

  const sortedTweets = useMemo(
    () => [...tweets].sort((a, b) => (b[sortCol] ?? 0) - (a[sortCol] ?? 0)),
    [tweets, sortCol]
  );

  const generateCaption = async () => {
    if (!data) { setCaptionError("Run analytics first."); return; }
    setCaptionLoading(true); setCaptionError("");
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          topic: profile?.platform_username || "Connected Twitter account",
          analysis, tweets, tone,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate caption");
      const draft = await res.json();
      const tags = draft.hashtags?.length ? `\n\n${draft.hashtags.join(" ")}` : "";
      setCaptionDraft(`${draft.caption}${tags}`.trim());
      setCaptionMeta(draft);
    } catch (e: any) {
      setCaptionError(e.message);
    } finally { setCaptionLoading(false); }
  };

  const publishCaption = async () => {
    if (!captionDraft.trim()) { setCaptionError("Generate or enter a caption first."); return; }
    setPublishLoading(true); setCaptionError("");
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: captionDraft }),
      });
      if (!res.ok) throw new Error("Failed to publish tweet");
      setPublishResult(await res.json());
    } catch (e: any) {
      setCaptionError(e.message);
    } finally { setPublishLoading(false); }
  };

  return (
    <div className="space-y-5 max-w-6xl pb-10">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-5">
        <SocialGraph className="pointer-events-none absolute right-0 top-0 h-full w-56 opacity-70" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Twitter className="h-5 w-5 text-[#1d9bf0]" />
              <span className="text-[10px] uppercase tracking-widest text-gray-500 font-medium">X / Twitter</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Twitter Analytics</h1>
            {profile?.platform_username && (
              <p className="mt-0.5 text-sm text-gray-400">@{profile.platform_username}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              className="glass border border-white/10 rounded-lg px-2 py-1.5 text-xs text-gray-300 bg-transparent"
              value={maxTweets}
              onChange={(e) => setMaxTweets(Number(e.target.value))}
            >
              {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n} tweets</option>)}
            </select>
            <Button
              size="sm"
              className="bg-[#1d9bf0] text-white hover:bg-[#1a8cd8]"
              onClick={() => { refetch(); setTab("Overview"); }}
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
              {isLoading ? "Fetching…" : "Run Analysis"}
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {(error as Error).message} — ensure your Twitter account is linked in{" "}
          <a href="/dashboard/settings" className="underline">Settings</a>.
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-white/[0.03] p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
              tab === t ? "bg-[#1d9bf0]/20 text-[#1d9bf0] ring-1 ring-[#1d9bf0]/30" : "text-gray-500 hover:text-gray-300"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          {/* ── OVERVIEW ─────────────────────────────────────────────────── */}
          {tab === "Overview" && (
            <div className="space-y-5">
              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard icon={Users}     label="Followers"   value={audience?.followers_count?.toLocaleString()} color="text-[#1d9bf0]" />
                <StatCard icon={Heart}     label="Total Likes" value={tweets.reduce((s, t) => s + (t.likes ?? 0), 0).toLocaleString()} color="text-rose-400" />
                <StatCard icon={Repeat2}   label="Total RTs"   value={tweets.reduce((s, t) => s + (t.retweets ?? 0), 0).toLocaleString()} color="text-emerald-400" />
                <StatCard icon={TrendingUp} label="Avg Engagement" value={tweets.length ? Math.round(tweets.reduce((s, t) => s + (t.likes ?? 0) + (t.retweets ?? 0), 0) / tweets.length) : "—"} color="text-amber-400" />
              </div>
              {/* Profile + top tweet */}
              <div className="grid md:grid-cols-2 gap-4">
                <GlassCard className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Profile</p>
                  {profile?.platform_username ? (
                    <>
                      <div className="flex items-center gap-3">
                        {profile.avatar_url && <img src={profile.avatar_url} className="h-10 w-10 rounded-full" alt="" />}
                        <div>
                          <p className="font-semibold text-white">{profile.name || profile.platform_username}</p>
                          <p className="text-xs text-gray-500">@{profile.platform_username}</p>
                        </div>
                      </div>
                      {profile.bio && <p className="text-xs text-gray-400 leading-relaxed">{profile.bio}</p>}
                    </>
                  ) : <p className="text-sm text-gray-600">Run analysis to see profile data</p>}
                </GlassCard>
                <GlassCard className="p-4 space-y-2">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Top Tweet</p>
                  {tweets.length > 0 ? (() => {
                    const top = [...tweets].sort((a, b) => ((b.likes ?? 0) + (b.retweets ?? 0)) - ((a.likes ?? 0) + (a.retweets ?? 0)))[0];
                    return (
                      <div className="space-y-2">
                        <p className="text-sm text-white leading-relaxed">{top.text}</p>
                        <div className="flex gap-4 text-xs text-gray-500">
                          <span><Heart className="h-3 w-3 inline mr-1 text-rose-400" />{top.likes}</span>
                          <span><Repeat2 className="h-3 w-3 inline mr-1 text-emerald-400" />{top.retweets}</span>
                          <span><MessageCircle className="h-3 w-3 inline mr-1 text-[#1d9bf0]" />{top.replies}</span>
                        </div>
                      </div>
                    );
                  })() : <p className="text-sm text-gray-600">—</p>}
                </GlassCard>
              </div>
            </div>
          )}

          {/* ── CHARTS ───────────────────────────────────────────────────── */}
          {tab === "Charts" && (
            <div className="space-y-4">
              {engagementData.length === 0 ? (
                <div className="py-16 text-center text-gray-600 text-sm">Run analysis to generate charts</div>
              ) : (
                <>
                  <GlassCard className="p-4">
                    <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Engagement Timeline</p>
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={engagementData} {...CHART_TOOLTIP_STYLE}>
                        <defs>
                          <linearGradient id="glikes"    x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4}/><stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/></linearGradient>
                          <linearGradient id="grts"      x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                          <linearGradient id="greplies"  x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1d9bf0" stopOpacity={0.4}/><stop offset="95%" stopColor="#1d9bf0" stopOpacity={0}/></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <Tooltip {...CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area type="monotone" dataKey="likes"    stroke="#f43f5e" fill="url(#glikes)"   strokeWidth={2} />
                        <Area type="monotone" dataKey="retweets" stroke="#10b981" fill="url(#grts)"     strokeWidth={2} />
                        <Area type="monotone" dataKey="replies"  stroke="#1d9bf0" fill="url(#greplies)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </GlassCard>

                  <GlassCard className="p-4">
                    <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Total Engagement per Tweet</p>
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={engagementData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <Tooltip {...CHART_TOOLTIP_STYLE} />
                        <Bar dataKey="total" fill="#1d9bf0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </GlassCard>

                  <GlassCard className="p-4">
                    <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Likes vs Retweets (Stock-Style)</p>
                    <ResponsiveContainer width="100%" height={160}>
                      <LineChart data={engagementData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                        <Tooltip {...CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="likes"    stroke="#f43f5e" strokeWidth={2} dot={{ r: 3, fill: "#f43f5e" }} />
                        <Line type="monotone" dataKey="retweets" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: "#10b981" }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </GlassCard>
                </>
              )}
            </div>
          )}

          {/* ── DATA TABLE ───────────────────────────────────────────────── */}
          {tab === "Data" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {(["likes","retweets","replies"] as const).map((col) => (
                    <button
                      key={col}
                      onClick={() => setSortCol(col)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors border",
                        sortCol === col ? "bg-[#1d9bf0]/15 text-[#1d9bf0] border-[#1d9bf0]/30" : "border-white/10 text-gray-500 hover:text-gray-300"
                      )}
                    >
                      Sort: {col}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="glass border-white/10"
                  onClick={() => exportCSV(sortedTweets)}
                  disabled={!sortedTweets.length}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                </Button>
              </div>
              {sortedTweets.length === 0 ? (
                <div className="py-16 text-center text-gray-600 text-sm">Run analysis to populate table</div>
              ) : (
                <GlassCard className="overflow-hidden p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/5 bg-white/[0.02]">
                          <th className="px-4 py-2.5 text-left text-gray-500 font-medium">#</th>
                          <th className="px-4 py-2.5 text-left text-gray-500 font-medium">Tweet</th>
                          <th className="px-4 py-2.5 text-right text-gray-500 font-medium">Likes</th>
                          <th className="px-4 py-2.5 text-right text-gray-500 font-medium">RTs</th>
                          <th className="px-4 py-2.5 text-right text-gray-500 font-medium">Replies</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedTweets.map((t, i) => (
                          <tr key={t.id ?? i} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                            <td className="px-4 py-2.5 text-gray-600 font-mono">{i + 1}</td>
                            <td className="px-4 py-2.5 text-gray-300 max-w-xs truncate">{t.text}</td>
                            <td className="px-4 py-2.5 text-right text-rose-400 font-mono">{t.likes ?? 0}</td>
                            <td className="px-4 py-2.5 text-right text-emerald-400 font-mono">{t.retweets ?? 0}</td>
                            <td className="px-4 py-2.5 text-right text-[#1d9bf0] font-mono">{t.replies ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </GlassCard>
              )}
            </div>
          )}

          {/* ── FEED ─────────────────────────────────────────────────────── */}
          {tab === "Feed" && (
            <div className="space-y-3 max-w-xl">
              {tweets.length === 0 ? (
                <div className="py-16 text-center text-gray-600 text-sm">Run analysis to load the tweet feed</div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">
                      {tweets.length} tweet{tweets.length !== 1 ? "s" : ""} · @{profile?.platform_username}
                    </p>
                    <Button size="sm" variant="outline" className="glass border-white/10 text-xs h-7" onClick={() => exportCSV(sortedTweets)} disabled={!tweets.length}>
                      <Download className="mr-1 h-3 w-3" /> Export CSV
                    </Button>
                  </div>
                  {tweets.map((t: any, i: number) => (
                    <TweetCard key={t.id ?? i} tweet={t} username={profile?.platform_username ?? ""} />
                  ))}
                </>
              )}
            </div>
          )}

          {/* ── AI INSIGHTS ──────────────────────────────────────────────── */}
          {tab === "AI Insights" && (
            <div className="space-y-4">
              {analysis?.sentiment_overview ? (
                <div className="grid md:grid-cols-2 gap-3">
                  {[
                    { label: "Sentiment Overview",     value: analysis.sentiment_overview,      icon: Brain },
                    { label: "Engagement Insights",    value: analysis.engagement_insights,     icon: TrendingUp },
                    { label: "Audience Sentiment",     value: analysis.audience_sentiment,      icon: Users },
                    { label: "Best Posting Strategy",  value: analysis.best_posting_strategy,   icon: BarChart2 },
                  ].map(({ label, value, icon: Icon }) => value && (
                    <GlassCard key={label} className="p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-[#1d9bf0]" />
                        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">{label}</p>
                      </div>
                      <p className="text-sm text-gray-200 leading-relaxed">{value}</p>
                    </GlassCard>
                  ))}
                  {analysis?.key_themes?.length > 0 && (
                    <GlassCard className="p-4">
                      <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Key Themes</p>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.key_themes.map((t: string) => (
                          <span key={t} className="rounded-full bg-[#1d9bf0]/10 border border-[#1d9bf0]/20 px-2 py-0.5 text-[11px] text-[#1d9bf0]">{t}</span>
                        ))}
                      </div>
                    </GlassCard>
                  )}
                  {analysis?.recommendations?.length > 0 && (
                    <GlassCard className="p-4">
                      <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Recommendations</p>
                      <ul className="space-y-1.5">
                        {analysis.recommendations.map((r: string, i: number) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-gray-300">
                            <ChevronRight className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-400" />{r}
                          </li>
                        ))}
                      </ul>
                    </GlassCard>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center text-gray-600 text-sm">Run analysis to see AI insights</div>
              )}

              {/* Caption generator */}
              <GlassCard className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <p className="text-sm font-semibold text-white">AI Caption Generator</p>
                </div>
                <div className="flex gap-2">
                  {(["professional","casual","witty","motivational"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTone(t)}
                      className={cn(
                        "rounded-lg border px-2 py-1 text-[10px] capitalize transition-colors",
                        tone === t ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" : "border-white/10 text-gray-500 hover:text-gray-300"
                      )}
                    >{t}</button>
                  ))}
                </div>
                <Button
                  size="sm"
                  className="bg-emerald-gradient text-black hover:opacity-90"
                  onClick={generateCaption}
                  disabled={captionLoading || !data}
                >
                  {captionLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  Generate Caption
                </Button>
                {captionError && <p className="text-xs text-rose-400">{captionError}</p>}
                {captionDraft && (
                  <div className="space-y-2">
                    <Textarea
                      className="glass border-white/10 text-sm resize-none"
                      rows={4}
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                    />
                    {captionMeta?.cta && <p className="text-[11px] text-emerald-400">CTA: {captionMeta.cta}</p>}
                    <Button size="sm" variant="outline" className="glass border-white/10" onClick={() => setTab("Publish")}>
                      Go to Publish <ChevronRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </GlassCard>
            </div>
          )}

          {/* ── PUBLISH ──────────────────────────────────────────────────── */}
          {tab === "Publish" && (
            <div className="max-w-xl space-y-4">
              <GlassCard className="p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-[#1d9bf0]" />
                  <p className="text-sm font-semibold text-white">Post to Twitter / X</p>
                </div>
                <Textarea
                  className="glass border-white/10 text-sm resize-none"
                  rows={5}
                  placeholder="Write your tweet here, or generate one in AI Insights…"
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  maxLength={280}
                />
                <div className="flex items-center justify-between">
                  <span className={cn("text-[11px]", captionDraft.length > 260 ? "text-rose-400" : "text-gray-600")}>
                    {captionDraft.length}/280
                  </span>
                  <Button
                    className="bg-[#1d9bf0] text-white hover:bg-[#1a8cd8]"
                    onClick={publishCaption}
                    disabled={publishLoading || !captionDraft.trim()}
                  >
                    {publishLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
                    {publishLoading ? "Publishing…" : "Publish Tweet"}
                  </Button>
                </div>
                {captionError && <p className="text-xs text-rose-400">{captionError}</p>}
                {publishResult?.success && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/20 px-3 py-2 text-xs text-emerald-300">
                    Tweet published!{" "}
                    {publishResult.tweet_url && (
                      <a href={publishResult.tweet_url} target="_blank" rel="noopener noreferrer" className="underline">
                        View on X
                      </a>
                    )}
                  </div>
                )}
              </GlassCard>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
