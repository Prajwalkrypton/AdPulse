import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { NeuralOrb } from "@/components/ap/three-scenes";
import { motion, AnimatePresence } from "framer-motion";
import {
  Twitter, Search, Loader2, TrendingUp, Heart, Repeat2,
  MessageCircle, Eye, Sparkles, BarChart3, AlertCircle,
  ExternalLink, Hash, Lightbulb, Target, Zap,
} from "lucide-react";
import { GlassCard } from "@/components/ap/glass-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/dashboard/twitter_analytics")({
  head: () => ({ meta: [{ title: "X Analytics — AdPulse" }] }),
  component: XAnalyticsPage,
});

// ── Animated sentiment arc ────────────────────────────────────────────────────

function SentimentArc({ score }: { score: number }) {
  const angle = (score / 100) * 180;
  const r = 80;
  const cx = 100; const cy = 100;
  const startX = cx - r; const startY = cy;
  const endAngle = (Math.PI * (180 - angle)) / 180;
  const endX = cx + r * Math.cos(endAngle);
  const endY = cy - r * Math.sin(endAngle);

  const color = score >= 60 ? "#34d399" : score >= 40 ? "#fbbf24" : "#f43f5e";
  const label = score >= 60 ? "Positive" : score >= 40 ? "Neutral" : "Negative";

  return (
    <div className="relative mx-auto h-36 w-56">
      <svg viewBox="0 0 200 110" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="sentGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        {/* Track */}
        <path d={`M ${startX} ${startY} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke="rgba(255,255,255,0.06)" strokeWidth="12" fill="none" strokeLinecap="round" />
        {/* Fill */}
        <motion.path
          d={`M ${startX} ${startY} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke="url(#sentGrad)" strokeWidth="12" fill="none" strokeLinecap="round"
          initial={{ strokeDasharray: "0 251" }}
          animate={{ strokeDasharray: `${(angle / 180) * 251} 251` }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
        {/* Needle tip */}
        <motion.circle
          initial={{ cx: startX, cy: startY }}
          animate={{ cx: endX, cy: endY }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          r="5" fill="#fff"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <motion.p
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className="text-3xl font-bold tabular-nums" style={{ color }}
        >
          {score}%
        </motion.p>
        <p className="text-[11px] uppercase tracking-wider text-gray-500">{label}</p>
      </div>
    </div>
  );
}

// ── Tweet card ────────────────────────────────────────────────────────────────

function TweetCard({ tweet, index }: { tweet: any; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const initials = (tweet.username ?? "U").slice(0, 2).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
    >
      <GlassCard className="overflow-hidden p-0 hover:ring-1 hover:ring-slate-400/20 transition-all">
        <div className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 text-sm font-bold text-white ring-1 ring-white/10">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white">@{tweet.username}</span>
                <span className="text-[10px] text-gray-500">·</span>
                <span className="text-[10px] text-gray-500">
                  {tweet.timestamp ? new Date(tweet.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                </span>
                <a href={tweet.url} target="_blank" rel="noreferrer"
                  className="ml-auto flex items-center gap-0.5 text-[10px] text-blue-400 hover:text-blue-300 transition-colors">
                  <ExternalLink className="h-3 w-3" /> View
                </a>
              </div>
              <p className={cn("mt-1.5 text-sm leading-relaxed text-gray-200", !expanded && "line-clamp-3")}>
                {tweet.text}
              </p>
              {tweet.text?.length > 180 && (
                <button onClick={() => setExpanded(e => !e)}
                  className="mt-1 text-[11px] text-blue-400 hover:text-blue-300">
                  {expanded ? "Show less" : "Show more"}
                </button>
              )}
            </div>
          </div>

          {/* Hashtags */}
          {tweet.hashtags?.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {tweet.hashtags.map((tag: string, i: number) => (
                <span key={i} className="flex items-center gap-0.5 rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] text-blue-300 ring-1 ring-blue-400/20">
                  <Hash className="h-2.5 w-2.5" />{tag.replace("#", "")}
                </span>
              ))}
            </div>
          )}

          {/* Metrics */}
          <div className="mt-3 flex items-center gap-4 border-t border-white/5 pt-2.5">
            {[
              { icon: Heart, val: tweet.likes ?? 0, color: "text-rose-400" },
              { icon: Repeat2, val: tweet.retweets ?? 0, color: "text-emerald-400" },
              { icon: MessageCircle, val: tweet.replies ?? 0, color: "text-blue-400" },
            ].map(({ icon: Icon, val, color }, i) => (
              <span key={i} className={cn("flex items-center gap-1 text-xs font-medium", color)}>
                <Icon className="h-3.5 w-3.5" /> {val.toLocaleString()}
              </span>
            ))}
            <span className="ml-auto text-[10px] text-gray-600">
              eng: {(((tweet.likes ?? 0) + (tweet.retweets ?? 0) + (tweet.replies ?? 0))).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Top replies */}
        {tweet.comments?.length > 0 && (
          <div className="border-t border-white/5 bg-white/[0.015] px-4 py-3 space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-gray-500">Top replies</p>
            {tweet.comments.slice(0, 2).map((c: any, i: number) => (
              <div key={i} className="flex gap-2">
                <div className="h-6 w-6 shrink-0 rounded-full bg-slate-700 flex items-center justify-center text-[9px] font-bold text-white">
                  {c.username?.[0]?.toUpperCase() ?? "?"}
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-gray-300">@{c.username} </span>
                  <span className="text-[11px] text-gray-400">{c.text}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}

// ── Trending bubble ───────────────────────────────────────────────────────────

function TopicBubble({ topic, index }: { topic: string; index: number }) {
  const sizes = ["text-xs px-3 py-1.5", "text-sm px-4 py-2", "text-xs px-2.5 py-1", "text-sm px-3 py-1.5", "text-xs px-4 py-1"];
  const colors = [
    "bg-blue-500/15 text-blue-300 ring-blue-400/20",
    "bg-violet-500/15 text-violet-300 ring-violet-400/20",
    "bg-emerald-500/15 text-emerald-300 ring-emerald-400/20",
    "bg-amber-500/15 text-amber-300 ring-amber-400/20",
    "bg-rose-500/15 text-rose-300 ring-rose-400/20",
  ];
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05, type: "spring", stiffness: 300, damping: 20 }}
      className={cn("inline-flex items-center gap-1 rounded-full font-medium ring-1 transition-all hover:scale-105 cursor-default",
        sizes[index % sizes.length], colors[index % colors.length])}
    >
      <Hash className="h-3 w-3 shrink-0" />
      {topic}
    </motion.span>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function XAnalyticsPage() {
  const [query, setQuery] = useState("AI marketing");
  const [mode, setMode] = useState<"term" | "hashtag" | "user">("term");
  const [maxTweets, setMaxTweets] = useState(5);
  const [triggered, setTriggered] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["twitter-analytics", query, mode, maxTweets],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, mode, max_tweets: maxTweets }),
      });
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
    enabled: false,
  });

  const handleAnalyze = () => {
    setTriggered(true);
    refetch();
  };

  const tweets: any[] = data?.tweets ?? [];
  const analysis = data?.analysis ?? {};

  // Compute aggregated metrics
  const totalLikes = tweets.reduce((s, t) => s + (t.likes ?? 0), 0);
  const totalRTs = tweets.reduce((s, t) => s + (t.retweets ?? 0), 0);
  const totalReplies = tweets.reduce((s, t) => s + (t.replies ?? 0), 0);
  const totalEng = totalLikes + totalRTs + totalReplies;
  const avgEng = tweets.length ? Math.round(totalEng / tweets.length) : 0;

  // Sentiment score from text (rough heuristic or use backend)
  const sentimentScore = analysis.sentiment_score ??
    (analysis.sentiment_overview?.toLowerCase().includes("positive") ? 72 :
     analysis.sentiment_overview?.toLowerCase().includes("negative") ? 28 : 54);

  // Chart data
  const chartData = tweets.map((t, i) => ({
    name: `T${i + 1}`,
    likes: t.likes ?? 0,
    retweets: t.retweets ?? 0,
    replies: t.replies ?? 0,
  }));

  const tooltipStyle = {
    background: "rgba(10,10,15,0.95)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 10,
    fontSize: 11,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <NeuralOrb className="pointer-events-none absolute right-0 top-0 h-full w-72 opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative flex items-end justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="rounded-xl bg-slate-800 p-2 ring-1 ring-slate-700">
                <Twitter className="h-5 w-5 text-slate-200" />
              </div>
              <p className="text-[10px] uppercase tracking-widest text-sky-400 font-medium">Real-time AI</p>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">X Analytics</h1>
            <p className="mt-1 text-sm text-gray-400">
              AI-powered sentiment, trend, and engagement intelligence from X/Twitter.
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Search panel */}
      <GlassCard className="p-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Search & Analyze</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="mb-1.5 block text-[11px] text-gray-500">Query</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                placeholder="Search term, hashtag, or @username"
                className="glass border-white/10 pl-9 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-gray-500">Mode</label>
            <div className="flex rounded-xl ring-1 ring-white/10 overflow-hidden">
              {(["term", "hashtag", "user"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "px-3 py-2 text-xs font-medium capitalize transition-colors",
                    mode === m ? "bg-emerald-500/15 text-emerald-300" : "text-gray-400 hover:text-white hover:bg-white/5",
                  )}
                >
                  {m === "term" ? "Term" : m === "hashtag" ? "# Hashtag" : "@ User"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-gray-500">Tweets</label>
            <div className="flex rounded-xl ring-1 ring-white/10 overflow-hidden">
              {[1, 5, 10, 20].map((n) => (
                <button
                  key={n}
                  onClick={() => setMaxTweets(n)}
                  className={cn(
                    "px-3 py-2 text-xs font-medium transition-colors",
                    maxTweets === n ? "bg-emerald-500/15 text-emerald-300" : "text-gray-400 hover:text-white hover:bg-white/5",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <Button
            onClick={handleAnalyze}
            disabled={isLoading || !query.trim()}
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60 shrink-0"
          >
            {isLoading ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Analyzing…</>
            ) : (
              <><Sparkles className="mr-1.5 h-4 w-4" /> Analyze</>
            )}
          </Button>
        </div>
      </GlassCard>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-2 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-400/20">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Failed to fetch analytics. Make sure the backend is running and Twitter credentials are configured.
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading skeleton */}
      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <GlassCard key={i} className="p-5">
              <div className="h-4 w-24 animate-pulse rounded-lg bg-white/5" />
              <div className="mt-3 h-8 w-16 animate-pulse rounded-lg bg-white/5" />
            </GlassCard>
          ))}
        </div>
      )}

      {/* Results */}
      <AnimatePresence>
        {data && !isLoading && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

            {/* KPI strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Tweets analyzed", value: tweets.length, icon: Twitter, color: "text-slate-300", bg: "bg-slate-500/15" },
                { label: "Total likes", value: totalLikes.toLocaleString(), icon: Heart, color: "text-rose-300", bg: "bg-rose-500/10" },
                { label: "Total retweets", value: totalRTs.toLocaleString(), icon: Repeat2, color: "text-emerald-300", bg: "bg-emerald-500/10" },
                { label: "Avg engagement", value: avgEng.toLocaleString(), icon: Zap, color: "text-amber-300", bg: "bg-amber-500/10" },
              ].map(({ label, value, icon: Icon, color, bg }, i) => (
                <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                  <GlassCard className="p-5">
                    <div className={cn("inline-flex rounded-xl p-2 mb-3", bg)}>
                      <Icon className={cn("h-4 w-4", color)} />
                    </div>
                    <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
                    <p className={cn("mt-1 text-2xl font-bold tabular-nums", color)}>{value}</p>
                  </GlassCard>
                </motion.div>
              ))}
            </div>

            {/* Sentiment + Trending */}
            <div className="grid gap-4 lg:grid-cols-2">
              <GlassCard className="p-5">
                <h3 className="mb-1 text-sm font-semibold">Sentiment Analysis</h3>
                <p className="mb-4 text-xs text-gray-500">Based on {tweets.length} tweets analyzed by AI</p>
                <SentimentArc score={sentimentScore} />
                {analysis.sentiment_overview && (
                  <p className="mt-4 rounded-xl bg-white/[0.03] p-3 text-xs leading-relaxed text-gray-300">
                    {analysis.sentiment_overview}
                  </p>
                )}
              </GlassCard>

              <GlassCard className="p-5">
                <h3 className="mb-4 text-sm font-semibold">Trending Topics</h3>
                {analysis.trending_topics?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {analysis.trending_topics.map((t: string, i: number) => (
                      <TopicBubble key={i} topic={t} index={i} />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">No trending topics detected.</p>
                )}

                {analysis.recommendations?.length > 0 && (
                  <div className="mt-5 space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-gray-500">AI Recommendations</p>
                    {analysis.recommendations.slice(0, 3).map((r: string, i: number) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg bg-white/[0.03] p-2.5">
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <p className="text-xs text-gray-300">{r}</p>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>

            {/* AI Insights */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "Audience Sentiment", value: analysis.audience_sentiment, icon: Target, color: "text-violet-300", bg: "bg-violet-500/10" },
                { label: "Engagement Insights", value: analysis.engagement_insights, icon: BarChart3, color: "text-emerald-300", bg: "bg-emerald-500/10" },
                { label: "Best Posting Strategy", value: analysis.best_posting_strategy, icon: TrendingUp, color: "text-amber-300", bg: "bg-amber-500/10" },
              ].filter(({ value }) => value).map(({ label, value, icon: Icon, color, bg }, i) => (
                <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.07 }}>
                  <GlassCard className="p-5 h-full">
                    <div className={cn("mb-3 inline-flex rounded-xl p-2", bg)}>
                      <Icon className={cn("h-4 w-4", color)} />
                    </div>
                    <p className="text-xs font-semibold text-gray-300">{label}</p>
                    <p className="mt-2 text-xs leading-relaxed text-gray-400">{value}</p>
                  </GlassCard>
                </motion.div>
              ))}
            </div>

            {/* Engagement chart */}
            {chartData.length > 1 && (
              <GlassCard className="p-5">
                <h3 className="mb-4 text-sm font-semibold">Engagement per Tweet</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} margin={{ left: -10, right: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                    <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                    <Bar dataKey="likes" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Likes" />
                    <Bar dataKey="retweets" fill="#34d399" radius={[4, 4, 0, 0]} name="Retweets" />
                    <Bar dataKey="replies" fill="#60a5fa" radius={[4, 4, 0, 0]} name="Replies" />
                  </BarChart>
                </ResponsiveContainer>
              </GlassCard>
            )}

            {/* Tweet cards */}
            <div>
              <h3 className="mb-3 text-sm font-semibold">
                Analyzed Tweets <span className="text-gray-500 font-normal">({tweets.length})</span>
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {tweets.map((tweet, i) => (
                  <TweetCard key={i} tweet={tweet} index={i} />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      {!triggered && !data && !isLoading && (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800 ring-1 ring-slate-700">
            <Twitter className="h-8 w-8 text-slate-400" />
          </div>
          <div>
            <p className="font-semibold text-gray-200">Search any topic, hashtag, or user</p>
            <p className="mt-1 text-sm text-gray-500 max-w-sm">
              Enter a query above and click Analyze to get AI-powered sentiment, engagement, and trend intelligence.
            </p>
          </div>
          <div className="flex gap-2">
            {["AI marketing", "#startup", "@elonmusk"].map((ex) => (
              <button key={ex} onClick={() => { setQuery(ex.replace("#", "").replace("@", "")); setMode(ex.startsWith("#") ? "hashtag" : ex.startsWith("@") ? "user" : "term"); }}
                className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-gray-400 ring-1 ring-white/10 hover:ring-white/20 hover:text-white transition-all">
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
