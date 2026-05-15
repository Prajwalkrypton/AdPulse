import { useState, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { QuantumDots } from "@/components/ap/three-scenes";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Wand2, Loader2, LayoutTemplate, ChevronDown, ChevronRight,
  CheckCircle2, Copy, Palette, Type, MousePointerClick, Image as ImageIcon,
  RefreshCw, BookOpen, Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useGenerateTemplates, useTemplates, useMarketContextManifest } from "@/hooks/useApiHooks";
import { PublishModal, type PublishPayload } from "@/components/ap/publish-modal";

export const Route = createFileRoute("/dashboard/templates")({
  head: () => ({ meta: [{ title: "Market Templates — AdPulse" }] }),
  component: TemplatesPage,
});

const DEMO_MARKET_ID = "00000000-0000-0000-0000-000000000000";

const LAYOUT_LABELS: Record<string, string> = {
  hero_left_text:     "Hero / Left Text",
  split_screen:       "Split Screen",
  urgency_banner:     "Urgency Banner",
  centered_card:      "Centered Card",
  social_proof:       "Social Proof",
  minimal_product:    "Minimal Product",
  lifestyle_overlay:  "Lifestyle Overlay",
};

const TONE_COLORS: Record<string, string> = {
  urgent:       "text-red-400 bg-red-500/10 ring-red-400/20",
  aspirational: "text-violet-400 bg-violet-500/10 ring-violet-400/20",
  educational:  "text-blue-400 bg-blue-500/10 ring-blue-400/20",
  playful:      "text-yellow-400 bg-yellow-500/10 ring-yellow-400/20",
  luxury:       "text-amber-300 bg-amber-500/10 ring-amber-400/20",
  professional: "text-emerald-400 bg-emerald-500/10 ring-emerald-400/20",
};

/* ── NLP Analysis Panel ─────────────────────────────────────────────────── */

