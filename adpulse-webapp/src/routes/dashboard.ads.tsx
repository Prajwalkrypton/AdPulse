import { useState, useEffect, useRef } from "react";
import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { HologramScreen } from "@/components/ap/three-scenes";
import {
  Sparkles, Pause, Play, RefreshCw, Wand2,
  Image as ImageIcon, Check, Loader2, FileText, X, Twitter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { PlatformIcon } from "@/components/ap/platform-icon";
import {
  useGenerateAds, useProducts, useVoiceover,
  useCampaigns, useCreateVariant, useRefineVoice,
} from "@/hooks/useApiHooks";
import { useAuth } from "@clerk/tanstack-react-start";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { fetchApi } from "@/lib/api";

type Platform = "instagram" | "facebook" | "x";

const STORE_ID = "00000000-0000-0000-0000-000000000000";
const DUMMY_PRODUCT_UUID = "00000000-0000-0000-0000-000000000001";
const TONES = ["Playful", "Bold", "Minimalist", "Luxury", "Urgent"];

const CHAR_LIMITS: Record<Platform, number> = {
  x: 280,
  instagram: 2200,
  facebook: 63206,
};

export const Route = createFileRoute("/dashboard/ads")({
  head: () => ({ meta: [{ title: "Ad Studio — AdPulse" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    connected: (s.connected as string) || "",
  }),
  component: AdStudio,
});

// ── Platform preview ──────────────────────────────────────────────────────────

function PreviewMock({
  platform, headline, body, imageUrl,
}: {
  platform: Platform; headline?: string; body?: string; imageUrl?: string;
}) {
  const label = { x: "X (Twitter)", instagram: "Instagram", facebook: "Facebook" }[platform];
  const text = [headline, body].filter(Boolean).join(" — ") || "Your ad preview will appear here…";
  const remaining = CHAR_LIMITS[platform] - text.length;

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-2 flex items-center gap-2">
        <PlatformIcon platform={platform as any} />
        <span className="text-xs font-semibold text-gray-400">{label} Preview</span>
        <span className={cn("ml-auto font-mono text-[10px]", remaining < 20 ? "text-rose-400" : "text-gray-500")}>
          {remaining.toLocaleString()} left
        </span>
      </div>
      <div className="relative mt-2 h-40 overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500/25 via-amber-500/15 to-rose-500/20">
        {imageUrl ? (
          <img src={imageUrl} alt="Ad" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <ImageIcon className="h-8 w-8 text-white/20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <p className="absolute bottom-3 left-3 right-3 line-clamp-2 text-sm font-bold text-white drop-shadow">
          {headline || "Your headline here"}
        </p>
      </div>
      <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-gray-400">
        {body || "Ad copy will appear here after generation."}
      </p>
    </div>
  );
}

// ── Waveform player ───────────────────────────────────────────────────────────

function Waveform({ audioUrl }: { audioUrl?: string }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [time, setTime] = useState(0);

  useEffect(() => {
    let frame: number;
    const tick = () => {
      if (playing) setTime((t) => t + 0.1);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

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
      if (playing) audioRef.current.pause();
      else audioRef.current.play().catch(console.error);
      setPlaying(!playing);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={togglePlay}
        disabled={!audioUrl}
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-300 disabled:opacity-40",
          audioUrl ? "bg-emerald-gradient text-black glow-emerald" : "bg-white/10 text-white/40",
          playing && "ring-4 ring-emerald-500/20",
        )}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
      </button>
      <div className="flex h-10 flex-1 items-center gap-[2px]">
        {Array.from({ length: 36 }).map((_, i) => {
          const h = 0.15 + Math.abs(Math.sin(i / 4 + (playing ? time : 0))) * 0.75;
          return (
            <motion.div
              key={i}
              animate={{ height: `${h * 100}%` }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              className={cn("flex-1 rounded-full", playing ? "bg-emerald-400" : "bg-white/15")}
            />
          );
        })}
      </div>
      <span className={cn("font-mono text-[10px] uppercase", playing ? "text-emerald-300" : "text-gray-500")}>
        {playing ? "playing" : audioUrl ? "ready" : "—"}
      </span>
    </div>
  );
}

// ── Main AdStudio ─────────────────────────────────────────────────────────────

function AdStudio() {
  const routerState = useRouterState();
  const incomingBlueprint = (routerState.location.state as any)?.blueprint;
  const { getToken } = useAuth();

  const [tone, setTone] = useState("Playful");
  const [platforms, setPlatforms] = useState<Platform[]>(["x", "instagram"]);
  const [brandVoice, setBrandVoice] = useState("Warm, witty, slightly poetic. Avoid jargon.");
  const [cta, setCta] = useState("Shop the drop");
  const [blueprint, setBlueprint] = useState<string | null>(incomingBlueprint ?? null);
  const [selectedProductIdx, setSelectedProductIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [postingVariant, setPostingVariant] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState<{ variant: any; text: string } | null>(null);
  const [publishResult, setPublishResult] = useState<{ tweetUrl: string } | null>(null);

  const { data: productsData } = useProducts();
  const products = productsData?.items ?? [];

  const { data: campaignsData } = useCampaigns();
  const campaigns = campaignsData?.items ?? [];

  const { mutate: generate, data: generatedData, isPending: isGenerating, reset } = useGenerateAds();
  const { mutate: generateVoiceover, data: voiceoverData, isPending: isGeneratingVoice } = useVoiceover();
  const { mutate: refine, isPending: isRefining } = useRefineVoice();
  const { mutate: saveVariant, isPending: isSaving } = useCreateVariant();

  const togglePlatform = (p: Platform) =>
    setPlatforms((arr) => (arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p]));

  const handleRefine = () => {
    if (!brandVoice.trim()) return;
    refine(
      { raw_voice: brandVoice },
      { onSuccess: (data: any) => setBrandVoice(data.refined_voice ?? brandVoice) },
    );
  };

  const handleGenerate = () => {
    const product = products[selectedProductIdx];
    setSelectedVariantIdx(0);
    const finalContext = blueprint
      ? `${brandVoice}\n\nSTRICTLY FOLLOW THIS AD STRUCTURE:\n${blueprint}`
      : brandVoice;
    generate({
      store_id: STORE_ID,
      product_id: product?.id ?? DUMMY_PRODUCT_UUID,
      platforms: platforms.map((p) => (p === "x" ? "twitter" : p)),
      tone: tone.toLowerCase(),
      brand_voice: finalContext,
      num_variants: 3,
    });
  };

  const postToX = (variant: typeof variants[0]) => {
    const text = `${variant.headline}\n\n${variant.ad_copy} ${cta}`.slice(0, 280);
    setConfirmPublish({ variant, text });
  };

  const executePostToX = async () => {
    if (!confirmPublish) return;
    const { variant, text } = confirmPublish;
    setConfirmPublish(null);

    setPostingVariant(variant.variant_label);
    const toastId = toast.loading("Publishing to X...");
    
    try {
      const token = await getToken();
      const data = await fetchApi<any>("/twitter/publish", {
        method: "POST",
        body: JSON.stringify({ content: text }),
      }, token);

      setPublishResult({ tweetUrl: data.tweet_url || "" });

      toast.success("Ad successfully posted!", { id: toastId });
    } catch (e: any) {
      console.error("Twitter post error:", e);
      toast.error("Post failed", {
        id: toastId,
        description: e.message || "An unexpected error occurred while posting.",
      });
    } finally {
      setPostingVariant(null);
    }
  };

  const handleSaveToCampaign = () => {
    if (!selectedCampaignId) { toast.error("Select a campaign first."); return; }
    const v = variants[selectedVariantIdx];
    if (!v) return;
    saveVariant(
      {
        campaignId: selectedCampaignId,
        data: {
          variant_label: `AI – ${tone}`,
          headline: v.headline,
          ad_copy: v.ad_copy,
          cta_text: v.cta_text,
          image_url: v.image_url,
        },
      },
      { onSuccess: () => toast.success("Saved to campaign!") },
    );
  };

  const variants: Array<{
    variant_label: string;
    headline: string;
    ad_copy: string;
    cta_text: string;
    image_url?: string;
    predicted_ctr?: number;
  }> = generatedData?.variants ?? [
    { variant_label: "A", headline: "Glow brighter", ad_copy: "Click Generate to create AI-powered variants.", cta_text: "Shop Now" },
    { variant_label: "B", headline: "Shine different", ad_copy: "Powered by Gemini 2.5 Flash.", cta_text: "Learn More" },
    { variant_label: "C", headline: "Aurora awaits", ad_copy: "Platform-optimized copy, generated in seconds.", cta_text: "Try Now" },
  ];

  const selectedVariant = variants[selectedVariantIdx] ?? variants[0];

  return (
    <>
      <div className="space-y-5">
      {/* Header with 3D */}
      <GlassCard className="relative overflow-hidden p-6">
        <HologramScreen className="pointer-events-none absolute right-0 top-0 h-full w-72 opacity-80" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-widest text-emerald-300">AI-Powered</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Ad Studio</h1>
            <p className="mt-1 text-sm text-gray-400">Generate, edit, and publish platform-perfect ads with AI.</p>
          </div>
          <Button
            className="shrink-0 bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
            onClick={handleGenerate}
            disabled={isGenerating || platforms.length === 0}
          >
            {isGenerating
              ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating…</>
              : <><Wand2 className="mr-1.5 h-4 w-4" /> Generate with AI</>}
          </Button>
        </div>
      </GlassCard>

      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        {/* ── Config panel ──────────────────────────────────── */}
        <div className="space-y-4">
          {blueprint && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
              <GlassCard className="border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <FileText className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">Blueprint Active</span>
                  </div>
                  <button onClick={() => setBlueprint(null)} className="text-gray-500 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="line-clamp-2 text-[10px] italic text-gray-400">"{blueprint}"</p>
              </GlassCard>
            </motion.div>
          )}

          <GlassCard className="space-y-4 p-5">
            <h3 className="text-sm font-semibold">Configuration</h3>

            {/* Product selector */}
            <div>
              <Label className="text-xs">Product</Label>
              <select
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
                value={selectedProductIdx}
                onChange={(e) => { setSelectedProductIdx(Number(e.target.value)); reset(); }}
              >
                {products.length > 0
                  ? products.map((p: any, i: number) => (
                      <option key={p.id} value={i} className="bg-gray-900">{p.name ?? p.title}</option>
                    ))
                  : <>
                      <option value={0} className="bg-gray-900">Aurora Glow Serum</option>
                      <option value={1} className="bg-gray-900">Aurora Sleep Tea</option>
                    </>}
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

            {/* Platform toggles */}
            <div>
              <Label className="text-xs">Platforms</Label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(["x", "instagram", "facebook"] as Platform[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => togglePlatform(p)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] ring-1 transition-all",
                      platforms.includes(p)
                        ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30"
                        : "bg-white/[0.03] text-gray-400 ring-white/10 hover:ring-white/20",
                    )}
                  >
                    <PlatformIcon platform={p as any} />
                    {p === "x" ? "X" : p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Brand voice */}
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Brand Voice</Label>
                <Button
                  variant="ghost" size="sm"
                  className="h-7 gap-1 px-2 text-[10px] text-emerald-500 hover:bg-emerald-500/10"
                  onClick={handleRefine} disabled={isRefining}
                >
                  {isRefining ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                  Refine
                </Button>
              </div>
              <Textarea
                className="mt-1.5 h-24 glass border-white/5 text-sm"
                value={brandVoice}
                onChange={(e) => setBrandVoice(e.target.value)}
                placeholder="How should your brand sound?"
              />
            </div>

            {/* CTA text */}
            <div>
              <Label className="text-xs">CTA</Label>
              <Input
                className="mt-1.5 glass border-white/10"
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                placeholder="Shop the drop"
              />
            </div>

            {/* Campaign selector */}
            <div>
              <Label className="text-xs">Save to Campaign</Label>
              <select
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
              >
                <option value="">Select campaign…</option>
                {campaigns.map((c: any) => (
                  <option key={c.id} value={c.id} className="bg-gray-900">{c.name}</option>
                ))}
              </select>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={isGenerating || platforms.length === 0}
              className="h-11 w-full bg-emerald-gradient font-bold text-black hover:opacity-90"
            >
              {isGenerating
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating…</>
                : <><Sparkles className="mr-2 h-4 w-4" /> Generate Creatives</>}
            </Button>

            {generatedData && (
              <Button
                variant="outline"
                onClick={handleSaveToCampaign}
                disabled={isSaving || !selectedCampaignId}
                className="h-11 w-full border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
              >
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                Save to Campaign
              </Button>
            )}
          </GlassCard>

          {/* Voiceover */}
          <GlassCard className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" /> Voiceover
              </h3>
              <Button
                size="sm" variant="ghost"
                className="h-7 text-[10px] uppercase text-emerald-300 hover:bg-emerald-500/10"
                disabled={isGeneratingVoice || !selectedVariant?.ad_copy}
                onClick={() => generateVoiceover({ script: selectedVariant.ad_copy, voice: "en-US-Neural2-F" })}
              >
                {isGeneratingVoice ? <Loader2 className="h-3 w-3 animate-spin" /> : "Generate"}
              </Button>
            </div>
            <Waveform audioUrl={voiceoverData?.audio_url} />
          </GlassCard>
        </div>

        {/* ── Preview + Variants ─────────────────────────────── */}
        <div className="space-y-5">
          {/* Platform previews */}
          <div className={cn("grid gap-4", platforms.length === 1 ? "grid-cols-1 max-w-sm" : platforms.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {platforms.map((p) => (
              <motion.div key={p} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <PreviewMock
                  platform={p}
                  headline={selectedVariant?.headline}
                  body={selectedVariant?.ad_copy}
                  imageUrl={selectedVariant?.image_url}
                />
              </motion.div>
            ))}
          </div>

          {/* Benchmarks */}
          <GlassCard className="p-4">
            <p className="mb-3 text-xs font-semibold text-gray-400">Platform Benchmarks</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Avg CTR",     value: "2.1%",          note: "all platforms" },
                { label: "Best Reach",  value: platforms.includes("instagram") ? "Instagram" : platforms.includes("facebook") ? "Facebook" : "X", note: "highest engagement" },
                { label: "Char limit",  value: platforms.length ? CHAR_LIMITS[platforms[0]].toLocaleString() : "—", note: platforms[0] ?? "—" },
              ].map(({ label, value, note }) => (
                <div key={label} className="rounded-xl bg-white/[0.03] p-3 text-center">
                  <p className="text-[9px] uppercase tracking-wider text-gray-600">{label}</p>
                  <p className="mt-1 text-sm font-semibold">{value}</p>
                  <p className="text-[10px] text-gray-500">{note}</p>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Variant cards */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Generated Variants
                {isGenerating && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin text-emerald-300" />}
              </h3>
              {generatedData && (
                <button onClick={handleGenerate} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors">
                  <RefreshCw className="h-3 w-3" /> Regenerate
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <AnimatePresence>
                {variants.map((v, i) => (
                  <motion.div
                    key={v.variant_label}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.07 }}
                  >
                    <GlassCard className="p-4">
                      <div className="relative mb-3 flex h-28 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-emerald-500/25 via-amber-500/15 to-rose-500/20">
                        {isGenerating ? (
                          <Loader2 className="h-6 w-6 animate-spin text-white/60" />
                        ) : v.image_url ? (
                          <img src={v.image_url} alt={`Variant ${v.variant_label}`} className="absolute inset-0 h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-8 w-8 text-white/30" />
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">Variant {v.variant_label}</p>
                        {v.predicted_ctr != null && (
                          <span className="font-mono text-xs text-emerald-300">{v.predicted_ctr.toFixed(1)}%</span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-gray-500">{v.ad_copy}</p>
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          className={cn(
                            "flex-1 transition-all",
                            selectedVariantIdx === i
                              ? "bg-emerald-500 text-black glow-emerald"
                              : "bg-white/5 text-white hover:bg-white/10",
                          )}
                          onClick={() => setSelectedVariantIdx(i)}
                        >
                          <Check className={cn("mr-1 h-3 w-3", selectedVariantIdx !== i && "opacity-0")} />
                          {selectedVariantIdx === i ? "Selected" : "Use"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="glass border-[#1d9bf0]/30 text-[#1d9bf0] hover:bg-[#1d9bf0]/10"
                          onClick={() => postToX(v)}
                          disabled={postingVariant === v.variant_label}
                          title="Post this variant to X/Twitter"
                        >
                          {postingVariant === v.variant_label
                            ? <Loader2 className="h-3 w-3 animate-spin" />
                            : <Twitter className="h-3 w-3" />}
                        </Button>
                        <Button size="sm" variant="outline" className="glass border-white/10" onClick={handleGenerate}>
                          <RefreshCw className="h-3 w-3" />
                        </Button>
                      </div>
                    </GlassCard>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      
      {/* ── Custom Confirmation Modal ────────────────────────────────────── */}
      <AnimatePresence>
        {confirmPublish && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmPublish(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md"
            >
              <GlassCard className="p-6 border-emerald-500/20 shadow-2xl shadow-emerald-500/10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="rounded-full bg-emerald-500/10 p-2 text-emerald-400">
                    <Twitter className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Publish to X?</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                    <p className="text-[10px] uppercase font-black tracking-widest text-emerald-500/60 mb-2">Post Content Preview</p>
                    <p className="text-sm text-gray-200 leading-relaxed font-medium whitespace-pre-wrap">
                      {confirmPublish.text}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-2 text-[11px] text-gray-500">
                    <div className="h-1 w-1 rounded-full bg-emerald-500" />
                    <span>This will be posted to your connected account.</span>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button
                      variant="ghost"
                      className="flex-1 text-white hover:bg-white/5"
                      onClick={() => setConfirmPublish(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 bg-emerald-gradient text-black font-bold hover:opacity-90 glow-emerald"
                      onClick={executePostToX}
                    >
                      Confirm & Publish
                    </Button>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>

      {/* ── Success Modal ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {publishResult && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPublishResult(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm text-center"
            >
              <GlassCard className="p-8 border-emerald-500/20 shadow-2xl shadow-emerald-500/20">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 ring-4 ring-emerald-500/20">
                  <Check className="h-8 w-8" />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-2">Successfully Posted!</h3>
                <p className="text-sm text-gray-400 mb-6">Your ad is now live on X (Twitter).</p>

                <div className="flex flex-col gap-3">
                  {publishResult.tweetUrl && (
                    <Button
                      className="bg-emerald-gradient text-black font-bold hover:opacity-90 glow-emerald"
                      onClick={() => window.open(publishResult.tweetUrl, "_blank")}
                    >
                      View on X
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="text-gray-500 hover:text-white"
                    onClick={() => setPublishResult(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
