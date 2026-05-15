import { useState, useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Image as ImageIcon, Sparkles, Loader2, Wand2, Twitter,
  ExternalLink, Trash2, PenLine, Tag, RefreshCw, X,
  ChevronLeft, ChevronRight, Download, Layers, Cpu, Palette,
  Send, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { GlassCard } from "@/components/ap/glass-card";
import { HologramScreen } from "@/components/ap/three-scenes";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  useGalleryItems,
  useGenerateGalleryImage,
  useDeleteGalleryItem,
} from "@/hooks/useApiHooks";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard/gallery")({
  head: () => ({ meta: [{ title: "Gallery — AdPulse" }] }),
  component: GalleryPage,
});

const DEMO_MARKET_ID = "00000000-0000-0000-0000-000000000000";

const SOURCE_LABELS: Record<string, { label: string; color: string; icon: typeof Cpu }> = {
  imagen:  { label: "Gemini Imagen", color: "text-violet-300", icon: Cpu },
  pillow:  { label: "AI Fallback",   color: "text-amber-300",  icon: Sparkles },
  canvas:  { label: "Canvas",        color: "text-blue-300",   icon: Palette },
  mock:    { label: "Demo",          color: "text-gray-400",   icon: ImageIcon },
};

// ── Lightbox ──────────────────────────────────────────────────────────────────

