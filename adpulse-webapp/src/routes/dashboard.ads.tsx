import { useState, useEffect, useRef } from "react";
import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { HologramScreen } from "@/components/ap/three-scenes";
import {
  Sparkles,
  Pause,
  Play,
  RefreshCw,
  Wand2,
  Image as ImageIcon,
  Check,
  Loader2,
  FileText,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { 
  useGenerateAds, 
  useProducts, 
  useVoiceover, 
  useCampaigns, 
  useCreateVariant 
} from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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

function PreviewMock({
  platform,
  headline,
  body,
  imageUrl,
}: {
  platform: Platform;
  headline?: string;
  body?: string;
  imageUrl?: string;
}) {
  const labels: Record<Platform, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    x: "X (Twitter)",
  };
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
        <div className="relative mt-3 h-44 overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500/30 via-amber-500/20 to-rose-500/20">
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Ad Creative"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute inset-0 flex items-end p-4">
            <p className="text-lg font-bold text-white drop-shadow">
              {headline || "Glow into summer ✨"}
            </p>
          </div>
        </div>

function Waveform({ audioUrl }: { audioUrl?: string }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [time, setTime] = useState(0);

  useEffect(() => {
    let frame: number;
    const animate = () => {
      if (playing) {
        setTime((t) => t + 0.1);
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Handle URL changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlaying(false);
    }
  }, [audioUrl]);

  const togglePlay = () => {
    if (!audioUrl) return;
    if (!audioRef.current) {
      const audio = new Audio(audioUrl);
      audio.onended = () => setPlaying(false);
      audioRef.current = audio;
      audio.play().catch(console.error);
      setPlaying(true);
    } else {
      if (playing) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(console.error);
      }
      setPlaying(!playing);
    }
  };

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          disabled={!audioUrl}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-black transition-all duration-500 disabled:opacity-50",
            audioUrl ? "bg-emerald-gradient glow-emerald scale-105" : "bg-white/10 text-white/40",
            playing && "ring-4 ring-emerald-500/20"
          )}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
        </button>
        <div className="flex h-12 flex-1 items-center gap-[3px] px-2">
          {Array.from({ length: 40 }).map((_, i) => {
            const seed = i / 4;
            const h = 0.2 + Math.abs(Math.sin(seed + (playing ? time : 0))) * 0.7;
            return (
              <motion.div
                key={i}
                animate={{ height: `${h * 100}%` }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className={cn(
                  "flex-1 rounded-full transition-colors duration-500",
                  playing ? "bg-emerald-400 glow-emerald-sm" : "bg-white/10"
                )}
              />
            );
          })}
        </div>
        <div className="flex flex-col items-end">
          <span className="font-mono text-[10px] uppercase tracking-tighter text-emerald-300">
            {playing ? "Playing" : audioUrl ? "Ready" : "Empty"}
          </span>
          <span className="font-mono text-xs text-gray-500">
            {audioUrl ? "0:12" : "--:--"}
          </span>
        </div>
      </div>
    </GlassCard>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const DUMMY_PRODUCT_UUID = "00000000-0000-0000-0000-000000000001";
const TONES = ["Playful", "Bold", "Minimalist", "Luxury", "Urgent"];

function AdStudio() {
  const routerState = useRouterState();
  const incomingBlueprint = (routerState.location.state as any)?.blueprint;

  const [tone, setTone] = useState("Playful");
  const [platforms, setPlatforms] = useState<Platform[]>(["x", "instagram"]);
  const [activePlatform, setActivePlatform] = useState<Platform>("x");
  const [brandVoice, setBrandVoice] = useState("Warm, witty, slightly poetic. Avoid jargon.");
  const [cta, setCta] = useState("Shop the drop");
  const [blueprint, setBlueprint] = useState<string | null>(incomingBlueprint || null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");

  const { mutate: refine, isPending: isRefining } = useRefineVoice();
  const { data: campaignsData } = useCampaigns();
  const { mutate: saveVariant, isPending: isSaving } = useCreateVariant();

  const campaigns = campaignsData?.items ?? [];

  const handleRefine = () => {
    if (!brandVoice.trim()) return;
    refine({ raw_voice: brandVoice }, {
      onSuccess: (data: any) => setBrandVoice(data.refined_voice)
    });
  };

  const tones = ["Playful", "Bold", "Minimalist", "Luxury"];

  const { data: productsData } = useProducts();
  const products = productsData?.items ?? [];
  const selectedProduct = products[selectedProductIdx];

  const [selectedProductIdx, setSelectedProductIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  const {
    mutate: generate,
    data: generatedData,
    isPending: isGenerating,
    reset,
  } = useGenerateAds();

  const {
    mutate: generateVoiceover,
    data: voiceoverData,
    isPending: isGeneratingVoice,
  } = useVoiceover();

  const togglePlatform = (p: Platform) =>
    setPlatforms((arr) => (arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p]));

  const handleSaveToCampaign = () => {
    if (!selectedCampaignId) {
      toast.error("Please select a campaign first.");
      return;
    }
    const currentAd = variants[selectedVariantIdx];
    if (!currentAd) return;

    saveVariant({
      campaignId: selectedCampaignId,
      data: {
        variant_label: `AI Variant - ${tone}`,
        headline: currentAd.headline,
        ad_copy: currentAd.ad_copy,
        cta_text: currentAd.cta_text,
        image_url: currentAd.image_url,
        voiceover_url: currentAd.voiceover_url
      }
    }, {
      onSuccess: () => toast.success("Ad saved to campaign!")
    });
  };

  const handleGenerate = () => {
    const selectedProduct = products[selectedProductIdx];
    setSelectedVariantIdx(0); // Reset selection on new generation
    
    // Combine brand voice with blueprint for the prompt
    const finalContext = blueprint 
      ? `${brandVoice}\n\nSTRICTLY FOLLOW THIS AD STRUCTURE:\n${blueprint}`
      : brandVoice;

    generate({
      store_id: DUMMY_STORE_UUID,
      product_id: selectedProduct?.id ?? DUMMY_PRODUCT_UUID,
      platforms: platforms.map((p) => (p === "x" ? "twitter" : p)),
      tone: tone.toLowerCase(),
      brand_voice: finalContext,
      num_variants: 3,
    });
  };

  const variants: Array<{
    variant_label: string;
    headline: string;
    ad_copy: string;
    cta_text: string;
    image_url?: string;
    voiceover_url?: string;
    predicted_ctr?: number;
  }> = generatedData?.variants ?? [
    {
      variant_label: "A",
      headline: "Glow brighter",
      ad_copy: "Click Generate to create AI-powered variants.",
      cta_text: "Shop Now",
      predicted_ctr: undefined,
    },
    {
      variant_label: "B",
      headline: "Shine different",
      ad_copy: "Powered by Gemini AI.",
      cta_text: "Learn More",
      predicted_ctr: undefined,
    },
    {
      variant_label: "C",
      headline: "Aurora awaits",
      ad_copy: "Platform-optimized copy generated in seconds.",
      cta_text: "Try Now",
      predicted_ctr: undefined,
    },
  ];

  const selectedVariant = variants[selectedVariantIdx] || variants[0];
  const previewHeadline = selectedVariant?.headline;
  const previewBody = selectedVariant?.ad_copy;
  const previewImage = selectedVariant?.image_url;
  const previewVoiceover = selectedVariant?.voiceover_url;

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
          {blueprint && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
              <GlassCard className="p-4 border-emerald-500/30 bg-emerald-500/5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <FileText className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">Blueprint Active</span>
                  </div>
                  <button onClick={() => setBlueprint(null)} className="text-gray-500 hover:text-white transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 line-clamp-2 italic">"{blueprint}"</p>
              </GlassCard>
            </motion.div>
          )}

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
              <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-gray-500 uppercase font-black tracking-widest">Brand Voice</Label>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-7 px-2 text-[10px] text-emerald-500 hover:text-emerald-400 hover:bg-emerald-500/10 gap-1.5"
                  onClick={handleRefine}
                  disabled={isRefining}
                >
                  {isRefining ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                  Refine with AI
                </Button>
              </div>
              <Textarea
                className="h-28 glass border-white/5 focus:border-emerald-500/30 transition-all text-sm leading-relaxed"
                value={brandVoice}
                onChange={(e) => setBrandVoice(e.target.value)}
                placeholder="How should your brand sound?"
              />
            </div>
              <div className="space-y-3">
                <Label className="text-xs text-gray-500 uppercase font-black tracking-widest">Target Campaign</Label>
                <select 
                  className="flex h-9 w-full rounded-md border border-white/5 bg-white/[0.03] px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                  value={selectedCampaignId}
                  onChange={e => setSelectedCampaignId(e.target.value)}
                >
                  <option value="" disabled>Select a Campaign</option>
                  {campaigns.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label>CTA</Label>
                <Input
                  className="mt-1.5 glass border-white/10"
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  placeholder="Shop the drop"
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full bg-emerald-gradient text-black font-black uppercase tracking-widest h-12 shadow-glow-emerald hover:opacity-90 transition-all"
              >
                {isGenerating ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Sparkles className="h-5 w-5 mr-2" />}
                {isGenerating ? "Analyzing & Generating..." : "Generate Creative Burst"}
              </Button>

              {generatedData && (
                <Button
                  variant="outline"
                  onClick={handleSaveToCampaign}
                  disabled={isSaving || !selectedCampaignId}
                  className="w-full border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 h-12 font-black uppercase tracking-widest mt-2"
                >
                  {isSaving ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <FileText className="h-5 w-5 mr-2" />}
                  Save & Commit to Campaign
                </Button>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" /> Voiceover
              </h3>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[10px] uppercase tracking-wider text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/10"
                disabled={isGeneratingVoice || !selectedVariant?.ad_copy}
                onClick={() =>
                  generateVoiceover({
                    script: selectedVariant.ad_copy,
                    voice: "en-US-Neural2-F",
                  })
                }
              >
                {isGeneratingVoice ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  "Regenerate"
                )}
              </Button>
            </div>
            <Waveform audioUrl={previewVoiceover || voiceoverData?.audio_url} />
          </GlassCard>
        </div>

        {/* ── Live Preview ──────────────────────────────────── */}
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {platforms.map((p) => (
              <motion.div key={p} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <PreviewMock
                  platform={p}
                  headline={previewHeadline}
                  body={previewBody}
                  imageUrl={previewImage}
                />
              </motion.div>
            ))}
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Generated variants</h3>
            <div className="grid gap-3 md:grid-cols-3">
              <AnimatePresence>
                {variants.map((v, i) => (
                  <motion.div
                    key={`${v.variant_label}-${isGenerating}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                  >
                    <GlassCard className="p-4">
                      <div className="relative mb-3 flex h-32 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/30 via-amber-500/20 to-rose-500/20 overflow-hidden">
                        {isGenerating ? (
                          <Loader2 className="h-6 w-6 animate-spin text-white/60" />
                        ) : v.image_url ? (
                          <img
                            src={v.image_url}
                            alt={`Variant ${v.variant_label}`}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-8 w-8 text-white/60" />
                        )}
                      </div>
                      <p className="text-sm font-semibold">Variant {v.variant_label}</p>
                      {v.predicted_ctr != null ? (
                        <p className="mt-1 text-xs text-gray-400">
                           Predicted CTR{" "}
                          <span className="text-emerald-300">{v.predicted_ctr.toFixed(1)}%</span>
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-gray-500 line-clamp-2">{v.ad_copy}</p>
                      )}
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          className={cn(
                            "flex-1 transition-all duration-300",
                            selectedVariantIdx === i
                              ? "bg-emerald-500 text-black glow-emerald"
                              : "bg-white/5 text-white hover:bg-white/10"
                          )}
                          onClick={() => setSelectedVariantIdx(i)}
                        >
                          <Check className={cn("mr-1 h-3 w-3", selectedVariantIdx !== i && "hidden")} />
                          {selectedVariantIdx === i ? "Selected" : "Use"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="glass border-white/10"
                          onClick={handleGenerate}
                        >
                          <RefreshCw className="h-3 w-3" />
                        </Button>
                      </div>
                    </GlassCard>
                  </motion.div>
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
