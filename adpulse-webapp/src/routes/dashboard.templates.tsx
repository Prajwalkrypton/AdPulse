import { useState } from "react";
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
  head: () => ({ meta: [{ title: "Market Templates â€” AdPulse" }] }),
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

function TemplateCard({
  template,
  selected,
  onSelect,
}: {
  template: any;
  selected: boolean;
  onSelect: () => void;
}) {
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
      {/* Colour palette strip */}
      <div className="flex h-1.5 overflow-hidden rounded-t-2xl">
        {palette.map((c: string, i: number) => (
          <div key={i} className="flex-1" style={{ backgroundColor: c }} />
        ))}
      </div>

      <div className="p-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-400 ring-1 ring-white/10">
                {LAYOUT_LABELS[template.layout_hint] ?? template.layout_hint}
              </span>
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

        {/* Subtext */}
        <p className="mt-2 text-xs text-gray-400 line-clamp-2">{template.subtext}</p>

        {/* CTA pill */}
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-400/20">
          <MousePointerClick className="h-3 w-3" />
          {template.cta}
        </div>

        {/* Expandable details */}
        <button
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
          className="mt-3 flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
        >
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          Image prompt & palette
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-2 space-y-2 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-[11px]">
                <div className="flex gap-2">
                  <ImageIcon className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" />
                  <p className="text-gray-300 leading-relaxed">{template.image_prompt}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Palette className="h-3 w-3 shrink-0 text-amber-400" />
                  <div className="flex gap-1">
                    {palette.map((c: string, i: number) => (
                      <span
                        key={i}
                        className="h-4 w-4 rounded-full border border-white/10"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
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

function ContextManifestPanel({ manifest }: { manifest: any }) {
  const [open, setOpen] = useState(false);
  if (!manifest || manifest.source_count === 0) return null;
  return (
    <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/5 p-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 text-xs text-emerald-300"
      >
        <BookOpen className="h-3.5 w-3.5" />
        <span className="font-medium">Knowledge Base loaded</span>
        <span className="ml-auto text-[10px] text-emerald-400/70">
          {manifest.source_count} sources Â· {manifest.total_chunks} chunks
        </span>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-1 border-t border-emerald-400/10 pt-2">
              {manifest.sources?.map((s: any) => (
                <div key={s.source_id} className="flex items-center gap-2 text-[10px] text-gray-400">
                  <span className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    s.status === "complete" ? "bg-emerald-400" : "bg-amber-400"
                  )} />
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

function TemplatesPage() {
  const [brief, setBrief] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [publishPayload, setPublishPayload] = useState<PublishPayload | null>(null);

  const { data: manifestData } = useMarketContextManifest(DEMO_MARKET_ID);
  const { data: existingData, isLoading: isLoadingExisting } = useTemplates(DEMO_MARKET_ID);
  const { mutate: generate, data: generated, isPending: isGenerating, reset } = useGenerateTemplates();

  const templates: any[] = generated?.templates ?? existingData?.templates ?? [];
  const selectedTemplate = templates.find((t: any) => t.id === selectedId);

  const handleGenerate = () => {
    if (!brief.trim()) return;
    reset();
    setSelectedId(null);
    generate({ market_id: DEMO_MARKET_ID, brief });
  };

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
          <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">KB-Grounded</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Market Templates</h1>
          <p className="mt-1 text-sm text-gray-400">
            Generate AI-grounded ad templates from your brand's knowledge base.
            All templates are scoped to your market â€” no cross-market data.
          </p>
        </div>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* Left: Brief form */}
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
                  placeholder="Describe the campaign goal, target audience, key message, and any constraintsâ€¦&#10;&#10;e.g. Launch a summer campaign for Aurora Glow Serum targeting women 25-35 who value clean beauty. Focus on the 7-day visible glow guarantee."
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                />
              </div>
              <Button
                className="w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
                onClick={handleGenerate}
                disabled={isGenerating || !brief.trim()}
              >
                {isGenerating ? (
                  <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generatingâ€¦</>
                ) : (
                  <><Wand2 className="mr-1.5 h-4 w-4" /> Generate Templates</>
                )}
              </Button>
              {templates.length > 0 && !isGenerating && (
                <Button
                  variant="outline"
                  className="w-full glass border-white/10 text-xs"
                  onClick={() => { reset(); setBrief(""); setSelectedId(null); }}
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Start over
                </Button>
              )}
            </div>
          </GlassCard>

          {/* Context manifest */}
          {manifestData && <ContextManifestPanel manifest={manifestData} />}

          {/* Selected template action card */}
          <AnimatePresence>
            {selectedTemplate && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
              >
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
                    <Button
                      size="sm"
                      className="flex-1 bg-emerald-gradient text-black hover:opacity-90"
                      asChild
                    >
                      <a href="/dashboard/ads">Use in Ad Studio</a>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="glass border-white/10"
                      onClick={handleCopyPrompt}
                    >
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
                <p className="text-xs font-semibold text-white">RAG-grounded templates</p>
                <p className="mt-1 text-[11px] text-gray-400 leading-relaxed">
                  Templates are generated using your knowledge base chunks (top-10 by cosine similarity)
                  combined with Gemini 2.5 Flash. Results are cached for 1hr per brief.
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
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading existing templatesâ€¦
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-400">
                    Write a campaign brief and click "Generate Templates" to create AI-grounded variants.
                  </p>
                  <p className="text-xs text-gray-600">
                    Upload brand materials first in the Knowledge Base for richer, on-brand results.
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
