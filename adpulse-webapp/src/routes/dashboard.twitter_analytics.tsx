import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef, useEffect } from "react";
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
  Brain, Megaphone, ChevronRight, AlertTriangle, CheckCircle2,
  ExternalLink, Eye, Zap, ChevronDown, ChevronUp, MessageSquare,
} from "lucide-react";
import { PieChart, Pie, Cell } from "recharts";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Textarea } from "@/components/ui/textarea";
import { SocialGraph } from "@/components/ap/three-scenes";
import { cn } from "@/lib/utils";

// ── Static mock data (shown while no live analysis has been run) ──────────────

const MOCK_TWEETS = [
  { id: "t1", text: "Just launched Aurora Glow Serum 🌟 3K units in the first hour — the community showed up!", likes: 847, retweets: 234, replies: 89, created_at: "2026-05-12T09:23:00Z" },
  { id: "t2", text: "Thread: How AI transformed our indie brand marketing in 2026 👇\nWe ran 3 ad variants via AdPulse across Instagram & X — here's what we learned.", likes: 1243, retweets: 567, replies: 312, created_at: "2026-05-10T14:15:00Z" },
  { id: "t3", text: "Aurora Sleep Tea restock is LIVE 🍵✨ — use code SLEEPMORE for 15% off. Limited to 500 units!", likes: 423, retweets: 98, replies: 45, created_at: "2026-05-08T20:30:00Z" },
  { id: "t4", text: "Behind the scenes: AI-generated campaign for Aurora Linen Set outperformed manual ads by 40% CTR 📈", likes: 634, retweets: 187, replies: 76, created_at: "2026-05-05T11:00:00Z" },
  { id: "t5", text: "Customer love 💙 'I've been using Aurora products for 3 months and my skin has never looked better' — @skincarebyaanya", likes: 289, retweets: 67, replies: 28, created_at: "2026-05-02T16:45:00Z" },
  { id: "t6", text: "New drop: Aurora Diffuser with 8 signature scents 🌿 Pre-order open now — ships in 5 days.", likes: 512, retweets: 143, replies: 62, created_at: "2026-04-29T08:00:00Z" },
  { id: "t7", text: "Rebranding done right. We overhauled Aurora's entire tone of voice using AI voice refinement — here's the before/after.", likes: 389, retweets: 201, replies: 94, created_at: "2026-04-26T12:30:00Z" },
  { id: "t8", text: "Grateful for 10K followers 🙏 Started this brand in a bedroom with ₹50K. Now shipping to 14 cities. Aurora forever.", likes: 1876, retweets: 812, replies: 445, created_at: "2026-04-22T19:00:00Z" },
];

// Deterministic activity grid — 16 weeks × 7 days
const _seed = [3,0,1,2,0,1,4,0,2,3,1,0,2,1,3,2,0,1,0,3,2,1,0,4,1,2,0,1,3,0,2,1,4,0,3,2,1,0,2,1,
               0,3,1,2,0,1,2,3,0,1,4,2,1,0,3,2,1,0,2,1,3,0,4,1,2,3,1,0,2,1,3,0,2,1,4,2,0,1,3,2,
               1,0,2,1,3,0,1,2,0,3,1,2,0,1,4,3,2,1,0,2,1,3,4,0,1,2,3,1,0,2,1,4,3];
const ACTIVITY_WEEKS = 16;
const ACTIVITY_GRID: { week: number; day: number; count: number }[] = [];
for (let w = 0; w < ACTIVITY_WEEKS; w++) {
  for (let d = 0; d < 7; d++) {
    ACTIVITY_GRID.push({ week: w, day: d, count: _seed[(w * 7 + d) % _seed.length] });
  }
}
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ── Tweet activity heatmap (git-commit style) ─────────────────────────────────

