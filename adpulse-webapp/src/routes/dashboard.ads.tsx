import { useState, useEffect, useCallback } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { HologramScreen } from "@/components/ap/three-scenes";
import {
  Wand2, Image as ImageIcon, Check, Loader2, Database,
  ChevronDown, ChevronRight, Copy, Send, RefreshCw, ExternalLink,
  Twitter, Instagram, Facebook, Unlink, Zap, BarChart3, Edit3,
  CheckCircle2, AlertCircle, ImagePlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { PlatformIcon } from "@/components/ap/platform-icon";
import {
  useGenerateAds, useProducts, useProductContext,
  useSocialAccounts, useTwitterAuthUrl, useUnlinkSocialAccount,
  usePublishAdToSocial, useGalleryItems,
} from "@/hooks/useApiHooks";
import { useAuth, useUser } from "@clerk/tanstack-react-start";
import { cn } from "@/lib/utils";

type Platform = "instagram" | "facebook" | "x";

const STORE_ID = "00000000-0000-0000-0000-000000000000";

// Platform-specific limits
const CHAR_LIMITS: Record<Platform, number> = {
  x: 280,
  instagram: 2200,
  facebook: 63206,
};

const PLATFORM_COLORS: Record<Platform, string> = {
  x: "from-slate-800 to-slate-900 border-slate-700",
  instagram: "from-pink-600/20 to-purple-600/20 border-pink-500/30",
  facebook: "from-blue-600/20 to-blue-700/20 border-blue-500/30",
};

const PLATFORM_ACCENT: Record<Platform, string> = {
  x: "text-slate-200",
  instagram: "text-pink-300",
  facebook: "text-blue-300",
};

export const Route = createFileRoute("/dashboard/ads")({
  head: () => ({ meta: [{ title: "Ad Studio — AdPulse" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    connected: (s.connected as string) || "",
  }),
  component: AdStudio,
});

// ── Platform-specific ad previews ────────────────────────────────────────────

function TwitterPreview({ headline, body, username = "aurorastudios" }: { headline?: string; body?: string; username?: string }) {
  const text = [headline, body].filter(Boolean).join(" — ") || "Your tweet preview will appear here…";
  const remaining = 280 - text.length;
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-900 p-4 font-sans">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-white">{username}</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
            <span className="text-xs text-slate-400">@{username} · now</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-100 whitespace-pre-line">{text}</p>
          <div className="mt-3 rounded-xl border border-slate-700 bg-slate-800 overflow-hidden">
            <div className="h-32 bg-gradient-to-br from-emerald-500/30 via-teal-500/20 to-blue-500/20 flex items-center justify-center">
              <ImageIcon className="h-8 w-8 text-white/30" />
            </div>
            <div className="p-3">
              <p className="text-[11px] text-slate-400">aurorastudios.com</p>
              <p className="text-sm font-medium text-white">{headline || "Discover Aurora"}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-slate-500">
            {["💬", "🔁", "❤️", "📊", "↗️"].map((e, i) => (
              <button key={i} className="flex items-center gap-1 text-[11px] hover:text-slate-300 transition-colors">
                {e} <span>{[0, 0, 0, 0, 0][i]}</span>
              </button>
            ))}
            <span className={cn("text-[10px]", remaining < 20 ? "text-rose-400" : "text-slate-500")}>
              {remaining}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function InstagramPreview({ headline, body, username = "aurora.studios" }: { headline?: string; body?: string; username?: string }) {
  return (
    <div className="rounded-2xl border border-pink-500/20 bg-black overflow-hidden font-sans">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-0.5">
          <div className="h-full w-full rounded-full bg-black" />
        </div>
        <span className="text-sm font-semibold text-white">{username}</span>
        <span className="ml-auto text-xs text-blue-400 font-semibold">Follow</span>
      </div>
      <div className="aspect-square bg-gradient-to-br from-pink-500/40 via-purple-500/30 to-orange-500/30 flex items-center justify-center relative">
        <ImageIcon className="h-10 w-10 text-white/30" />
        <div className="absolute bottom-3 left-3 right-3">
          <p className="text-lg font-bold text-white drop-shadow-lg leading-tight">{headline || "Glow into summer ✨"}</p>
        </div>
      </div>
      <div className="px-3 py-2.5">
        <div className="flex items-center gap-3 mb-2">
          {["❤️", "💬", "↗️"].map((e, i) => <button key={i} className="text-lg hover:scale-110 transition-transform">{e}</button>)}
          <button className="ml-auto text-lg hover:scale-110 transition-transform">🔖</button>
        </div>
        <p className="text-xs text-white leading-relaxed">
          <span className="font-semibold">{username} </span>
          {body || "Soft skin, brighter days. Discover the Aurora summer drop — limited release."}
          <span className="text-blue-400"> #auroraglow #skincare #glow</span>
        </p>
        <p className="mt-1 text-[10px] text-gray-500">Sponsored</p>
      </div>
    </div>
  );
}

function FacebookPreview({ headline, body, cta = "Shop Now" }: { headline?: string; body?: string; cta?: string }) {
  return (
    <div className="rounded-2xl border border-blue-500/20 bg-[#18191a] overflow-hidden font-sans">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600" />
        <div>
          <p className="text-sm font-semibold text-white">Aurora Studios</p>
          <p className="text-[10px] text-gray-400">Sponsored · 🌐</p>
        </div>
      </div>
      <p className="px-3 pb-2 text-sm text-gray-200">{body || "Your skin deserves the best. Shop Aurora's premium range — clinically tested and loved by thousands."}</p>
      <div className="aspect-video bg-gradient-to-br from-blue-500/30 via-indigo-500/20 to-purple-500/20 flex items-center justify-center">
        <ImageIcon className="h-10 w-10 text-white/30" />
      </div>
      <div className="flex items-center justify-between border-t border-white/5 bg-[#242526] px-3 py-2.5">
        <div>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">aurorastudios.com</p>
          <p className="text-sm font-semibold text-white">{headline || "Shop Aurora — Glow Brighter"}</p>
        </div>
        <button className="rounded-md bg-[#3a3b3c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4a4b4c] transition-colors">
          {cta}
        </button>
      </div>
    </div>
  );
}

// ── Social account connection strip ──────────────────────────────────────────

function ConnectBadge({
  platform, account, onConnect, onDisconnect, connecting,
}: {
  platform: Platform;
  account?: any;
  onConnect: () => void;
  onDisconnect: (id: string) => void;
  connecting: boolean;
}) {
  const icons = { x: <Twitter className="h-3.5 w-3.5" />, instagram: <Instagram className="h-3.5 w-3.5" />, facebook: <Facebook className="h-3.5 w-3.5" /> };
  const labels = { x: "X / Twitter", instagram: "Instagram", facebook: "Facebook" };
  const connected = !!account;

  return (
    <div className={cn(
      "flex items-center gap-2.5 rounded-xl px-3 py-2 ring-1 transition-all",
      connected
        ? "bg-emerald-500/5 ring-emerald-400/20"
        : "bg-white/[0.02] ring-white/10 hover:ring-white/20",
    )}>
      <span className={connected ? "text-emerald-300" : "text-gray-500"}>{icons[platform]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-white leading-none">{labels[platform]}</p>
        {connected ? (
          <p className="mt-0.5 text-[10px] text-emerald-400 leading-none truncate">@{account.platform_username || "connected"}</p>
        ) : (
          <p className="mt-0.5 text-[10px] text-gray-500 leading-none">Not connected</p>
        )}
      </div>
      {connected ? (
        <button
          onClick={() => onDisconnect(account.id)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] text-gray-400 hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
        >
          <Unlink className="h-3 w-3" /> Unlink
        </button>
      ) : (
        <button
          onClick={onConnect}
          disabled={connecting || platform !== "x"}
          className={cn(
            "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-all",
            platform === "x"
              ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-60"
              : "bg-white/5 text-gray-500 cursor-not-allowed",
          )}
          title={platform !== "x" ? "Coming soon" : undefined}
        >
          {connecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <ExternalLink className="h-3 w-3" />}
          {platform === "x" ? "Connect" : "Soon"}
        </button>
      )}
    </div>
  );
}

// ── KB Context panel ──────────────────────────────────────────────────────────

function KgContextPanel({ context }: { context: any }) {
  const [open, setOpen] = useState(false);
  if (!context?.has_knowledge_base) return null;
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 overflow-hidden"
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-xs text-emerald-300 hover:bg-white/[0.02] transition-colors"
      >
        <Database className="h-3.5 w-3.5" />
        <span className="font-medium">KB context loaded</span>
        <span className="ml-auto text-[10px] text-emerald-400/70">{context.chunk_count ?? 0} chunks</span>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="space-y-2 border-t border-emerald-400/10 px-3 pb-3 pt-2.5 text-[11px]">
              {context.brand_voice && (
                <div><span className="text-emerald-400/80">Brand Voice</span><p className="mt-0.5 text-gray-300">{context.brand_voice}</p></div>
              )}
              {context.target_audience && (
                <div><span className="text-emerald-400/80">Audience</span><p className="mt-0.5 text-gray-300">{context.target_audience}</p></div>
              )}
              {context.unique_selling_points?.length > 0 && (
                <div>
                  <span className="text-emerald-400/80">USPs</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {context.unique_selling_points.slice(0, 4).map((u: string) => (
                      <span key={u} className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-gray-300">{u}</span>
                    ))}
                  </div>
                </div>
              )}
              {context.key_features?.length > 0 && (
                <div>
                  <span className="text-emerald-400/80">Features</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {context.key_features.slice(0, 5).map((f: string) => (
                      <span key={f} className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">{f}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Variant card with inline editing ─────────────────────────────────────────

function VariantCard({
  variant, index, platform, onPublish, isPublishing, hasConnected,
}: {
  variant: any;
  index: number;
  platform: Platform;
  onPublish: (v: any) => void;
  isPublishing: boolean;
  hasConnected: boolean;
}) {
  const [headline, setHeadline] = useState(variant.headline || "");
  const [copy, setCopy] = useState(variant.ad_copy || "");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const combined = `${headline} — ${copy}`;
  const limit = CHAR_LIMITS[platform];
  const charCount = combined.length;
  const pct = Math.min(charCount / limit, 1);
  const overLimit = charCount > limit;

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(combined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [combined]);

  const ctrColors = variant.predicted_ctr
    ? variant.predicted_ctr >= 4.5 ? "text-emerald-300" : variant.predicted_ctr >= 3 ? "text-amber-300" : "text-gray-400"
    : "text-gray-500";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07 }}
    >
      <GlassCard className="overflow-hidden p-0 hover:ring-1 hover:ring-emerald-400/15 transition-all">
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-[10px] font-bold text-emerald-300">
            {variant.variant_label}
          </span>
          <span className="text-xs text-gray-400">Variant {variant.variant_label}</span>
          {variant.predicted_ctr != null && (
            <span className={cn("ml-auto flex items-center gap-1 text-xs font-semibold", ctrColors)}>
              <BarChart3 className="h-3 w-3" />
              {variant.predicted_ctr.toFixed(1)}% CTR
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          {/* Image placeholder */}
          <div className="relative h-24 overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-purple-500/10 flex items-center justify-center">
            <ImageIcon className="h-7 w-7 text-white/20" />
            <Link
              to="/dashboard/gallery"
              className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/40 transition-opacity text-[11px] font-medium text-white gap-1.5"
            >
              <ImagePlus className="h-4 w-4" /> Pick from Gallery
            </Link>
          </div>

          {/* Headline */}
          {editing ? (
            <Input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="glass border-white/10 text-sm font-semibold"
              placeholder="Headline"
            />
          ) : (
            <p className="text-sm font-semibold text-white leading-snug">{headline || "—"}</p>
          )}

          {/* Copy */}
          {editing ? (
            <Textarea
              value={copy}
              onChange={(e) => setCopy(e.target.value)}
              className="glass border-white/10 text-xs resize-none"
              rows={3}
              placeholder="Ad copy…"
            />
          ) : (
            <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed">{copy || "—"}</p>
          )}

          {/* Char meter */}
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-white/5 overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all", overLimit ? "bg-rose-500" : pct > 0.8 ? "bg-amber-400" : "bg-emerald-400")}
                style={{ width: `${pct * 100}%` }}
              />
            </div>
            <p className={cn("text-right text-[10px]", overLimit ? "text-rose-400" : "text-gray-600")}>
              {charCount} / {limit} chars
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 border-t border-white/5 px-3 py-2.5">
          <button
            onClick={() => setEditing((e) => !e)}
            className={cn(
              "flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium transition-colors",
              editing ? "bg-emerald-500/15 text-emerald-300" : "text-gray-400 hover:text-white hover:bg-white/5",
            )}
          >
            <Edit3 className="h-3 w-3" /> {editing ? "Done" : "Edit"}
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            onClick={() => onPublish({ ...variant, headline, ad_copy: copy })}
            disabled={!hasConnected || isPublishing || overLimit}
            className={cn(
              "ml-auto flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-all",
              hasConnected && !overLimit
                ? "bg-emerald-gradient text-black hover:opacity-90"
                : "bg-white/5 text-gray-500 cursor-not-allowed",
            )}
            title={!hasConnected ? "Connect a platform first" : overLimit ? "Text exceeds platform limit" : "Publish"}
          >
            {isPublishing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
            Publish
          </button>
        </div>
      </GlassCard>
    </motion.div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const DUMMY_PRODUCT_UUID = "00000000-0000-0000-0000-000000000001";
const TONES = ["Playful", "Bold", "Minimalist", "Luxury", "Urgent"];

function AdStudio() {
  const { connected } = useSearch({ from: "/dashboard/ads" });
  const { userId } = useAuth();
  const { user } = useUser();

  const [tone, setTone] = useState("Playful");
  const [platforms, setPlatforms] = useState<Platform[]>(["x", "instagram"]);
  const [activePlatform, setActivePlatform] = useState<Platform>("x");
  const [brandVoice, setBrandVoice] = useState("Warm, witty, slightly poetic. Avoid jargon.");
  const [cta, setCta] = useState("Shop the drop");
  const [useKb, setUseKb] = useState(false);
  const [selectedProductIdx, setSelectedProductIdx] = useState(0);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState(connected === "twitter" ? "Twitter connected successfully!" : "");

  const { data: productsData } = useProducts();
  const products = productsData?.items ?? [];
  const selectedProduct = products[selectedProductIdx];

  const { data: socialData } = useSocialAccounts(userId ?? undefined);
  const socialAccounts: any[] = socialData?.accounts ?? [];
  const twitterAccount = socialAccounts.find((a) => a.platform === "twitter");

  const { mutate: getAuthUrl, isPending: connectingTwitter } = useTwitterAuthUrl();
  const { mutate: unlink } = useUnlinkSocialAccount();
  const { mutate: publish, isPending: isPublishing } = usePublishAdToSocial();

  const { data: kgContext } = useProductContext(
    useKb ? (selectedProduct?.id ?? DUMMY_PRODUCT_UUID) : undefined,
    STORE_ID,
    `Generate a ${tone.toLowerCase()} ad campaign`,
  );

  const {
    mutate: generate,
    data: generatedData,
    isPending: isGenerating,
    reset,
  } = useGenerateAds();

  // Clear banner after 4s
  useEffect(() => {
    if (!successBanner) return;
    const t = setTimeout(() => setSuccessBanner(""), 4000);
    return () => clearTimeout(t);
  }, [successBanner]);

  const togglePlatform = (p: Platform) => {
    setPlatforms((arr) => {
      const next = arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p];
      if (next.length > 0 && !next.includes(activePlatform)) setActivePlatform(next[0]);
      return next;
    });
  };

  const handleGenerate = () => {
    generate({
      store_id: STORE_ID,
      product_id: selectedProduct?.id ?? DUMMY_PRODUCT_UUID,
      platforms: platforms.map((p) => (p === "x" ? "twitter" : p)),
      tone: (kgContext?.suggested_tone || tone).toLowerCase(),
      brand_voice: kgContext?.brand_voice || brandVoice,
      cta_text: cta,
      num_variants: 3,
      use_knowledge_base: useKb,
    });
  };

  const handleTwitterConnect = () => {
    getAuthUrl(
      { storeId: STORE_ID, userId: userId ?? "", returnTo: "/dashboard/ads" },
      {
        onSuccess: (data) => {
          window.location.href = data.auth_url;
        },
      },
    );
  };

  const handlePublish = (variant: any) => {
    if (!variant.id) {
      setSuccessBanner("Publish requires a saved ad ID — generate first.");
      return;
    }
    setPublishingId(variant.id);
    publish(variant.id, {
      onSuccess: (res) => {
        setSuccessBanner(`Published to @${res.platform_username}!`);
        setPublishingId(null);
      },
      onError: (err: any) => {
        setSuccessBanner(`Publish failed: ${err.message}`);
        setPublishingId(null);
      },
    });
  };

  const defaultVariants = [
    { variant_label: "A", headline: "Glow brighter", ad_copy: "Click Generate to create AI-powered ad variants.", predicted_ctr: undefined },
    { variant_label: "B", headline: "Shine different", ad_copy: "Powered by Gemini AI — optimized per platform.", predicted_ctr: undefined },
    { variant_label: "C", headline: "Aurora awaits", ad_copy: "Platform-optimized copy generated in seconds.", predicted_ctr: undefined },
  ];

  const variants = generatedData?.variants?.length ? generatedData.variants : defaultVariants;
  const activeVariant = variants[0];

  return (
    <div className="space-y-5">
      {/* Success / error banner */}
      <AnimatePresence>
        {successBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ring-1",
              successBanner.includes("fail") || successBanner.includes("error")
                ? "bg-rose-500/10 text-rose-300 ring-rose-400/20"
                : "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20",
            )}
          >
            {successBanner.includes("fail") ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {successBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <HologramScreen className="pointer-events-none absolute right-0 top-0 h-full w-72 opacity-80" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">AI-Powered</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Ad Studio</h1>
            <p className="mt-1 text-sm text-gray-400">Generate, edit, and publish platform-perfect ads with AI.</p>
          </div>
          <Button
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60 shrink-0"
            onClick={handleGenerate}
            disabled={isGenerating || platforms.length === 0}
          >
            {isGenerating ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating…</>
            ) : (
              <><Wand2 className="mr-1.5 h-4 w-4" /> Generate with AI</>
            )}
          </Button>
        </div>
      </GlassCard>

      {/* Connected platforms strip */}
      <GlassCard className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="h-3.5 w-3.5 text-emerald-300" />
          <span className="text-xs font-semibold text-gray-300">Connected Platforms</span>
          <span className="ml-auto text-[10px] text-gray-500">Tokens encrypted with AES-256</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <ConnectBadge
            platform="x"
            account={twitterAccount}
            onConnect={handleTwitterConnect}
            onDisconnect={(id) => unlink(id)}
            connecting={connectingTwitter}
          />
          <ConnectBadge
            platform="instagram"
            account={socialAccounts.find((a) => a.platform === "instagram")}
            onConnect={() => {}}
            onDisconnect={(id) => unlink(id)}
            connecting={false}
          />
          <ConnectBadge
            platform="facebook"
            account={socialAccounts.find((a) => a.platform === "facebook")}
            onConnect={() => {}}
            onDisconnect={(id) => unlink(id)}
            connecting={false}
          />
        </div>
      </GlassCard>

      <div className="grid gap-5 xl:grid-cols-[340px_1fr_1fr]">
        {/* ── Config panel ──────────────────────────────────── */}
        <div className="space-y-4">
          <GlassCard className="p-5">
            <h3 className="mb-4 text-sm font-semibold">Configuration</h3>
            <div className="space-y-4">
              {/* Product */}
              <div>
                <Label className="text-xs">Product</Label>
                <select
                  className="mt-1.5 w-full rounded-lg glass border border-white/10 bg-transparent px-3 py-2 text-sm text-white"
                  value={selectedProductIdx}
                  onChange={(e) => { setSelectedProductIdx(Number(e.target.value)); reset(); }}
                >
                  {products.length > 0 ? products.map((p: any, i: number) => (
                    <option key={p.id} value={i} className="bg-gray-900">{p.name ?? p.title}</option>
                  )) : (
                    <>
                      <option value={0} className="bg-gray-900">Aurora Glow Serum</option>
                      <option value={1} className="bg-gray-900">Aurora Sleep Tea</option>
                      <option value={2} className="bg-gray-900">Aurora Linen Set</option>
                    </>
                  )}
                </select>
              </div>

              {/* Tone */}
              <div>
                <Label className="text-xs">Tone</Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t}
                      onClick={() => setTone(t)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs ring-1 transition-all",
                        tone === t
                          ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                          : "bg-white/[0.03] text-gray-400 ring-white/10 hover:text-white",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Platforms */}
              <div>
                <Label className="text-xs">Platforms</Label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(["x", "instagram", "facebook"] as Platform[]).map((p) => {
                    const active = platforms.includes(p);
                    return (
                      <button
                        key={p}
                        onClick={() => togglePlatform(p)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] ring-1 transition-all",
                          active ? "bg-emerald-500/10 ring-emerald-400/30 text-emerald-300" : "bg-white/[0.03] ring-white/10 text-gray-400 hover:ring-white/20",
                        )}
                      >
                        <PlatformIcon platform={p} />
                        {p === "x" ? "X" : p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Brand voice */}
              <div>
                <Label className="text-xs">Brand voice</Label>
                <Textarea
                  className="mt-1.5 glass border-white/10 text-sm resize-none"
                  value={brandVoice}
                  onChange={(e) => setBrandVoice(e.target.value)}
                  rows={2}
                />
              </div>

              {/* CTA */}
              <div>
                <Label className="text-xs">Call to action</Label>
                <Input className="mt-1.5 glass border-white/10 text-sm" value={cta} onChange={(e) => setCta(e.target.value)} />
              </div>

              {/* KB toggle */}
              <button
                onClick={() => setUseKb((v) => !v)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs ring-1 transition-all",
                  useKb ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25" : "bg-white/[0.03] text-gray-400 ring-white/10 hover:ring-white/20",
                )}
              >
                <Database className="h-3.5 w-3.5" />
                <span className="font-medium">Use Knowledge Base</span>
                <div className={cn("ml-auto h-4 w-8 rounded-full transition-colors relative", useKb ? "bg-emerald-500" : "bg-white/10")}>
                  <div className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", useKb ? "left-4" : "left-0.5")} />
                </div>
              </button>

              {kgContext && <KgContextPanel context={kgContext} />}
            </div>
          </GlassCard>

          {/* Quick links */}
          <GlassCard className="p-4 space-y-2">
            <p className="text-xs font-semibold text-gray-400 mb-3">Quick Links</p>
            {[
              { label: "Knowledge Base", to: "/dashboard/ingestion", icon: Database, desc: "Upload brand docs" },
              { label: "Gallery", to: "/dashboard/gallery", icon: ImageIcon, desc: "AI-generated images" },
              { label: "Canvas", to: "/dashboard/canvas", icon: Edit3, desc: "Custom design editor" },
            ].map(({ label, to, icon: Icon, desc }) => (
              <Link
                key={to}
                to={to as any}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-gray-400 hover:bg-white/[0.04] hover:text-white transition-colors group"
              >
                <Icon className="h-3.5 w-3.5 text-emerald-400/70 group-hover:text-emerald-300" />
                <div>
                  <p className="font-medium leading-none text-white">{label}</p>
                  <p className="mt-0.5 text-[10px] text-gray-500">{desc}</p>
                </div>
                <ChevronRight className="ml-auto h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
            ))}
          </GlassCard>
        </div>

        {/* ── Live Preview ──────────────────────────────────── */}
        <div className="space-y-4">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-sm font-semibold">Live Preview</h3>
              <div className="flex gap-1 ml-2">
                {platforms.map((p) => (
                  <button
                    key={p}
                    onClick={() => setActivePlatform(p)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ring-1",
                      activePlatform === p
                        ? "bg-white/10 text-white ring-white/20"
                        : "text-gray-500 ring-transparent hover:ring-white/10 hover:text-gray-300",
                    )}
                  >
                    {p === "x" ? "X" : p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activePlatform}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
              >
                {activePlatform === "x" && (
                  <TwitterPreview
                    headline={activeVariant?.headline}
                    body={activeVariant?.ad_copy}
                    username={twitterAccount?.platform_username || user?.username || "aurorastudios"}
                  />
                )}
                {activePlatform === "instagram" && (
                  <InstagramPreview headline={activeVariant?.headline} body={activeVariant?.ad_copy} />
                )}
                {activePlatform === "facebook" && (
                  <FacebookPreview headline={activeVariant?.headline} body={activeVariant?.ad_copy} cta={cta} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Platform stats */}
          <GlassCard className="p-4">
            <p className="mb-3 text-xs font-semibold text-gray-400">Platform Benchmarks</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Avg CTR", value: "2.1%", note: "across all platforms" },
                { label: "Best Platform", value: platforms.includes("instagram") ? "Instagram" : "X", note: "highest engagement" },
                { label: "Char limit", value: `${CHAR_LIMITS[activePlatform].toLocaleString()}`, note: activePlatform },
              ].map(({ label, value, note }) => (
                <div key={label} className="rounded-xl bg-white/[0.03] p-3 text-center">
                  <p className="text-[9px] uppercase tracking-wider text-gray-600">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-white">{value}</p>
                  <p className="text-[10px] text-gray-500">{note}</p>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* ── Generated variants ────────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Generated Variants{" "}
              {isGenerating && <Loader2 className="inline h-3.5 w-3.5 animate-spin text-emerald-300 ml-1" />}
            </h3>
            {generatedData && (
              <button onClick={handleGenerate} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors">
                <RefreshCw className="h-3 w-3" /> Regenerate
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {variants.map((v: any, i: number) => (
              <VariantCard
                key={`${v.variant_label}-${isGenerating}`}
                variant={v}
                index={i}
                platform={activePlatform}
                onPublish={handlePublish}
                isPublishing={isPublishing && publishingId === v.id}
                hasConnected={!!twitterAccount || socialAccounts.length > 0}
              />
            ))}
          </AnimatePresence>

          {!twitterAccount && (
            <div className="rounded-xl border border-dashed border-white/10 p-4 text-center">
              <Twitter className="mx-auto mb-2 h-6 w-6 text-gray-600" />
              <p className="text-xs text-gray-500">Connect X/Twitter above to publish variants directly</p>
              <button
                onClick={handleTwitterConnect}
                disabled={connectingTwitter}
                className="mt-2 flex items-center gap-1.5 mx-auto rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors disabled:opacity-60"
              >
                {connectingTwitter ? <Loader2 className="h-3 w-3 animate-spin" /> : <ExternalLink className="h-3 w-3" />}
                Connect X / Twitter
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
