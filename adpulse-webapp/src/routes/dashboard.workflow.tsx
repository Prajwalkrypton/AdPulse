import { useState, useEffect, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { AIChip } from "@/components/ap/three-scenes";
import {
  CheckCircle2, Circle, Loader2, ChevronRight, ArrowLeft, AlertTriangle,
  Globe, Database, FileText, LayoutTemplate, Wand2, Image as ImageIcon,
  Sparkles, Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCreateWorkflowSession, useAdvanceWorkflowStep, useGenerateTemplates } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/workflow")({
  head: () => ({ meta: [{ title: "Ad Workflow — AdPulse" }] }),
  component: WorkflowPage,
});

// ─── Constants ────────────────────────────────────────────────────────────────

const STEPS = [
  { id: "market_select", label: "Choose Market",   Icon: Store,          description: "Select the market context for your ads" },
  { id: "ingest",        label: "Add Content",     Icon: Database,       description: "Upload brand materials to the knowledge base" },
  { id: "brief",         label: "Write Brief",     Icon: FileText,       description: "Describe what you want to achieve" },
  { id: "templates",     label: "Pick Template",   Icon: LayoutTemplate, description: "Choose from AI-generated template variants" },
  { id: "generate",      label: "Generate Ad",     Icon: Wand2,          description: "Create ad visuals and copy" },
  { id: "gallery",       label: "Review Gallery",  Icon: ImageIcon,      description: "Download or publish your ads" },
] as const;
type StepId = typeof STEPS[number]["id"];

const DEMO_MARKETS = [
  { id: "00000000-0000-0000-0000-000000000000", name: "Aurora Skincare", industry: "Beauty & Wellness" },
  { id: "00000000-0000-0000-0000-000000000001", name: "Tech Pulse",      industry: "Consumer Electronics" },
  { id: "00000000-0000-0000-0000-000000000002", name: "FitLife",         industry: "Fitness & Health" },
];

const SESSION_STORAGE_KEY = "adpulse_workflow_session";

// ─── Local session state helpers ──────────────────────────────────────────────

interface LocalSession {
  id: string | null;
  market_id: string;
  current_step: StepId;
  completed_steps: StepId[];
  session_data: Record<string, any>;
}

function loadLocalSession(): LocalSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveLocalSession(s: LocalSession) {
  try { sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(s)); } catch {}
}

function clearLocalSession() {
  try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch {}
}

const emptySession = (): LocalSession => ({
  id: null,
  market_id: "",
  current_step: "market_select",
  completed_steps: [],
  session_data: {},
});

// ─── Step index helpers ────────────────────────────────────────────────────────

function stepIndex(id: StepId): number {
  return STEPS.findIndex((s) => s.id === id);
}

// ─── Step Components ──────────────────────────────────────────────────────────

function MarketSelectStep({
  onComplete,
}: {
  onComplete: (marketId: string) => void;
}) {
  const [selected, setSelected] = useState("");
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">
        Select the market you want to create ads for. This scopes all knowledge,
        templates, and generated content — no cross-market data mixing.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {DEMO_MARKETS.map((m) => (
          <button
            key={m.id}
            onClick={() => setSelected(m.id)}
            className={cn(
              "rounded-xl border p-4 text-left transition-all",
              selected === m.id
                ? "border-emerald-400/50 bg-emerald-500/10 ring-2 ring-emerald-400/20"
                : "border-white/5 bg-white/[0.025] hover:border-white/10 hover:bg-white/[0.04]"
            )}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10">
              <Globe className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-3 font-semibold text-sm text-white">{m.name}</p>
            <p className="mt-0.5 text-[11px] text-gray-500">{m.industry}</p>
          </button>
        ))}
      </div>
      <Button
        className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
        onClick={() => selected && onComplete(selected)}
        disabled={!selected}
      >
        <ChevronRight className="mr-1.5 h-4 w-4" /> Set Market & Continue
      </Button>
    </div>
  );
}

function IngestStep({ onComplete }: { onComplete: () => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">
        Upload brand materials (PDF, DOCX, images) or paste text to build your knowledge base.
        The AI uses these to ground templates in your brand voice, features, and USPs.
      </p>
      <GlassCard className="p-4 border-dashed border-white/10">
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5">
            <Database className="h-6 w-6 text-gray-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-white">Manage your Knowledge Base</p>
            <p className="mt-1 text-xs text-gray-500">
              Upload documents on the Knowledge Base page, then come back here.
            </p>
          </div>
          <Button variant="outline" className="glass border-white/10" asChild>
            <a href="/dashboard/ingestion" target="_blank">Open Knowledge Base</a>
          </Button>
        </div>
      </GlassCard>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="glass border-white/10 text-xs"
          onClick={onComplete}
        >
          Skip (use without KB)
        </Button>
        <Button
          className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
          onClick={onComplete}
        >
          <CheckCircle2 className="mr-1.5 h-4 w-4" /> Content Added — Continue
        </Button>
      </div>
    </div>
  );
}