function ActivityGraph() {
  const cellSize = 13;
  const gap = 3;
  const padLeft = 28;
  const padTop = 16;
  const w = padLeft + ACTIVITY_WEEKS * (cellSize + gap);
  const h = padTop + 7 * (cellSize + gap) + 20;

  const colorFor = (count: number) => {
    if (count === 0) return "rgba(255,255,255,0.04)";
    if (count === 1) return "rgba(29,155,240,0.25)";
    if (count === 2) return "rgba(29,155,240,0.45)";
    if (count === 3) return "rgba(29,155,240,0.70)";
    return "#1d9bf0";
  };

  // Generate week labels (last N weeks from today)
  const now = new Date();
  const weekLabels = Array.from({ length: ACTIVITY_WEEKS }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (ACTIVITY_WEEKS - 1 - i) * 7);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  });

  return (
    <GlassCard className="p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Tweet Activity — Last {ACTIVITY_WEEKS} Weeks</p>
        <div className="flex items-center gap-1.5 text-[10px] text-gray-600">
          <span>Less</span>
          {[0,1,2,3,4].map(c => (
            <span key={c} style={{ background: colorFor(c), width: 10, height: 10, borderRadius: 2, display: "inline-block" }} />
          ))}
          <span>More</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <svg width={w} height={h} style={{ display: "block" }}>
          {/* Day labels */}
          {DAY_LABELS.map((label, d) => (
            d % 2 === 0 && (
              <text key={label} x={0} y={padTop + d * (cellSize + gap) + cellSize - 2}
                fontSize={9} fill="#4b5563" fontFamily="monospace">{label}</text>
            )
          ))}
          {/* Cells */}
          {ACTIVITY_GRID.map(({ week, day, count }) => (
            <rect
              key={`${week}-${day}`}
              x={padLeft + week * (cellSize + gap)}
              y={padTop + day * (cellSize + gap)}
              width={cellSize} height={cellSize}
              rx={2} ry={2}
              fill={colorFor(count)}
            >
              <title>{weekLabels[week]}, {DAY_LABELS[day]}: {count} tweet{count !== 1 ? "s" : ""}</title>
            </rect>
          ))}
          {/* Week labels (sparse) */}
          {weekLabels.map((label, i) => i % 4 === 0 && (
            <text key={i} x={padLeft + i * (cellSize + gap)} y={h - 4}
              fontSize={9} fill="#4b5563" fontFamily="monospace">{label}</text>
          ))}
        </svg>
      </div>
    </GlassCard>
  );
}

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