function NLPAnalysisPanel({ analysis }: { analysis: any }) {
  if (!analysis) return null;
  const score = Math.round((analysis.brief_quality_score ?? 0) * 100);
  const scoreColor = score >= 70 ? "text-emerald-400" : score >= 40 ? "text-amber-400" : "text-red-400";
  const scoreBg = score >= 70 ? "bg-emerald-400" : score >= 40 ? "bg-amber-400" : "bg-red-400";
  const toneStyle = TONE_COLORS[analysis.tone] ?? TONE_COLORS.professional;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <GlassCard className="p-4 space-y-3">
        <h3 className="text-xs font-semibold flex items-center gap-2">
          <Brain className="h-3.5 w-3.5 text-violet-400" /> NLP Brief Analysis
        </h3>

        {/* Quality Score Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-gray-500">Brief Quality</span>
            <span className={cn("font-bold", scoreColor)}>{score}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <motion.div
              className={cn("h-full rounded-full", scoreBg)}
              initial={{ width: 0 }}
              animate={{ width: `${score}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
        </div>

        {/* Tone + Intent + Industry */}
        <div className="flex flex-wrap gap-1.5">
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium ring-1", toneStyle)}>
            {analysis.tone}
          </span>
          <span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/20">
            {analysis.intent?.replace("_", " ")}
          </span>
          {analysis.industry_vertical && analysis.industry_vertical !== "general" && (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-pink-400 bg-pink-500/10 ring-1 ring-pink-400/20">
              {analysis.industry_vertical}
            </span>
          )}
        </div>

        {/* Extracted Keywords */}
        {analysis.keywords?.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] text-gray-500 flex items-center gap-1">
              <Hash className="h-2.5 w-2.5" /> TF-IDF Keywords
            </span>
            <div className="flex flex-wrap gap-1">
              {analysis.keywords.slice(0, 8).map((kw: string, i: number) => (
                <span key={i} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-gray-300 ring-1 ring-white/10">
                  {kw}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Entities */}
        {analysis.entities && (
          <div className="space-y-1.5 text-[10px]">
            {analysis.entities.product_names?.length > 0 && (
              <div className="flex gap-1.5 items-start">
                <Target className="h-3 w-3 mt-0.5 shrink-0 text-emerald-400" />
                <span className="text-gray-300">Products: {analysis.entities.product_names.join(", ")}</span>
              </div>
            )}
            {analysis.entities.audience_segments?.length > 0 && (
              <div className="flex gap-1.5 items-start">
                <Zap className="h-3 w-3 mt-0.5 shrink-0 text-amber-400" />
                <span className="text-gray-300">Audience: {analysis.entities.audience_segments.join(", ")}</span>
              </div>
            )}
            {analysis.entities.goals?.length > 0 && (
              <div className="flex gap-1.5 items-start">
                <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-cyan-400" />
                <span className="text-gray-300">Goals: {analysis.entities.goals.join(", ")}</span>
              </div>
            )}
          </div>
        )}

        {/* Missing Elements */}
        {analysis.missing_elements?.length > 0 && (
          <div className="rounded-lg border border-amber-400/15 bg-amber-500/5 p-2 space-y-1">
            <span className="text-[10px] font-medium text-amber-300 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Suggestions to improve
            </span>
            {analysis.missing_elements.map((m: string, i: number) => (
              <p key={i} className="text-[10px] text-amber-200/70 pl-4">• {m}</p>
            ))}
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}

/* ── Template Card ──────────────────────────────────────────────────────── */

function TemplateCard({ template, selected, onSelect }: { template: any; selected: boolean; onSelect: () => void }) {
  const [open, setOpen] = useState(false);
  const palette: string[] = template.color_palette ?? ["#10b981", "#f0fdf4", "#064e3b"];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-2xl border transition-all cursor-pointer",
        selected
          ? "border-emerald-400/50 ring-2 ring-emerald-400/20 bg-emerald-500/5"
          : "border-white/5 bg-white/[0.025] hover:border-white/10 hover:bg-white/[0.04]"
      )}
      onClick={onSelect}
    >
      <div className="flex h-1.5 overflow-hidden rounded-t-2xl">
        {palette.map((c: string, i: number) => (
          <div key={i} className="flex-1" style={{ backgroundColor: c }} />
        ))}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-400 ring-1 ring-white/10">
                {LAYOUT_LABELS[template.layout_hint] ?? template.layout_hint}
              </span>
              {template.tone_tag && (
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium ring-1", TONE_COLORS[template.tone_tag] ?? TONE_COLORS.professional)}>
                  {template.tone_tag}
                </span>
              )}
              {selected && (
                <span className="flex items-center gap-1 text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Selected
                </span>
              )}
            </div>
            <h3 className="mt-2 text-sm font-semibold leading-snug text-white line-clamp-2">
              {template.headline}
            </h3>
          </div>
          <div className="shrink-0 flex h-6 w-6 items-center justify-center rounded-lg bg-white/5">
            <span className="text-xs font-bold text-gray-300">#{template.index ?? "?"}</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-400 line-clamp-2">{template.subtext}</p>
        {template.target_audience && (
          <p className="mt-1 text-[10px] text-violet-300/70 italic">Audience: {template.target_audience}</p>
        )}
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-400/20">
          <MousePointerClick className="h-3 w-3" />
          {template.cta}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
          className="mt-3 flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
        >
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          Image prompt & palette
        </button>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-2 space-y-2 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-[11px]">
                <div className="flex gap-2">
                  <ImageIcon className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" />
                  <p className="text-gray-300 leading-relaxed">{template.image_prompt}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Palette className="h-3 w-3 shrink-0 text-amber-400" />
                  <div className="flex gap-1">
                    {palette.map((c: string, i: number) => (
                      <span key={i} className="h-4 w-4 rounded-full border border-white/10" style={{ backgroundColor: c }} title={c} />
                    ))}
                    <span className="text-gray-500 ml-1">{palette.join(", ")}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

/* ── Context Manifest Panel ─────────────────────────────────────────────── */

function ContextManifestPanel({ manifest }: { manifest: any }) {
  const [open, setOpen] = useState(false);
  if (!manifest || manifest.source_count === 0) return null;
  return (
    <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/5 p-3">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 text-xs text-emerald-300">
        <BookOpen className="h-3.5 w-3.5" />
        <span className="font-medium">Knowledge Base loaded</span>
        <span className="ml-auto text-[10px] text-emerald-400/70">
          {manifest.source_count} sources · {manifest.total_chunks} chunks
        </span>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-1 border-t border-emerald-400/10 pt-2">
              {manifest.sources?.map((s: any) => (
                <div key={s.source_id} className="flex items-center gap-2 text-[10px] text-gray-400">
                  <span className={cn("h-1.5 w-1.5 rounded-full", s.status === "complete" ? "bg-emerald-400" : "bg-amber-400")} />
                  <span className="flex-1 truncate">{s.summary}</span>
                  <span className="text-gray-600">{s.chunk_count} chunks</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────────── */

function TemplatesPage() {
  const [brief, setBrief] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [publishPayload, setPublishPayload] = useState<PublishPayload | null>(null);

  const { data: manifestData } = useMarketContextManifest(DEMO_MARKET_ID);
  const { data: existingData, isLoading: isLoadingExisting } = useTemplates(DEMO_MARKET_ID);
  const { mutate: generate, data: generated, isPending: isGenerating, reset } = useGenerateTemplates();
  const { mutate: analyzeBrief, isPending: isAnalyzing } = useAnalyzeBrief();

  const templates: any[] = generated?.templates ?? existingData?.templates ?? [];
  const selectedTemplate = templates.find((t: any) => t.id === selectedId);

  // Update NLP analysis from generation response
  const displayAnalysis = generated?.nlp_analysis ?? nlpAnalysis;

  const handleGenerate = () => {
    if (!brief.trim()) return;
    reset();
    setSelectedId(null);
    generate({ market_id: DEMO_MARKET_ID, brief }, {
      onSuccess: (data) => {
        if (data?.nlp_analysis) setNlpAnalysis(data.nlp_analysis);
      },
    });
  };

  const handleAnalyze = useCallback(() => {
    if (!brief.trim() || brief.length < 10) return;
    analyzeBrief({ brief }, {
      onSuccess: (data) => setNlpAnalysis(data),
    });
  }, [brief, analyzeBrief]);

  const handleCopyPrompt = () => {
    if (!selectedTemplate?.image_prompt) return;
    navigator.clipboard.writeText(selectedTemplate.image_prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <QuantumDots className="pointer-events-none absolute right-0 top-0 h-full w-56 opacity-75" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative">
          <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">NLP-Enhanced · KB-Grounded</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Market Templates</h1>
          <p className="mt-1 text-sm text-gray-400">
            Generate AI-grounded ad templates with NLP brief analysis — entity extraction, tone classification, and TF-IDF keyword optimization.
          </p>
        </div>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* Left: Brief form + NLP panel */}
        <div className="space-y-4">
          <GlassCard className="p-5">
            <h3 className="mb-4 text-sm font-semibold flex items-center gap-2">
              <Type className="h-4 w-4 text-emerald-400" /> Campaign Brief
            </h3>
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Brief</Label>
                <Textarea
                  className="mt-1.5 glass border-white/10 min-h-[140px] text-sm"
                  placeholder={"Describe the campaign goal, target audience, key message, and any constraints…\n\ne.g. Launch a summer campaign for Aurora Glow Serum targeting women 25-35 who value clean beauty. Focus on the 7-day visible glow guarantee."}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                />
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-[10px] text-gray-600">{brief.split(/\s+/).filter(Boolean).length} words</span>
                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || brief.length < 10}
                    className="text-[10px] text-violet-400 hover:text-violet-300 disabled:text-gray-600 flex items-center gap-1 transition-colors"
                  >
                    {isAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />}
                    Analyze Brief
                  </button>
                </div>
              </div>
              <Button
                className="w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
                onClick={handleGenerate}
                disabled={isGenerating || !brief.trim()}
              >
                {isGenerating ? (
                  <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating…</>
                ) : (
                  <><Wand2 className="mr-1.5 h-4 w-4" /> Generate Templates</>
                )}
              </Button>
              {templates.length > 0 && !isGenerating && (
                <Button
                  variant="outline"
                  className="w-full glass border-white/10 text-xs"
                  onClick={() => { reset(); setBrief(""); setSelectedId(null); setNlpAnalysis(null); }}
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Start over
                </Button>
              )}
            </div>
          </GlassCard>

          {/* NLP Analysis Panel */}
          <AnimatePresence>
            {displayAnalysis && <NLPAnalysisPanel analysis={displayAnalysis} />}
          </AnimatePresence>

          {/* Context manifest */}
          {manifestData && <ContextManifestPanel manifest={manifestData} />}

          {/* Selected template action card */}
          <AnimatePresence>
            {selectedTemplate && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
                <GlassCard className="p-4">
                  <h3 className="mb-3 text-sm font-semibold flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Selected Template
                  </h3>
                  <div className="space-y-2 text-xs text-gray-300">
                    <div>
                      <span className="text-gray-500">Headline</span>
                      <p className="font-medium text-white mt-0.5">{selectedTemplate.headline}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">CTA</span>
                      <p className="font-medium text-emerald-300 mt-0.5">{selectedTemplate.cta}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" className="flex-1 bg-emerald-gradient text-black hover:opacity-90" asChild>
                      <a href="/dashboard/ads">Use in Ad Studio</a>
                    </Button>
                    <Button size="sm" variant="outline" className="glass border-white/10" onClick={handleCopyPrompt}>
                      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 w-full glass border-[#1d9bf0]/30 text-[#1d9bf0] hover:bg-[#1d9bf0]/10"
                    onClick={() => {
                      const caption = [selectedTemplate.headline, selectedTemplate.subtext]
                        .filter(Boolean)
                        .join("\n\n");
                      setPublishPayload({
                        caption,
                        headline: selectedTemplate.headline,
                        productName: selectedTemplate.cta,
                      });
                    }}
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Post to X
                  </Button>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Info card */}
          <GlassCard className="p-4">
            <div className="flex gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">NLP-Enhanced RAG Templates</p>
                <p className="mt-1 text-[11px] text-gray-400 leading-relaxed">
                  Briefs are preprocessed through a 3-layer NLP pipeline: TF-IDF keyword extraction,
                  Gemini entity recognition, and tone/intent classification. The refined query
                  optimizes vector search for higher-quality knowledge retrieval.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Right: Template grid */}
        <div>
          {isGenerating ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-white/5 bg-white/[0.025] p-4 animate-pulse">
                  <div className="h-1.5 rounded-t bg-white/10 mb-4" />
                  <div className="h-4 rounded bg-white/10 mb-2 w-2/3" />
                  <div className="h-3 rounded bg-white/5 mb-1" />
                  <div className="h-3 rounded bg-white/5 w-3/4" />
                </div>
              ))}
            </div>
          ) : templates.length === 0 ? (
            <GlassCard className="flex flex-col items-center gap-4 p-14 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5">
                <LayoutTemplate className="h-7 w-7 text-gray-500" />
              </div>
              {isLoadingExisting ? (
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading existing templates…
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-400">
                    Write a campaign brief and click "Generate Templates" to create NLP-enhanced variants.
                  </p>
                  <p className="text-xs text-gray-600">
                    Click "Analyze Brief" first to preview NLP entity extraction and quality scoring.
                  </p>
                </>
              )}
            </GlassCard>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  {templates.length} template{templates.length !== 1 ? "s" : ""} generated
                </h2>
                {selectedId && (
                  <span className="text-[11px] text-emerald-300 font-medium">1 selected</span>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <AnimatePresence>
                  {templates.map((t: any, i: number) => (
                    <motion.div
                      key={t.id ?? i}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                    >
                      <TemplateCard
                        template={t}
                        selected={selectedId === t.id}
                        onSelect={() => setSelectedId(t.id === selectedId ? null : t.id)}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
      <PublishModal
        open={!!publishPayload}
        onClose={() => setPublishPayload(null)}
        payload={publishPayload ?? { caption: "" }}
      />
    </div>
  );
}