function BriefStep({ onComplete }: { onComplete: (brief: string) => void }) {
  const [brief, setBrief] = useState("");
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">
        Describe the campaign: goal, audience, key message, and any constraints.
        The more specific, the better the AI-generated templates.
      </p>
      <div>
        <Label className="text-xs">Campaign Brief</Label>
        <Textarea
          className="mt-1.5 glass border-white/10 min-h-[160px] text-sm"
          placeholder="e.g. Launch a summer campaign for Aurora Glow Serum targeting women 25-35 who value clean beauty. Focus on the 7-day visible glow guarantee. Platforms: Instagram and TikTok. Budget: ₹50,000. Tone: premium but approachable."
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
        />
        <p className="mt-1.5 text-[10px] text-gray-500">{brief.length} / 2000 chars</p>
      </div>
      <Button
        className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
        onClick={() => brief.trim() && onComplete(brief)}
        disabled={!brief.trim()}
      >
        <ChevronRight className="mr-1.5 h-4 w-4" /> Generate Templates
      </Button>
    </div>
  );
}

function TemplatesStep({
  marketId,
  brief,
  onComplete,
}: {
  marketId: string;
  brief: string;
  onComplete: (templateId: string, template: any) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const { mutate: generate, isPending } = useGenerateTemplates();

  useEffect(() => {
    if (brief && marketId) {
      generate(
        { market_id: marketId, brief },
        { onSuccess: (data) => setTemplates(data?.templates ?? []) }
      );
    }
  }, []);

  const selected = templates.find((t) => t.id === selectedId);

  return (
    <div className="space-y-4">
      {isPending ? (
        <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.025] p-6">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          <div>
            <p className="text-sm font-medium text-white">Generating templates…</p>
            <p className="text-xs text-gray-500">Querying knowledge base + Gemini AI</p>
          </div>
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangle className="h-8 w-8 text-amber-400" />
          <p className="text-sm text-gray-400">No templates generated. Try regenerating.</p>
          <Button onClick={() => generate({ market_id: marketId, brief }, { onSuccess: (d) => setTemplates(d?.templates ?? []) })}>
            <Wand2 className="mr-1.5 h-4 w-4" /> Regenerate
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gray-400">Select one template to use for ad generation.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t: any) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id === selectedId ? null : t.id)}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  selectedId === t.id
                    ? "border-emerald-400/50 bg-emerald-500/10 ring-2 ring-emerald-400/20"
                    : "border-white/5 bg-white/[0.025] hover:border-white/10"
                )}
              >
                {t.color_palette && (
                  <div className="flex h-1 gap-0.5 mb-3 overflow-hidden rounded">
                    {t.color_palette.map((c: string, i: number) => (
                      <div key={i} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                )}
                <p className="text-sm font-semibold text-white line-clamp-2">{t.headline}</p>
                <p className="mt-1 text-[11px] text-gray-400 line-clamp-2">{t.subtext}</p>
                <span className="mt-2 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  {t.cta}
                </span>
              </button>
            ))}
          </div>
          <Button
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
            onClick={() => selected && onComplete(selected.id, selected)}
            disabled={!selected}
          >
            <ChevronRight className="mr-1.5 h-4 w-4" /> Use Selected Template
          </Button>
        </div>
      )}
    </div>
  );
}