const SENTIMENT_STYLE: Record<string, { color: string; bg: string; border: string; emoji: string }> = {
  positive: { color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-400/20", emoji: "😊" },
  negative: { color: "text-rose-400",    bg: "bg-rose-500/10",    border: "border-rose-400/20",    emoji: "😞" },
  neutral:  { color: "text-amber-400",   bg: "bg-amber-500/10",   border: "border-amber-400/20",   emoji: "😐" },
  mixed:    { color: "text-purple-400",  bg: "bg-purple-500/10",  border: "border-purple-400/20",  emoji: "🔀" },
};

function TweetCard({ tweet, username }: { tweet: any; username: string }) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const date = tweet.created_at
    ? new Date(tweet.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

  const sentiment = tweet.comment_sentiment;
  const sentimentKey: string = sentiment?.overall_sentiment ?? "";
  const sentStyle = SENTIMENT_STYLE[sentimentKey] ?? null;
  const breakdown: Record<string, number> = sentiment?.sentiment_breakdown ?? {};
  const breakdownTotal = Object.values(breakdown).reduce((s, v) => s + v, 0) || 1;
  const comments: { username: string; text: string }[] = tweet.comments ?? [];

  return (
    <div className="rounded-2xl border border-[#1d9bf0]/15 bg-[#0d1117] p-4 space-y-3 hover:border-[#1d9bf0]/30 transition-colors">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#1d9bf0] to-[#0d5f9e] flex items-center justify-center shrink-0">
          <Twitter className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">@{username || "user"}</p>
          <p className="text-[11px] text-gray-500">{date}</p>
        </div>
        {sentStyle && (
          <span className={cn("shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full border", sentStyle.bg, sentStyle.border, sentStyle.color)}>
            {sentStyle.emoji} {sentimentKey}
          </span>
        )}
      </div>

      {/* Tweet text */}
      <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{tweet.text}</p>

      {/* Comment sentiment breakdown bar */}
      {breakdown && breakdownTotal > 1 && (
        <div className="space-y-1">
          <p className="text-[10px] text-gray-600 uppercase tracking-wider">Comment sentiment</p>
          <div className="flex h-1.5 rounded-full overflow-hidden gap-px">
            {breakdown.positive > 0 && (
              <div className="bg-emerald-500" style={{ width: `${(breakdown.positive / breakdownTotal) * 100}%` }} title={`${breakdown.positive} positive`} />
            )}
            {breakdown.neutral > 0 && (
              <div className="bg-amber-500" style={{ width: `${(breakdown.neutral / breakdownTotal) * 100}%` }} title={`${breakdown.neutral} neutral`} />
            )}
            {breakdown.negative > 0 && (
              <div className="bg-rose-500" style={{ width: `${(breakdown.negative / breakdownTotal) * 100}%` }} title={`${breakdown.negative} negative`} />
            )}
          </div>
          <div className="flex gap-3 text-[10px] text-gray-600">
            {breakdown.positive > 0 && <span className="text-emerald-500">{breakdown.positive} pos</span>}
            {breakdown.neutral > 0  && <span className="text-amber-500">{breakdown.neutral} neu</span>}
            {breakdown.negative > 0 && <span className="text-rose-500">{breakdown.negative} neg</span>}
          </div>
        </div>
      )}

      {/* AI insights from comments */}
      {(sentiment?.positive_signals?.length > 0 || sentiment?.common_concerns?.length > 0) && (
        <div className="text-[11px] space-y-0.5">
          {sentiment.positive_signals?.slice(0, 2).map((s: string, i: number) => (
            <p key={i} className="text-emerald-400/70">+ {s}</p>
          ))}
          {sentiment.common_concerns?.slice(0, 1).map((s: string, i: number) => (
            <p key={i} className="text-rose-400/70">− {s}</p>
          ))}
        </div>
      )}

      {/* Engagement row */}
      <div className="flex items-center gap-5 pt-1 border-t border-white/[0.04]">
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-rose-400 transition-colors cursor-default">
          <Heart className="h-3.5 w-3.5" /> {(tweet.likes ?? 0).toLocaleString()}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-emerald-400 transition-colors cursor-default">
          <Repeat2 className="h-3.5 w-3.5" /> {(tweet.retweets ?? 0).toLocaleString()}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#1d9bf0] transition-colors cursor-default">
          <MessageCircle className="h-3.5 w-3.5" /> {(tweet.replies ?? 0).toLocaleString()}
        </span>
        {comments.length > 0 && (
          <button
            onClick={() => setCommentsOpen((v) => !v)}
            className="flex items-center gap-1 text-[11px] text-gray-600 hover:text-[#1d9bf0] transition-colors"
          >
            <MessageSquare className="h-3 w-3" />
            {comments.length} comment{comments.length !== 1 ? "s" : ""}
            {commentsOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}
        {tweet.id && !tweet.id.startsWith("t") && (
          <a
            href={tweet.url || `https://x.com/${username}/status/${tweet.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-[11px] text-[#1d9bf0]/60 hover:text-[#1d9bf0] transition-colors"
          >
            View on X ↗
          </a>
        )}
      </div>

      {/* Expandable comments */}
      <AnimatePresence>
        {commentsOpen && comments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/[0.04] pt-3 space-y-2">
              {comments.slice(0, 5).map((c, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="text-[#1d9bf0]/70 font-medium shrink-0">{c.username}</span>
                  <span className="text-gray-400 leading-relaxed">{c.text}</span>
                </div>
              ))}
              {comments.length > 5 && (
                <p className="text-[10px] text-gray-600">&hellip; {comments.length - 5} more comments</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Tweet preview card (shown before posting) ────────────────────────────────

function TweetPreviewCard({ text, username, name }: { text: string; username: string; name: string }) {
  const charCount = text.length;
  const overLimit = charCount > 280;
  return (
    <div className="rounded-2xl border border-[#1d9bf0]/25 bg-[#0d1117] p-4 shadow-xl">
      <div className="flex gap-3">
        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#1d9bf0] to-[#0d5f9e] flex items-center justify-center shrink-0">
          <Twitter className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-white text-sm">{name || "Aurora Brand"}</span>
            <span className="text-gray-500 text-sm">@{username || "aurora_brand"}</span>
            <span className="text-gray-600 text-xs ml-auto">just now</span>
          </div>
          <p className={cn("mt-2 text-sm leading-relaxed whitespace-pre-wrap break-words", overLimit ? "text-rose-300" : "text-white")}>
            {text || <span className="text-gray-600 italic">Your tweet will appear here…</span>}
          </p>
          <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between">
            <div className="flex items-center gap-5 text-gray-600 text-xs">
              <span className="flex items-center gap-1.5 hover:text-[#1d9bf0] cursor-default"><MessageCircle className="h-3.5 w-3.5" />0</span>
              <span className="flex items-center gap-1.5 hover:text-emerald-400 cursor-default"><Repeat2 className="h-3.5 w-3.5" />0</span>
              <span className="flex items-center gap-1.5 hover:text-rose-400 cursor-default"><Heart className="h-3.5 w-3.5" />0</span>
            </div>
            <span className={cn("font-mono text-[11px]", overLimit ? "text-rose-400 font-bold" : charCount > 240 ? "text-amber-400" : "text-gray-600")}>
              {charCount}/280
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── OAuth setup guide ─────────────────────────────────────────────────────────

function OAuthGuide({ errors, title }: { errors?: string[]; title?: string }) {
  const steps = errors?.length ? errors : [
    "Go to developer.twitter.com → Projects & Apps → Create App",
    "Under App Settings → User authentication settings → enable OAuth 2.0",
    "Set Callback URL: http://localhost:8000/api/v1/auth/twitter/callback",
    "Copy Client ID and Client Secret from the Keys & Tokens tab",
    "Add to backend .env:  TWITTER_CLIENT_ID=...  TWITTER_CLIENT_SECRET=...",
    "Restart the backend server, then go to Settings → Connect Twitter",
  ];
  return (
    <div className="rounded-2xl border border-amber-400/25 bg-amber-500/5 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
        <p className="text-sm font-semibold text-amber-300">{title ?? "Action required"}</p>
      </div>
      <p className="text-xs text-gray-400">Follow these steps to resolve the issue:</p>
      <ol className="space-y-2.5">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2.5 text-xs text-gray-400">
            <span className="shrink-0 h-5 w-5 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center text-[10px] font-bold mt-0.5">{i + 1}</span>
            <span className="leading-relaxed font-mono text-[11px]">{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-2 pt-1">
        <a href="/dashboard/settings" className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-400/25 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/25 transition-colors">
          <ExternalLink className="h-3 w-3" /> Go to Settings
        </a>
        <a href="https://developer.twitter.com/en/portal/projects-and-apps" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-400 hover:text-gray-200 transition-colors">
          <ExternalLink className="h-3 w-3" /> Dev Portal ↗
        </a>
      </div>
    </div>
  );
}

// ── Official Twitter timeline embed ──────────────────────────────────────────

function TwitterTimeline({ username, tweetLimit = 8 }: { username: string; tweetLimit?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!username) return;
    const create = () => {
      const tw = (window as any).twttr;
      if (tw?.widgets && ref.current) {
        ref.current.innerHTML = "";
        tw.widgets.createTimeline(
          { sourceType: "profile", screenName: username },
          ref.current,
          { theme: "dark", dnt: true, tweetLimit, chrome: "nofooter noborders transparent" }
        );
      }
    };
    if ((window as any).twttr?.widgets) {
      create();
    } else {
      if (!document.getElementById("twitter-wjs")) {
        const s = document.createElement("script");
        s.id = "twitter-wjs";
        s.src = "https://platform.twitter.com/widgets.js";
        s.async = true;
        document.body.appendChild(s);
      }
      document.getElementById("twitter-wjs")?.addEventListener("load", create);
    }
  }, [username, tweetLimit]);

  if (!username) return null;
  return (
    <div>
      <div ref={ref} className="min-h-[500px] [&>iframe]:!w-full [&>iframe]:!rounded-2xl" />
    </div>
  );
}

// ── Real Twitter oEmbed embed ─────────────────────────────────────────────────

function EmbeddedTweet({ tweetUrl }: { tweetUrl: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!document.getElementById("twitter-wjs")) {
      const s = document.createElement("script");
      s.id = "twitter-wjs";
      s.src = "https://platform.twitter.com/widgets.js";
      s.async = true;
      document.body.appendChild(s);
    }
  }, []);

  useEffect(() => {
    fetch(`/api/v1/twitter/oembed?tweet_url=${encodeURIComponent(tweetUrl)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setHtml(d.html ?? ""))
      .catch(() => setFailed(true));
  }, [tweetUrl]);

  useEffect(() => {
    if (html) {
      const tw = (window as any).twttr;
      if (tw?.widgets) tw.widgets.load(ref.current);
      else {
        const onLoad = () => (window as any).twttr?.widgets?.load(ref.current);
        document.getElementById("twitter-wjs")?.addEventListener("load", onLoad);
      }
    }
  }, [html]);

  if (failed) return null;
  if (!html)
    return <div className="h-32 rounded-2xl bg-white/[0.04] animate-pulse border border-[#1d9bf0]/10" />;
  return (
    <div
      ref={ref}
      dangerouslySetInnerHTML={{ __html: html }}
      className="[&>blockquote]:!max-w-full [&>blockquote]:!mx-0"
    />
  );
}

function TwitterAnalyticsPage() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  const [maxTweets, setMaxTweets] = useState(10);
  const [tone, setTone] = useState("professional");
  const [captionDraft, setCaptionDraft] = useState("");
  const [captionMeta, setCaptionMeta] = useState<any>(null);
  const [publishError, setPublishError] = useState<any>(null);
  const [captionLoading, setCaptionLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishResult, setPublishResult] = useState<any>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [sortCol, setSortCol] = useState<"likes" | "retweets" | "replies">("likes");
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [pipelineResult, setPipelineResult] = useState<any>(null);

  // ── Connection status (no auth needed, runs immediately on mount) ──────────
  const { data: statusData } = useQuery({
    queryKey: ["twitter-status"],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/status");
      if (!res.ok) return { can_read: false, can_post: false };
      return res.json();
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
  const canRead = statusData?.can_read ?? true;
  const canPost = statusData?.can_post ?? false;

  // ── Live OAuth 1.0a validation (actual API call, cached 5 min) ─────────────
  const { data: validateData } = useQuery({
    queryKey: ["twitter-validate"],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/validate");
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60_000,
    retry: false,
    enabled: canPost,  // only run if keys exist
  });

  // ── Tweets published through AdPulse (stored in Redis) ────────────────────
  const { data: publishedData } = useQuery({
    queryKey: ["twitter-published"],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/published");
      if (!res.ok) return { tweets: [] };
      return res.json();
    },
    staleTime: 60_000,
    retry: false,
  });
  const publishedTweets: { tweet_id: string; tweet_url: string; posted_at: string; username: string }[] =
    publishedData?.tweets ?? [];

  const fetchAnalytics = async () => {
    const token = await getToken();
    if (!token) throw new Error("Not authenticated");
    const res = await fetch("/api/v1/twitter/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ max_tweets: maxTweets }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const detail = body.detail;
      if (typeof detail === "object" && detail?.error) throw Object.assign(new Error(detail.message), { structured: detail });
      throw new Error(typeof detail === "string" ? detail : "Failed to fetch analytics");
    }
    return res.json();
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["twitter-analytics", maxTweets],
    queryFn: fetchAnalytics,
    enabled: true,       // auto-loads — mock mode returns instantly, real mode uses cache
    retry: false,
    staleTime: 5 * 60_000,  // aligned with Twitter's 15-min rate limit window
  });

  const tweets: any[]       = data?.tweets  ?? MOCK_TWEETS;
  const profile: any        = data?.profile  ?? { platform_username: "aurora_brand", name: "Aurora Brand" };
  const analysis: any       = data?.analysis ?? {};
  const audience: any       = data?.audience ?? { followers_count: 10247 };
  const fallbackReason: string | null = data?.fallback_reason ?? null;
  const isLive = !!data && !fallbackReason && !((error as any)?.structured);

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
    setCaptionLoading(true); setPublishError(null);
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: profile?.platform_username || "brand", analysis, tweets, tone }),
      });
      if (!res.ok) throw new Error("Caption generation failed");
      const draft = await res.json();
      const tags = draft.hashtags?.length ? `\n\n${draft.hashtags.join(" ")}` : "";
      setCaptionDraft(`${draft.caption}${tags}`.trim());
      setCaptionMeta(draft);
      setShowPreview(true);
    } catch (e: any) {
      setPublishError({ error: "caption_fail", message: e.message, fix: [] });
    } finally { setCaptionLoading(false); }
  };

  const runPipeline = async (forceRefresh = false) => {
    setPipelineLoading(true); setPipelineResult(null);
    try {
      const token = await getToken();
      const res = await fetch(`/api/v1/twitter/pipeline?max_results=${maxTweets}&force_refresh=${forceRefresh}`, {
        method: "POST",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail?.message ?? "Pipeline failed");
      setPipelineResult(data);
      refetch();
    } catch (e: any) {
      setPipelineResult({ error: e.message });
    } finally { setPipelineLoading(false); }
  };

  const publishCaption = async () => {
    if (!captionDraft.trim()) return;
    setPublishLoading(true); setPublishError(null);
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: captionDraft }),
      });
      const body = await res.json();
      if (!res.ok) {
        const detail = body.detail;
        setPublishError(typeof detail === "object" ? detail : { error: "publish_fail", message: detail ?? "Failed to publish", fix: [] });
        return;
      }
      setPublishResult(body);
      setShowPreview(false);
    } catch (e: any) {
      setPublishError({ error: "network", message: e.message, fix: [] });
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
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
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
            <Button
              size="sm"
              variant="outline"
              className="glass border-emerald-400/30 text-emerald-400 hover:bg-emerald-500/10"
              onClick={() => runPipeline(true)}
              disabled={pipelineLoading}
              title="Force-refresh tweet cache and re-run AI analysis"
            >
              {pipelineLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Zap className="h-3.5 w-3.5 mr-1" />}
              {pipelineLoading ? "Running…" : "Pipeline"}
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
              {/* Connection status banner */}
              {statusData && (
                <div className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px]",
                  canRead && canPost
                    ? "border-emerald-400/20 bg-emerald-500/5 text-emerald-400"
                    : canRead
                    ? "border-amber-400/20 bg-amber-500/5 text-amber-400"
                    : "border-rose-400/20 bg-rose-500/5 text-rose-400"
                )}>
                  {canRead && canPost
                    ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                  {canRead && canPost
                    ? "Connected — live data & posting enabled via OAuth 1.0a"
                    : canRead
                    ? <>Bearer Token active (read-only). Add OAuth 1.0a keys to enable posting — see <button onClick={() => setTab("Publish")} className="underline ml-0.5">Publish tab</button>.</>
                    : "No Twitter credentials detected — showing sample data. Add TWITTER_BEARER_TOKEN to backend/.env"}
                </div>
              )}
              {/* Live OAuth 1.0a validation result */}
              {validateData && (
                <div className={cn(
                  "flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px]",
                  validateData.valid
                    ? "border-emerald-400/20 bg-emerald-500/5 text-emerald-400"
                    : "border-rose-400/20 bg-rose-500/5 text-rose-400"
                )}>
                  {validateData.valid
                    ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    : <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                  <span>
                    {validateData.valid
                      ? <>OAuth 1.0a verified — posting as <strong className="font-semibold">@{validateData.username}</strong> · {validateData.followers?.toLocaleString()} followers</>
                      : <>OAuth 1.0a invalid: {validateData.error}</>}
                  </span>
                </div>
              )}
              {fallbackReason && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-400/90">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{fallbackReason}</span>
                </div>
              )}
              {!isLive && !statusData && !fallbackReason && (
                <div className="flex items-center gap-2 rounded-xl border border-[#1d9bf0]/20 bg-[#1d9bf0]/5 px-3 py-2 text-[11px] text-[#1d9bf0]/80">
                  <Twitter className="h-3.5 w-3.5 shrink-0" />
                  Showing sample data. Click <strong className="mx-1">Run Analysis</strong> to load your real account.
                </div>
              )}
              {/* Pipeline result */}
              <AnimatePresence>
                {pipelineResult && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-[11px] space-y-1",
                      pipelineResult.error
                        ? "border-rose-400/20 bg-rose-500/5 text-rose-400"
                        : "border-emerald-400/20 bg-emerald-500/5 text-emerald-400"
                    )}
                  >
                    {pipelineResult.error ? (
                      <span><AlertTriangle className="h-3.5 w-3.5 inline mr-1" />Pipeline error: {pipelineResult.error}</span>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-medium">Pipeline complete</span>
                          <span className="text-emerald-400/60 ml-auto">{new Date(pipelineResult.ran_at).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-emerald-400/70 pl-5">
                          @{pipelineResult.profile_username} · {pipelineResult.tweets_fetched} tweets fetched · {pipelineResult.tweets_analyzed} analyzed
                          {pipelineResult.fallback && <span className="text-amber-400/70"> — {pipelineResult.fallback}</span>}
                        </p>
                        {pipelineResult.top_recommendations?.length > 0 && (
                          <ul className="pl-5 space-y-0.5 text-emerald-400/60">
                            {pipelineResult.top_recommendations.map((r: string, i: number) => (
                              <li key={i} className="flex items-start gap-1.5"><ChevronRight className="h-3 w-3 shrink-0 mt-0.5" />{r}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard icon={Users}     label="Followers"   value={audience?.followers_count?.toLocaleString()} color="text-[#1d9bf0]" />
                <StatCard icon={Heart}     label="Total Likes" value={tweets.reduce((s, t) => s + (t.likes ?? 0), 0).toLocaleString()} color="text-rose-400" />
                <StatCard icon={Repeat2}   label="Total RTs"   value={tweets.reduce((s, t) => s + (t.retweets ?? 0), 0).toLocaleString()} color="text-emerald-400" />
                <StatCard icon={TrendingUp} label="Avg Engagement" value={tweets.length ? Math.round(tweets.reduce((s, t) => s + (t.likes ?? 0) + (t.retweets ?? 0), 0) / tweets.length) : "—"} color="text-amber-400" />
              </div>
              {/* Activity graph */}
              <ActivityGraph />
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
              {/* Engagement Timeline */}
              <GlassCard className="p-4">
                <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Engagement Timeline</p>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={engagementData}>
                    <defs>
                      <linearGradient id="glikes"   x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4}/><stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/></linearGradient>
                      <linearGradient id="grts"     x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                      <linearGradient id="greplies" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1d9bf0" stopOpacity={0.4}/><stop offset="95%" stopColor="#1d9bf0" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <Tooltip contentStyle={{ background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 11 }} labelStyle={{ color: "#9ca3af" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="likes"    stroke="#f43f5e" fill="url(#glikes)"   strokeWidth={2} />
                    <Area type="monotone" dataKey="retweets" stroke="#10b981" fill="url(#grts)"     strokeWidth={2} />
                    <Area type="monotone" dataKey="replies"  stroke="#1d9bf0" fill="url(#greplies)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </GlassCard>

              {/* Total Engagement per Tweet */}
              <GlassCard className="p-4">
                <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Total Engagement per Tweet</p>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={engagementData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <Tooltip contentStyle={{ background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 11 }} labelStyle={{ color: "#9ca3af" }} />
                    <Bar dataKey="likes"    stackId="a" fill="#f43f5e" radius={[0,0,0,0]} />
                    <Bar dataKey="retweets" stackId="a" fill="#10b981" radius={[0,0,0,0]} />
                    <Bar dataKey="replies"  stackId="a" fill="#1d9bf0" radius={[4,4,0,0]} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </BarChart>
                </ResponsiveContainer>
              </GlassCard>

              {/* Likes vs Retweets line */}
              <GlassCard className="p-4">
                <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Likes vs Retweets</p>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={engagementData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} />
                    <Tooltip contentStyle={{ background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 11 }} labelStyle={{ color: "#9ca3af" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="likes"    stroke="#f43f5e" strokeWidth={2} dot={{ r: 3, fill: "#f43f5e" }} />
                    <Line type="monotone" dataKey="retweets" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: "#10b981" }} />
                  </LineChart>
                </ResponsiveContainer>
              </GlassCard>

              {/* Comment Sentiment Distribution */}
              {(() => {
                const sentCounts = { positive: 0, neutral: 0, negative: 0, mixed: 0 };
                tweets.forEach((t: any) => {
                  const s = t.comment_sentiment?.overall_sentiment;
                  if (s && s in sentCounts) sentCounts[s as keyof typeof sentCounts]++;
                });
                const pieData = [
                  { name: "Positive", value: sentCounts.positive, fill: "#10b981" },
                  { name: "Neutral",  value: sentCounts.neutral,  fill: "#f59e0b" },
                  { name: "Negative", value: sentCounts.negative, fill: "#f43f5e" },
                  { name: "Mixed",    value: sentCounts.mixed,    fill: "#a855f7" },
                ].filter((d) => d.value > 0);
                if (pieData.length === 0) return null;
                return (
                  <GlassCard className="p-4">
                    <p className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Comment Sentiment Distribution</p>
                    <div className="flex items-center gap-8">
                      <PieChart width={140} height={140}>
                        <Pie data={pieData} cx={65} cy={65} innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                          {pieData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                        </Pie>
                        <Tooltip contentStyle={{ background: "#0b0f14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, fontSize: 11 }} />
                      </PieChart>
                      <div className="space-y-2">
                        {pieData.map((d) => (
                          <div key={d.name} className="flex items-center gap-2 text-xs">
                            <span className="h-2 w-2 rounded-full shrink-0" style={{ background: d.fill }} />
                            <span className="text-gray-400">{d.name}</span>
                            <span className="font-mono text-white ml-auto pl-4">{d.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </GlassCard>
                );
              })()}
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
          {tab === "Feed" && (() => {
            // Use real username from OAuth validation (available before full analyze runs)
            const realUsername: string =
              validateData?.username ||
              (isLive ? profile?.platform_username : null) ||
              "";
            return (
            <div className="space-y-5 max-w-xl">

              {/* ── Official Twitter timeline (real tweets, real likes/comments) ─ */}
              {realUsername ? (
                <GlassCard className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Twitter className="h-3.5 w-3.5 text-[#1d9bf0]" />
                    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                      Live Timeline — @{realUsername}
                    </p>
                    <a
                      href={`https://x.com/${realUsername}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto text-[10px] text-[#1d9bf0]/60 hover:text-[#1d9bf0]"
                    >
                      View on X ↗
                    </a>
                  </div>
                  <TwitterTimeline username={realUsername} tweetLimit={8} />
                </GlassCard>
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center text-sm text-gray-500">
                  Click <strong className="text-white">Run Analysis</strong> to load your Twitter profile
                </div>
              )}

              {/* ── Tweets published through AdPulse — oEmbed ─────────────────── */}
              {publishedTweets.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <p className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">
                      Posted via AdPulse
                    </p>
                  </div>
                  {publishedTweets.map((pt) => (
                    <EmbeddedTweet key={pt.tweet_id} tweetUrl={pt.tweet_url} />
                  ))}
                </div>
              )}

              {/* ── Real tweets from Playwright scraper — oEmbed ──────────────── */}
              {isLive && tweets.some((t: any) => t.url || (t.id && !/^t\d*$/.test(t.id))) && (
                <div className="space-y-3">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider">Scraped tweets — live embeds</p>
                  {tweets
                    .filter((t: any) => t.url || (t.id && !/^t\d*$/.test(t.id)))
                    .slice(0, 10)
                    .map((t: any, i: number) => {
                      const url = t.url || `https://x.com/${profile?.platform_username}/status/${t.id}`;
                      return <EmbeddedTweet key={t.id ?? i} tweetUrl={url} />;
                    })}
                </div>
              )}

              {/* ── Fallback notice ───────────────────────────────────────────── */}
              {fallbackReason && (
                <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-400/90 flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{fallbackReason}</span>
                </div>
              )}

              {/* ── Analytics TweetCards (with AI sentiment) ─────────────────── */}
              <div className="border-t border-white/[0.05] pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider">
                    AI analysis feed · {tweets.length} tweets
                  </p>
                  <Button size="sm" variant="outline" className="glass border-white/10 text-xs h-7" onClick={() => exportCSV(sortedTweets)} disabled={!tweets.length}>
                    <Download className="mr-1 h-3 w-3" /> Export CSV
                  </Button>
                </div>
                {tweets.map((t: any, i: number) => (
                  <TweetCard key={t.id ?? i} tweet={t} username={realUsername || profile?.platform_username || ""} />
                ))}
              </div>
            </div>
            );
          })()}

          {/* ── AI INSIGHTS ──────────────────────────────────────────────── */}
          {tab === "AI Insights" && (
            <div className="space-y-4">
              {analysis?.sentiment_overview && (
                <div className="grid md:grid-cols-2 gap-3">
                  {[
                    { label: "Sentiment Overview",    value: analysis.sentiment_overview,    icon: Brain },
                    { label: "Engagement Insights",   value: analysis.engagement_insights,   icon: TrendingUp },
                    { label: "Audience Sentiment",    value: analysis.audience_sentiment,    icon: Users },
                    { label: "Best Posting Strategy", value: analysis.best_posting_strategy, icon: BarChart2 },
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
              )}

              {/* Caption generator */}
              <GlassCard className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <p className="text-sm font-semibold text-white">AI Caption Generator</p>
                </div>
                <div className="flex gap-2 flex-wrap">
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
                  disabled={captionLoading}
                >
                  {captionLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  Generate Caption
                </Button>
                {publishError && <p className="text-xs text-rose-400">{publishError.message}</p>}
                {captionDraft && (
                  <div className="space-y-2">
                    <Textarea className="glass border-white/10 text-sm resize-none" rows={4}
                      value={captionDraft} onChange={(e) => setCaptionDraft(e.target.value)} />
                    {captionMeta?.cta && <p className="text-[11px] text-emerald-400">CTA: {captionMeta.cta}</p>}
                    <Button size="sm" variant="outline" className="glass border-white/10" onClick={() => { setShowPreview(true); setTab("Publish"); }}>
                      Preview & Publish <ChevronRight className="ml-1 h-3.5 w-3.5" />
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
                  onChange={(e) => { setCaptionDraft(e.target.value); setShowPreview(true); }}
                  maxLength={280}
                />
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn("glass border-white/10 gap-1.5", showPreview ? "text-[#1d9bf0] border-[#1d9bf0]/30" : "")}
                    onClick={() => setShowPreview((v) => !v)}
                    disabled={!captionDraft.trim()}
                  >
                    <Eye className="h-3.5 w-3.5" /> {showPreview ? "Hide" : "Preview"}
                  </Button>
                  <Button
                    className="bg-[#1d9bf0] text-white hover:bg-[#1a8cd8]"
                    onClick={publishCaption}
                    disabled={publishLoading || !captionDraft.trim() || captionDraft.length > 280}
                  >
                    {publishLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
                    {publishLoading ? "Publishing…" : "Post to X"}
                  </Button>
                </div>

                {/* Live tweet preview card */}
                <AnimatePresence>
                  {showPreview && captionDraft && (
                    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
                      <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-2">Post preview</p>
                      <TweetPreviewCard
                        text={captionDraft}
                        username={profile?.platform_username ?? "aurora_brand"}
                        name={profile?.name ?? "Aurora Brand"}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Structured error → step-by-step guide */}
                {publishError && (publishError.error === "no_account" || publishError.error === "oauth_invalid" || publishError.error === "permissions_not_set") && (
                  <OAuthGuide errors={publishError.fix} />
                )}
                {publishError && !["no_account","oauth_invalid","permissions_not_set"].includes(publishError.error) && (
                  <p className="text-xs text-rose-400">{publishError.message}</p>
                )}

                {/* Success */}
                {publishResult?.success && (
                  <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/8 px-3 py-3 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm font-semibold">
                        {publishResult.mock ? "Mock tweet queued!" : "Tweet published!"}
                      </span>
                    </div>
                    {publishResult.mock && (
                      <p className="text-[11px] text-gray-500">Connect a real Twitter account to post live. <a href="/dashboard/settings" className="text-[#1d9bf0] underline">Settings →</a></p>
                    )}
                    {publishResult.tweet_url && !publishResult.mock && (
                      <a href={publishResult.tweet_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#1d9bf0] hover:underline">
                        <ExternalLink className="h-3 w-3" /> View on X ↗
                      </a>
                    )}
                    <button onClick={() => { setPublishResult(null); setCaptionDraft(""); setShowPreview(false); }}
                      className="block text-[10px] text-gray-600 hover:text-gray-400 mt-1">Write another →</button>
                  </div>
                )}
              </GlassCard>

              {/* OAuth 1.0a setup guide — shown when posting not yet configured */}
              {!publishError && !publishResult && !canPost && statusData && (
                <OAuthGuide errors={[
                  "Add these 4 keys to backend/.env to enable live posting:",
                  "TWITTER_API_KEY=<Consumer Key>  (from Keys & Tokens tab)",
                  "TWITTER_API_SECRET=<Consumer Secret>",
                  "TWITTER_ACCESS_TOKEN=<Access Token>  (generate under your app)",
                  "TWITTER_ACCESS_TOKEN_SECRET=<Access Token Secret>",
                  "App must have 'Read and Write' permissions — check App Settings → Permissions",
                  "After saving .env, restart the backend — no Settings OAuth flow needed",
                ]} />
              )}
              {!publishError && !publishResult && canPost && (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs text-gray-600 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-medium mb-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Ready to post
                  </div>
                  <p>OAuth 1.0a credentials are active. Tweets will post from your linked account directly — no PKCE flow required.</p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