function Lightbox({
  items,
  index,
  onClose,
  onPrev,
  onNext,
  canPost,
}: {
  items: any[];
  index: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  canPost: boolean;
}) {
  const { getToken } = useAuth();
  const [posting, setPosting] = useState(false);
  const item = items[index];
  const src  = SOURCE_LABELS[item?.source] ?? SOURCE_LABELS.mock;

  const handlePostToX = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setPosting(true);
    const text = `${item.headline}${item.label ? `\n\n#${item.label.replace(/-/g, "")}` : ""}`.slice(0, 280);
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = data.detail;
        const msg = typeof detail === "object" ? detail.message : detail ?? "Failed to post";
        toast.error("Post failed", { description: msg });
      } else {
        toast.success("Posted to X!", { description: data.tweet_url ? `View at ${data.tweet_url}` : `@${data.platform_username || "twitter"}` });
      }
    } catch (e: any) {
      toast.error("Network error", { description: e.message });
    } finally {
      setPosting(false);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape")     onClose();
      if (e.key === "ArrowLeft")  onPrev();
      if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, onPrev, onNext]);

  if (!item) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className="relative flex max-h-[90vh] max-w-4xl w-full gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image */}
        <div className="relative flex-1 overflow-hidden rounded-2xl bg-black/40">
          <img
            src={item.image_url}
            alt={item.headline}
            className="h-full w-full object-contain max-h-[80vh]"
            crossOrigin="anonymous"
          />
          {/* Nav arrows */}
          {index > 0 && (
            <button
              onClick={onPrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors"
            >
              <ChevronLeft className="h-5 w-5 text-white" />
            </button>
          )}
          {index < items.length - 1 && (
            <button
              onClick={onNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80 transition-colors"
            >
              <ChevronRight className="h-5 w-5 text-white" />
            </button>
          )}
          {/* Counter */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[11px] text-gray-300 backdrop-blur-sm">
            {index + 1} / {items.length}
          </div>
        </div>

        {/* Info panel */}
        <div className="flex w-64 shrink-0 flex-col gap-3">
          <div className="glass rounded-2xl p-4 ring-1 ring-white/10">
            <p className={cn("text-[10px] font-medium", src.color)}>{src.label}</p>
            <p className="mt-1 text-sm font-semibold text-white leading-snug">{item.headline}</p>
            {item.label && (
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-gray-500">
                <Tag className="h-3 w-3" /> {item.label}
              </div>
            )}
            {item.image_prompt && (
              <p className="mt-3 text-[11px] text-gray-500 leading-relaxed line-clamp-4">
                {item.image_prompt}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Link
              to="/dashboard/canvas"
              search={{ img: item.image_url, headline: item.headline }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
            >
              <PenLine className="h-3.5 w-3.5" /> Open in Canvas
            </Link>
            {canPost && (
              <button
                onClick={handlePostToX}
                disabled={posting}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1d9bf0]/15 border border-[#1d9bf0]/30 py-2.5 text-xs font-semibold text-[#1d9bf0] hover:bg-[#1d9bf0]/25 transition-colors disabled:opacity-60"
              >
                {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Twitter className="h-3.5 w-3.5" />}
                {posting ? "Posting…" : "Post to X"}
              </button>
            )}
            <a
              href={item.image_url}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/5 py-2.5 text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Download className="h-3.5 w-3.5" /> Download PNG
            </a>
          </div>
        </div>

        {/* Close */}
        <button
          onClick={onClose}
          className="absolute -right-4 -top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors"
        >
          <X className="h-4 w-4 text-white" />
        </button>
      </motion.div>
    </motion.div>
  );
}

// ── Generation panel ───────────────────────────────────────────────────────────

function GeneratePanel({ onGenerated }: { onGenerated: () => void }) {
  const [brief, setBrief] = useState("");
  const [headline, setHeadline] = useState("");
  const [label, setLabel] = useState("");
  const [open, setOpen] = useState(true);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { mutate: generate, isPending } = useGenerateGalleryImage();

  useEffect(() => {
    if (isPending) {
      setCountdown(18);
      timerRef.current = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) { clearInterval(timerRef.current!); return 0; }
          return c - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setCountdown(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isPending]);

  const handleGenerate = () => {
    if (!brief.trim()) return;
    generate(
      { market_id: DEMO_MARKET_ID, brief, headline: headline || undefined, label: label || undefined },
      { onSuccess: () => { setBrief(""); setHeadline(""); setLabel(""); onGenerated(); } }
    );
  };

  return (
    <GlassCard className="p-5">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-sm font-semibold text-white"
      >
        <span className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-emerald-400" />
          Generate with AI
        </span>
        <span className="text-[10px] text-gray-500">{open ? "collapse" : "expand"}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 space-y-3">
              <div>
                <Label className="text-xs text-gray-400">Campaign Brief *</Label>
                <Textarea
                  className="mt-1.5 glass border-white/10 min-h-[100px] text-sm"
                  placeholder="Describe the ad concept, target audience, product features, tone…"
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  disabled={isPending}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-gray-400">Headline (optional)</Label>
                  <Input
                    className="mt-1 glass border-white/10 text-sm h-9"
                    placeholder="e.g. Glow in 7 Days"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    disabled={isPending}
                  />
                </div>
                <div>
                  <Label className="text-xs text-gray-400">Label (optional)</Label>
                  <Input
                    className="mt-1 glass border-white/10 text-sm h-9"
                    placeholder="e.g. summer-launch"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </div>
              <Button
                className="w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
                onClick={handleGenerate}
                disabled={isPending || !brief.trim()}
              >
                {isPending ? (
                  <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating…</>
                ) : (
                  <><Sparkles className="mr-1.5 h-4 w-4" /> Generate Image</>
                )}
              </Button>

              <AnimatePresence>
                {isPending && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5"
                  >
                    {/* Progress bar */}
                    <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-white/5">
                      <motion.div
                        initial={{ width: "0%" }}
                        animate={{ width: countdown === 0 ? "95%" : `${((18 - countdown) / 18) * 90}%` }}
                        transition={{ duration: 1, ease: "linear" }}
                        className="h-full rounded-full bg-emerald-gradient"
                      />
                    </div>
                    <p className="text-center text-[11px] text-gray-500">
                      {countdown > 0
                        ? `Gemini Imagen is rendering… ~${countdown}s remaining`
                        : "Finalizing your creative…"}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── Gallery card ───────────────────────────────────────────────────────────────

function GalleryCard({
  item,
  onDelete,
  onOpen,
  canPost,
}: {
  item: any;
  onDelete: () => void;
  onOpen: () => void;
  canPost: boolean;
}) {
  const { getToken } = useAuth();
  const [publishing, setPublishing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const { mutate: deleteItem, isPending: deleting } = useDeleteGalleryItem();

  const src = SOURCE_LABELS[item.source] ?? SOURCE_LABELS.mock;
  const tweetText = `${item.headline}${item.label ? `\n\n#${item.label.replace(/-/g, "")}` : ""}`.slice(0, 280);

  const handlePost = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!showPreview) { setShowPreview(true); return; }
    setPublishing(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/v1/twitter/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ content: tweetText }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = data.detail;
        const msg = typeof detail === "object" ? detail.message : detail ?? "Failed to post";
        toast.error("Post failed", { description: msg });
      } else {
        toast.success("Posted to X!", { description: data.tweet_url ? `View: ${data.tweet_url}` : `@${data.platform_username || "twitter"}` });
        setShowPreview(false);
      }
    } catch (e: any) {
      toast.error("Post failed", { description: e.message });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.94, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
    >
      <GlassCard className="group flex flex-col overflow-hidden p-0 cursor-pointer" onClick={onOpen}>
        {/* Image */}
        <div className="relative aspect-square w-full overflow-hidden bg-white/5">
          <img
            src={item.image_url}
            alt={item.headline}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
            crossOrigin="anonymous"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

          {/* Source badge */}
          <div className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm">
            <span className={src.color}>{src.label}</span>
          </div>

          {/* Hover actions */}
          <div className="absolute inset-x-3 bottom-3 flex gap-2 opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
            <Link
              to="/dashboard/canvas"
              search={{ img: item.image_url, headline: item.headline }}
              onClick={(e) => e.stopPropagation()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/90 py-2 text-[11px] font-semibold text-black backdrop-blur-sm hover:bg-white"
            >
              <PenLine className="h-3.5 w-3.5" /> Canvas
            </Link>
            <button
              onClick={(e) => { e.stopPropagation(); deleteItem(item.id, { onSuccess: onDelete }); }}
              disabled={deleting}
              className="flex items-center justify-center rounded-xl bg-rose-500/80 px-3 backdrop-blur-sm hover:bg-rose-500"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin text-white" /> : <Trash2 className="h-3.5 w-3.5 text-white" />}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-3">
          <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">
            {item.headline}
          </p>
          {item.tags?.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.tags.slice(0, 3).map((tag: string) => (
                <span key={tag} className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] text-gray-500">
                  #{tag}
                </span>
              ))}
            </div>
          )}
          {!item.tags?.length && item.label && (
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-gray-500">
              <Tag className="h-3 w-3" />
              <span>{item.label}</span>
            </div>
          )}
          <AnimatePresence>
            {showPreview && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mt-2 rounded-xl border border-[#1d9bf0]/20 bg-[#0d1117] p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="h-6 w-6 rounded-full bg-gradient-to-br from-[#1d9bf0] to-[#0d5f9e] flex items-center justify-center shrink-0">
                      <Twitter className="h-3 w-3 text-white" />
                    </div>
                    <span className="text-[10px] text-gray-400">Preview tweet</span>
                    <span className={cn("ml-auto font-mono text-[9px]", tweetText.length > 240 ? "text-amber-400" : "text-gray-600")}>
                      {tweetText.length}/280
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-200 leading-relaxed whitespace-pre-wrap">{tweetText}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-auto pt-3 flex gap-2">
            {canPost ? (
              <>
                <Button
                  size="sm"
                  className={cn("flex-1 text-[11px] transition-all", showPreview ? "bg-[#1d9bf0] text-white hover:bg-[#1a8cd8]" : "bg-[#1d9bf0]/15 border border-[#1d9bf0]/30 text-[#1d9bf0] hover:bg-[#1d9bf0]/25")}
                  onClick={handlePost}
                  disabled={publishing}
                >
                  {publishing ? (
                    <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                  ) : showPreview ? (
                    <Send className="mr-1.5 h-3 w-3" />
                  ) : (
                    <Twitter className="mr-1.5 h-3 w-3" />
                  )}
                  {publishing ? "Posting…" : showPreview ? "Post to X" : "Preview"}
                </Button>
                {showPreview && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="glass border-white/10 px-2 text-[11px] text-gray-500"
                    onClick={(e) => { e.stopPropagation(); setShowPreview(false); }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </>
            ) : (
              <Button size="sm" variant="outline" className="flex-1 glass border-white/10 text-[11px] text-gray-500" disabled title="Add Twitter OAuth keys to enable posting">
                <Twitter className="mr-1.5 h-3 w-3 opacity-40" /> Post
              </Button>
            )}
            {!showPreview && (
              <Button size="sm" variant="outline" className="glass border-white/10 px-2" asChild>
                <a href={item.image_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}

// ── Stats strip ────────────────────────────────────────────────────────────────

function StatsStrip({ items }: { items: any[] }) {
  const bySource = items.reduce((acc: Record<string, number>, item: any) => {
    acc[item.source] = (acc[item.source] ?? 0) + 1;
    return acc;
  }, {});

  const stats = [
    { label: "Total Creatives",  value: items.length,              icon: Layers,   color: "text-violet-300 bg-violet-500/10" },
    { label: "Gemini Imagen",    value: bySource.imagen ?? 0,      icon: Cpu,      color: "text-violet-300 bg-violet-500/10" },
    { label: "Canvas Edits",     value: bySource.canvas ?? 0,      icon: Palette,  color: "text-blue-300 bg-blue-500/10" },
    { label: "Demos",            value: bySource.mock ?? 0,        icon: Sparkles, color: "text-gray-300 bg-white/5" },
  ];

  return (
    <div className="grid grid-cols-4 gap-3">
      {stats.map(({ label, value, icon: Icon, color }, i) => (
        <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
          <GlassCard className="flex items-center gap-3 p-3.5">
            <div className={cn("rounded-xl p-2", color)}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-white">{value}</p>
            </div>
          </GlassCard>
        </motion.div>
      ))}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

function GalleryPage() {
  const [filter, setFilter] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const { data, isLoading, refetch } = useGalleryItems(DEMO_MARKET_ID);
  const items: any[] = data?.items ?? [];

  const { data: twitterStatus } = useQuery({
    queryKey: ["twitter-status"],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/status");
      if (!res.ok) return { can_post: false };
      return res.json();
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
  const canPost = twitterStatus?.can_post ?? false;

  const labels = ["all", ...Array.from(new Set(items.map((i: any) => i.label).filter(Boolean)))];
  const filtered = filter === "all" ? items : items.filter((i: any) => i.label === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative flex items-start justify-between gap-4 overflow-hidden rounded-2xl p-1">
        <HologramScreen className="pointer-events-none absolute right-0 top-0 h-32 w-72 opacity-60" />
        <div className="relative">
          <h1 className="text-3xl font-bold tracking-tight">Gallery</h1>
          <p className="mt-1 text-sm text-gray-400">
            AI-generated ad creatives — edit in Canvas, post to social.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="glass border-white/10 shrink-0"
          onClick={() => refetch()}
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isLoading && "animate-spin")} /> Refresh
        </Button>
      </div>

      {/* Twitter connection status */}
      {twitterStatus && (
        <div className={cn(
          "flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px]",
          canPost
            ? "border-[#1d9bf0]/20 bg-[#1d9bf0]/5 text-[#1d9bf0]"
            : "border-amber-400/20 bg-amber-500/5 text-amber-400"
        )}>
          {canPost
            ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
          {canPost
            ? "Twitter connected — hover any image to post directly to X"
            : <>Twitter not configured — add OAuth 1.0a keys to backend/.env to enable posting. <a href="/dashboard/settings" className="underline ml-0.5">Settings →</a></>}
        </div>
      )}

      {/* Stats */}
      {items.length > 0 && <StatsStrip items={items} />}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Left: Generate panel */}
        <div className="space-y-4">
          <GeneratePanel onGenerated={() => refetch()} />

          <GlassCard className="p-4">
            <div className="flex gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">KB-grounded generation</p>
                <p className="mt-1 text-[11px] text-gray-400 leading-relaxed">
                  Briefs are enriched with top-5 Knowledge Base chunks to craft a context-aware
                  Imagen prompt. Click any image to preview, or hover to open in Canvas.
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Keyboard hint */}
          <div className="flex flex-wrap gap-2 text-[10px] text-gray-600">
            {[["←→", "Navigate lightbox"], ["Esc", "Close preview"], ["Click", "Open fullscreen"]].map(([key, desc]) => (
              <span key={key} className="flex items-center gap-1.5">
                <kbd className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-gray-400">{key}</kbd>
                {desc}
              </span>
            ))}
          </div>
        </div>

        {/* Right: Image grid */}
        <div className="space-y-4">
          {/* Filter tabs */}
          {labels.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {labels.map((l) => (
                <button
                  key={l}
                  onClick={() => setFilter(l)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-medium transition-all",
                    filter === l
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                      : "glass border border-white/10 text-gray-400 hover:text-white"
                  )}
                >
                  {l === "all" ? `All (${items.length})` : `${l} (${items.filter((i: any) => i.label === l).length})`}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.06 }}
                  className="aspect-[3/4] animate-pulse rounded-2xl border border-white/5 bg-white/[0.025]"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <GlassCard className="flex flex-col items-center gap-4 py-20 text-center">
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-emerald-500/20 ring-1 ring-white/10"
              >
                <Sparkles className="h-9 w-9 text-violet-300" />
              </motion.div>
              <div>
                <p className="text-sm font-semibold text-gray-300">No images yet</p>
                <p className="mt-1 text-xs text-gray-500 max-w-xs">
                  Write a brief in the panel and click Generate — Gemini Imagen will craft your first AI creative.
                </p>
              </div>
            </GlassCard>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence>
                {filtered.map((item: any) => (
                  <GalleryCard
                    key={item.id}
                    item={item}
                    onDelete={() => refetch()}
                    onOpen={() => setLightboxIndex(filtered.indexOf(item))}
                    canPost={canPost}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <Lightbox
            items={filtered}
            index={lightboxIndex}
            onClose={() => setLightboxIndex(null)}
            onPrev={() => setLightboxIndex((i) => Math.max(0, (i ?? 1) - 1))}
            onNext={() => setLightboxIndex((i) => Math.min(filtered.length - 1, (i ?? 0) + 1))}
            canPost={canPost}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