function GenerateStep({ template, onComplete }: { template: any; onComplete: () => void }) {
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);

  const handleGenerate = () => {
    setGenerating(true);
    // Simulate ad generation — in production, calls /ads/generate
    setTimeout(() => { setGenerating(false); setDone(true); }, 2500);
  };

  return (
    <div className="space-y-4">
      {template && (
        <div className="rounded-xl border border-white/5 bg-white/[0.025] p-4">
          <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-medium mb-2">Selected Template</p>
          <p className="text-sm font-semibold text-white">{template.headline}</p>
          <p className="text-xs text-gray-400 mt-1">{template.subtext}</p>
        </div>
      )}
      {done ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          <div>
            <p className="text-sm font-medium text-white">Ad generated successfully!</p>
            <p className="text-xs text-gray-400">3 variants created and saved to gallery.</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-400">
          AI will generate 3 ad variants using your selected template and knowledge base context.
          Images are generated via Gemini Imagen and stored in the gallery.
        </p>
      )}
      <div className="flex gap-2">
        {!done && (
          <Button
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Generating…</>
            ) : (
              <><Sparkles className="mr-1.5 h-4 w-4" /> Generate Ads</>
            )}
          </Button>
        )}
        {done && (
          <Button
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
            onClick={onComplete}
          >
            <ChevronRight className="mr-1.5 h-4 w-4" /> Review Gallery
          </Button>
        )}
      </div>
    </div>
  );
}

function GalleryStep() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">
        Your generated ads are in the gallery. Download, share, or publish them directly.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <GlassCard key={i} className="overflow-hidden p-0">
            <div className="aspect-video bg-gradient-to-br from-emerald-500/30 via-amber-500/20 to-rose-500/20 flex items-center justify-center">
              <ImageIcon className="h-8 w-8 text-white/40" />
            </div>
            <div className="p-3">
              <p className="text-xs font-medium text-white">Variant {String.fromCharCode(64 + i)}</p>
              <div className="mt-2 flex gap-1.5">
                <Button size="sm" className="flex-1 bg-emerald-gradient text-black text-[11px] h-7">Use</Button>
                <Button size="sm" variant="outline" className="glass border-white/10 h-7 px-2 text-[11px]">Export</Button>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
      <Button variant="outline" className="glass border-white/10" asChild>
        <a href="/dashboard/gallery">View Full Gallery</a>
      </Button>
    </div>
  );
}

// ─── Main Workflow Page ───────────────────────────────────────────────────────

function WorkflowPage() {
  const [session, setSession] = useState<LocalSession>(() => loadLocalSession() ?? emptySession());
  const [backWarning, setBackWarning] = useState(false);

  const { mutate: createSession, isPending: isCreating } = useCreateWorkflowSession();
  const { mutate: advanceStep } = useAdvanceWorkflowStep(session.id);

  const currentIdx = stepIndex(session.current_step);

  const updateSession = useCallback((patch: Partial<LocalSession>) => {
    setSession((prev) => {
      const next = { ...prev, ...patch };
      saveLocalSession(next);
      return next;
    });
  }, []);

  const handleComplete = (stepId: StepId, stepData: Record<string, any> = {}) => {
    const nextIdx = Math.min(stepIndex(stepId) + 1, STEPS.length - 1);
    const nextStep = STEPS[nextIdx].id;
    const completed = session.completed_steps.includes(stepId)
      ? session.completed_steps
      : [...session.completed_steps, stepId];

    const nextSession: LocalSession = {
      ...session,
      current_step: nextStep,
      completed_steps: completed,
      session_data: { ...session.session_data, [stepId]: stepData },
    };
    setSession(nextSession);
    saveLocalSession(nextSession);

    if (session.id) {
      advanceStep({ step: stepId, step_data: stepData });
    }
  };

  const handleBack = (targetIdx: number) => {
    const targetStep = STEPS[targetIdx].id;
    const downstream = STEPS.slice(targetIdx + 1).map((s) => s.id);
    const hasDownstream = downstream.some((s) => session.completed_steps.includes(s));

    if (hasDownstream && !backWarning) {
      setBackWarning(true);
      return;
    }

    const nextSession: LocalSession = {
      ...session,
      current_step: targetStep,
      completed_steps: session.completed_steps.filter((s) => !downstream.includes(s)),
      session_data: Object.fromEntries(
        Object.entries(session.session_data).filter(([k]) => !downstream.includes(k as StepId))
      ),
    };
    setSession(nextSession);
    saveLocalSession(nextSession);
    setBackWarning(false);
  };

  const handleMarketSelect = (marketId: string) => {
    // Create a new backend session, then advance
    createSession(
      { market_id: marketId },
      {
        onSuccess: (data) => {
          updateSession({ id: data.id, market_id: marketId });
          handleComplete("market_select", { market_id: marketId });
        },
        onError: () => {
          // Still advance locally even if backend session fails
          updateSession({ market_id: marketId });
          handleComplete("market_select", { market_id: marketId });
        },
      }
    );
  };

  const resetWorkflow = () => {
    clearLocalSession();
    setSession(emptySession());
  };

  const marketName = DEMO_MARKETS.find((m) => m.id === session.market_id)?.name ?? "—";
  const brief = session.session_data["brief"]?.text ?? "";
  const selectedTemplate = session.session_data["templates"]?.template;

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <AIChip className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-80" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/75 to-transparent" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">AI-Powered</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Ad Creation Workflow</h1>
            <p className="mt-1 text-sm text-gray-400">
              Guided step-by-step — progress is saved automatically.
            </p>
          </div>
          <Button
            variant="outline"
            className="glass border-white/10 text-xs shrink-0"
            onClick={resetWorkflow}
          >
            Start Over
          </Button>
        </div>
      </GlassCard>

      {backWarning && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-500/10 p-3"
        >
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="text-sm text-amber-200">
            Going back will clear downstream step data. Click Back again to confirm.
          </p>
          <button className="ml-auto text-xs text-gray-400 hover:text-white" onClick={() => setBackWarning(false)}>
            Cancel
          </button>
        </motion.div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Sidebar: step list */}
        <div className="space-y-1">
          {STEPS.map((step, idx) => {
            const isDone = session.completed_steps.includes(step.id);
            const isActive = session.current_step === step.id;
            const isPast = idx < currentIdx;

            return (
              <button
                key={step.id}
                onClick={() => isPast && handleBack(idx)}
                disabled={!isDone && !isActive && idx > currentIdx}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-all",
                  isActive
                    ? "bg-emerald-500/10 ring-1 ring-emerald-400/30"
                    : isPast || isDone
                    ? "hover:bg-white/[0.04] cursor-pointer"
                    : "opacity-40 cursor-not-allowed"
                )}
              >
                <div className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-all",
                  isDone && !isActive
                    ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/30"
                    : isActive
                    ? "bg-emerald-500 text-black"
                    : "bg-white/5 text-gray-500 ring-1 ring-white/10"
                )}>
                  {isDone && !isActive
                    ? <CheckCircle2 className="h-4 w-4" />
                    : isActive
                    ? <step.Icon className="h-4 w-4" />
                    : <span>{idx + 1}</span>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn(
                    "text-sm font-medium truncate",
                    isActive ? "text-white" : isDone ? "text-emerald-300" : "text-gray-500"
                  )}>
                    {step.label}
                  </p>
                  {isActive && (
                    <p className="text-[10px] text-gray-500 truncate">{step.description}</p>
                  )}
                </div>
                {isActive && (
                  <Circle className="h-2 w-2 text-emerald-400 fill-emerald-400 shrink-0 animate-pulse" />
                )}
              </button>
            );
          })}

          {/* Market context chip */}
          {session.market_id && (
            <div className="mt-4 rounded-xl border border-white/5 bg-white/[0.025] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider">Active market</p>
              <p className="mt-1 text-sm font-semibold text-white">{marketName}</p>
            </div>
          )}
        </div>

        {/* Main panel: current step */}
        <GlassCard className="p-6">
          <div className="mb-5 flex items-center gap-2">
            {currentIdx > 0 && (
              <button
                onClick={() => handleBack(currentIdx - 1)}
                className="mr-1 flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {(() => {
              const currentStep = STEPS[currentIdx];
              return (
                <>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15">
                    <currentStep.Icon className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-white">{currentStep.label}</h2>
                    <p className="text-[11px] text-gray-500">{currentStep.description}</p>
                  </div>
                  <div className="ml-auto text-[11px] text-gray-500">
                    Step {currentIdx + 1} of {STEPS.length}
                  </div>
                </>
              );
            })()}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={session.current_step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              {session.current_step === "market_select" && (
                <MarketSelectStep onComplete={handleMarketSelect} />
              )}
              {session.current_step === "ingest" && (
                <IngestStep onComplete={() => handleComplete("ingest")} />
              )}
              {session.current_step === "brief" && (
                <BriefStep
                  onComplete={(text) => handleComplete("brief", { text })}
                />
              )}
              {session.current_step === "templates" && (
                <TemplatesStep
                  marketId={session.market_id}
                  brief={brief}
                  onComplete={(id, t) => handleComplete("templates", { template_id: id, template: t })}
                />
              )}
              {session.current_step === "generate" && (
                <GenerateStep
                  template={selectedTemplate}
                  onComplete={() => handleComplete("generate")}
                />
              )}
              {session.current_step === "gallery" && <GalleryStep />}
            </motion.div>
          </AnimatePresence>
        </GlassCard>
      </div>
    </div>
  );
}
