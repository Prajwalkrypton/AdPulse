import { useState, useCallback } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain, Sparkles, TrendingUp, Globe, Copy, ArrowRight,
  Target, Zap, Loader2, Check, BookOpen, Megaphone, PenLine,
  LayoutTemplate, ChevronDown, ChevronUp, Wand2, Hash,
  AlertTriangle, MousePointerClick, Palette, Image as ImageIcon,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useDiscoverTrends, useBoilerplates, useGenerateFromUrl, useAnalyzeBrief, useGenerateTemplates } from "@/hooks/useApiHooks";
import { FloatingCrystal } from "@/components/ap/three-scenes";

export const Route = createFileRoute("/dashboard/boilerplates")({
  head: () => ({ meta: [{ title: "Boilerplate Engine — AdPulse" }] }),
  component: BoilerplateEngine,
});

// ── Industry presets ──────────────────────────────────────────────────────────

const PRESETS = [
  { industry: "E-commerce",  niche: "Skincare" },
  { industry: "SaaS",        niche: "CRM Tools" },
  { industry: "D2C",         niche: "Supplements" },
  { industry: "Fashion",     niche: "Streetwear" },
  { industry: "FinTech",     niche: "Investment" },
];

// ── CopyButton ────────────────────────────────────────────────────────────────

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const handle = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button
      onClick={handle}
      className={cn("flex items-center gap-1 text-[10px] transition-colors", copied ? "text-emerald-400" : "text-gray-600 hover:text-gray-300", className)}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

// ── Template card ─────────────────────────────────────────────────────────────

function TemplateCard({ tpl, index, onUseInStudio }: { tpl: any; index: number; onUseInStudio: (blueprint: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <GlassCard className="p-0 overflow-hidden border-white/[0.06] hover:border-emerald-500/25 transition-all duration-300 group">
        {/* Header strip */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-white/[0.02] to-transparent border-b border-white/[0.04]">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              {tpl.type}
            </span>
            <h4 className="text-sm font-bold text-white">{tpl.title}</h4>
          </div>
          <div className="flex items-center gap-2">
            <CopyButton text={tpl.structure} />
            <button onClick={() => setExpanded(!expanded)} className="text-gray-600 hover:text-gray-300 transition-colors">
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="px-5 py-4 space-y-3">
          {/* Structure */}
          <div className="rounded-xl bg-black/30 border border-white/[0.04] px-4 py-3">
            <p className="text-xs text-gray-300 leading-relaxed font-mono">{tpl.structure}</p>
          </div>

          {/* Usage tip (expandable) */}
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-2 space-y-2">
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Implementation Tip</p>
                  <p className="text-xs text-gray-400 leading-relaxed">{tpl.usage_tip}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <Button className="flex-1 h-9 bg-emerald-gradient text-black text-xs font-bold hover:opacity-90" onClick={() => onUseInStudio(`TEMPLATE: ${tpl.title}\nTYPE: ${tpl.type}\nSTRUCTURE: ${tpl.structure}\nUSAGE: ${tpl.usage_tip ?? ''}`)}>
              <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Use in Ad Studio
            </Button>
            <Link to="/dashboard/campaigns">
              <Button variant="outline" size="sm" className="h-9 glass border-white/10 text-xs">
                <Megaphone className="h-3.5 w-3.5 mr-1" /> Campaign
              </Button>
            </Link>
            <Link to="/dashboard/canvas" search={{ img: "", headline: "" }}>
              <Button variant="outline" size="sm" className="h-9 glass border-white/10 text-xs">
                <PenLine className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}

// ── Winning boilerplate hero ───────────────────────────────────────────────────

function WinningBoilerplate({ tpl, onUseInStudio }: { tpl: any; onUseInStudio: (blueprint: string) => void }) {
  return (
    <GlassCard className="p-0 overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-emerald-500/10">
        <Zap className="h-3.5 w-3.5 text-amber-400" />
        <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">Top Performing Blueprint</span>
      </div>
      <div className="px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-white">{tpl.name}</h3>
            <p className="text-xs text-gray-400 mt-0.5">{tpl.description}</p>
          </div>
          <CopyButton text={tpl.structure} className="shrink-0 mt-1" />
        </div>
        <div className="rounded-xl bg-black/40 border border-emerald-400/10 px-4 py-3">
          <p className="text-sm text-emerald-300/80 font-mono leading-relaxed">{tpl.structure}</p>
        </div>
        <div className="flex gap-2">
          <Button className="flex-1 h-9 bg-emerald-gradient text-black text-xs font-bold" onClick={() => onUseInStudio(`TOP BLUEPRINT: ${tpl.name}\n${tpl.description}\nSTRUCTURE: ${tpl.structure}`)}>
            <ArrowRight className="h-3.5 w-3.5 mr-1.5" /> Deploy to Ad Studio
          </Button>
          <Link to="/dashboard/workflow">
            <Button variant="outline" size="sm" className="h-9 glass border-white/10 text-xs">
              <Zap className="h-3.5 w-3.5 mr-1" /> Workflow
            </Button>
          </Link>
        </div>
      </div>
    </GlassCard>
  );
}

// ── URL Crawler ───────────────────────────────────────────────────────────────

function UrlCrawler() {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState<any>(null);
  const { mutate: generateFromUrl, isPending } = useGenerateFromUrl();

  const handleCrawl = () => {
    if (!url.trim()) return;
    setResult(null);
    generateFromUrl(
      { url: url.trim(), prompt: prompt || "Generate a high-converting ad template" },
      { onSuccess: (data) => setResult(data) },
    );
  };

  return (
    <GlassCard className="p-5 space-y-4 border-white/[0.06]">
      <div className="flex items-center gap-2 justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-[#1d9bf0]/10 p-1.5">
            <Globe className="h-3.5 w-3.5 text-[#1d9bf0]" />
          </div>
          <span className="text-sm font-bold text-white">Generate from URL</span>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-gray-600 font-medium">Web Intelligence + RAG</span>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Website / Competitor URL</Label>
          <Input
            className="mt-1.5 glass border-white/10 focus:border-emerald-500/40 text-sm h-10"
            placeholder="https://competitor.com/product"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <div>
          <Label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Template objective</Label>
          <Textarea
            className="mt-1.5 glass border-white/10 focus:border-emerald-500/40 resize-none text-sm"
            rows={2}
            placeholder="e.g. Direct response ad for skincare serum targeting women 25-40"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>
      </div>

      <Button
        className="w-full h-10 bg-gradient-to-r from-[#1d9bf0]/80 to-emerald-500 text-white font-bold hover:opacity-90"
        onClick={handleCrawl}
        disabled={isPending || !url.trim()}
      >
        {isPending ? (
          <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Crawling & Generating…</span>
        ) : (
          <span className="flex items-center gap-2"><Globe className="h-4 w-4" /> Crawl & Build Template</span>
        )}
      </Button>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-emerald-500/5 border border-emerald-400/20 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-emerald-300">{result.title}</span>
                {result.type && <span className="ml-2 text-[10px] text-gray-500 px-2 py-0.5 bg-white/5 rounded-full">{result.type}</span>}
              </div>
              <CopyButton text={JSON.stringify(result, null, 2)} />
            </div>
            {result.headline && <p className="text-xs text-white font-semibold">"{result.headline}"</p>}
            {result.body_copy && <p className="text-xs text-gray-400 leading-relaxed">{result.body_copy}</p>}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {result.cta && <div className="rounded-lg bg-white/[0.03] border border-white/5 px-3 py-1.5"><span className="text-gray-500">CTA: </span><span className="text-white">{result.cta}</span></div>}
              {result.tone && <div className="rounded-lg bg-white/[0.03] border border-white/5 px-3 py-1.5"><span className="text-gray-500">Tone: </span><span className="text-white">{result.tone}</span></div>}
            </div>
            {result.structure && <p className="text-[11px] text-gray-500 border-t border-white/5 pt-2 font-mono">{result.structure}</p>}
            {result.source_url && (
              <a href={result.source_url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#1d9bf0] hover:underline block truncate">
                Source: {result.source_url}
              </a>
            )}
            <div className="flex gap-2 pt-1">
              <Button size="sm" className="flex-1 h-8 bg-emerald-gradient text-black text-xs font-bold" onClick={() => { const bp = `URL CRAWL TEMPLATE: ${result.title ?? ''}\nHEADLINE: ${result.headline ?? ''}\nBODY: ${result.body_copy ?? ''}\nCTA: ${result.cta ?? ''}\nTONE: ${result.tone ?? ''}\nSTRUCTURE: ${result.structure ?? ''}`; navigate({ to: '/dashboard/ads', search: { connected: '' }, state: { blueprint: bp } as any }); }}>Use in Ad Studio</Button>
              <Link to="/dashboard/boilerplates">
                <Button size="sm" variant="outline" className="h-8 glass border-white/10 text-xs">
                  <BookOpen className="h-3 w-3 mr-1" /> Save
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── NLP Brief Analyzer Card ──────────────────────────────────────────────────

const TONE_COLORS: Record<string, string> = {
  urgent: "text-red-400 bg-red-500/10 ring-red-400/20",
  aspirational: "text-violet-400 bg-violet-500/10 ring-violet-400/20",
  educational: "text-blue-400 bg-blue-500/10 ring-blue-400/20",
  playful: "text-yellow-400 bg-yellow-500/10 ring-yellow-400/20",
  luxury: "text-amber-300 bg-amber-500/10 ring-amber-400/20",
  professional: "text-emerald-400 bg-emerald-500/10 ring-emerald-400/20",
};

const LAYOUT_LABELS: Record<string, string> = {
  hero_left_text: "Hero / Left Text", split_screen: "Split Screen",
  urgency_banner: "Urgency Banner", centered_card: "Centered Card",
  social_proof: "Social Proof", minimal_product: "Minimal Product",
  lifestyle_overlay: "Lifestyle Overlay",
};

function NLPTemplateCard({ t, i, onUseInStudio }: { t: any; i: number; onUseInStudio: (blueprint: string) => void }) {
  const [open, setOpen] = useState(false);
  const palette: string[] = t.color_palette ?? ["#10b981", "#f0fdf4", "#064e3b"];
  const simScore = Math.round((t.brief_similarity_score ?? 0) * 100);
  const simColor = simScore >= 80 ? "text-emerald-400" : simScore >= 55 ? "text-amber-400" : "text-red-400";
  const simRing = simScore >= 80 ? "ring-emerald-400/30" : simScore >= 55 ? "ring-amber-400/30" : "ring-red-400/30";
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
      <div className="rounded-2xl border border-white/5 bg-white/[0.025] hover:border-emerald-400/20 transition-all">
        <div className="flex h-1.5 overflow-hidden rounded-t-2xl">
          {palette.map((c: string, j: number) => <div key={j} className="flex-1" style={{ backgroundColor: c }} />)}
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-400 ring-1 ring-white/10">
                {LAYOUT_LABELS[t.layout_hint] ?? t.layout_hint}
              </span>
              {t.tone_tag && (
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium ring-1", TONE_COLORS[t.tone_tag] ?? TONE_COLORS.professional)}>
                  {t.tone_tag}
                </span>
              )}
            </div>
            {/* Similarity Score Ring */}
            <div className={cn("flex flex-col items-center justify-center h-10 w-10 rounded-full ring-2 shrink-0", simRing)}>
              <span className={cn("text-xs font-black leading-none", simColor)}>{simScore}</span>
              <span className="text-[7px] text-gray-500 leading-none">sim</span>
            </div>
          </div>
          <h4 className="text-sm font-semibold text-white line-clamp-2">{t.headline}</h4>
          <p className="mt-1 text-xs text-gray-400 line-clamp-2">{t.subtext}</p>
          {t.target_audience && <p className="mt-1 text-[10px] text-emerald-300/70 italic">Audience: {t.target_audience}</p>}
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-400/20">
            <MousePointerClick className="h-3 w-3" /> {t.cta}
          </div>
          <button onClick={() => setOpen(!open)} className="mt-2 flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors">
            {open ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />} Details
          </button>
          <AnimatePresence>
            {open && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-2 space-y-2 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-[11px]">
                  <div className="flex gap-2"><ImageIcon className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" /><p className="text-gray-300">{t.image_prompt}</p></div>
                  <div className="flex items-center gap-1.5">
                    <Palette className="h-3 w-3 shrink-0 text-amber-400" />
                    {palette.map((c: string, j: number) => <span key={j} className="h-4 w-4 rounded-full border border-white/10" style={{ backgroundColor: c }} title={c} />)}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-3 flex gap-2">
            <Button size="sm" className="flex-1 h-8 bg-emerald-gradient text-black text-xs font-bold" onClick={() => onUseInStudio(`NLP TEMPLATE\nHEADLINE: ${t.headline}\nSUBTEXT: ${t.subtext}\nCTA: ${t.cta}\nTONE: ${t.tone_tag ?? ''}\nLAYOUT: ${t.layout_hint ?? ''}\nAUDIENCE: ${t.target_audience ?? ''}\nIMAGE DIRECTION: ${t.image_prompt ?? ''}`)}>
              <Sparkles className="h-3 w-3 mr-1" /> Ad Studio
            </Button>
            <CopyButton text={`${t.headline}\n${t.subtext}\nCTA: ${t.cta}`} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const LOADING_MSGS = [
  "Scanning global ad libraries…",
  "Analysing top-performing hooks…",
  "Extracting structural blueprints…",
  "Finalising market intelligence…",
];

const DEMO_MARKET_ID = "00000000-0000-0000-0000-000000000000";

function BoilerplateEngine() {
  const [industry, setIndustry]   = useState("E-commerce");
  const [niche, setNiche]         = useState("Skincare");
  const [trigger, setTrigger]     = useState(0);
  const [loadingStep, setStep]    = useState(0);

  // NLP Brief state
  const [brief, setBrief] = useState("");
  const [nlpAnalysis, setNlpAnalysis] = useState<any>(null);
  const [nlpTemplates, setNlpTemplates] = useState<any[]>([]);

  const { data: trends, isLoading: tl } = useDiscoverTrends(trigger > 0 ? industry : "", trigger > 0 ? niche : "");
  const { data: templates, isLoading: tmpl } = useBoilerplates(trigger > 0 ? industry : "");
  const { mutate: analyzeBrief, isPending: isAnalyzing } = useAnalyzeBrief();
  const { mutate: generateTemplates, isPending: isGeneratingNlp, reset: resetNlp } = useGenerateTemplates();
  const isLoading = tl || tmpl;
  const isIdle    = trigger === 0;
  const navigate = useNavigate();

  const onUseInStudio = useCallback((blueprint: string) => {
    navigate({ to: '/dashboard/ads', search: { connected: '' }, state: { blueprint } as any });
  }, [navigate]);

  const handleSearch = () => {
    setTrigger((p) => p + 1);
    setStep(0);
    [1500, 3500, 6000].forEach((ms, i) => setTimeout(() => setStep(i + 1), ms));
  };

  const handleAnalyze = useCallback(() => {
    if (!brief.trim() || brief.length < 10) return;
    analyzeBrief({ brief }, { onSuccess: (data) => setNlpAnalysis(data) });
  }, [brief, analyzeBrief]);

  const handleGenerateNlp = () => {
    if (!brief.trim()) return;
    resetNlp();
    setNlpTemplates([]);
    generateTemplates({ market_id: DEMO_MARKET_ID, brief }, {
      onSuccess: (data) => {
        setNlpTemplates(data?.templates ?? []);
        if (data?.nlp_analysis) setNlpAnalysis(data.nlp_analysis);
      },
    });
  };

  return (
    <div className="space-y-6 max-w-6xl pb-20">
      {/* ── Hero header ─────────────────────────────────────────────────── */}
      <GlassCard className="relative overflow-hidden p-6 md:p-8 border-white/[0.06]">
        <FloatingCrystal className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-70" />
        <div className="relative max-w-lg">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1">
            <Sparkles className="h-3 w-3 text-emerald-400" />
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Strategic Intelligence</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white leading-none">
            Boilerplate<br />Engine
          </h1>
          <p className="mt-3 text-gray-400 text-sm leading-relaxed max-w-sm">
            Discover winning ad structures from live market data. Crawl competitor pages with RAG + Vector DB enrichment and deploy blueprints directly to your Ad Studio.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Link to="/dashboard/ingestion">
              <Button variant="outline" size="sm" className="glass border-white/10 h-8 text-xs gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> Knowledge Base
              </Button>
            </Link>
            <Link to="/dashboard/workflow">
              <Button variant="outline" size="sm" className="glass border-white/10 h-8 text-xs gap-1.5">
                <Zap className="h-3.5 w-3.5" /> Ad Workflow
              </Button>
            </Link>
          </div>
        </div>
      </GlassCard>

      {/* ── Brief Your Campaign ──────────────────────────────────────────── */}
      <GlassCard className="p-5 space-y-4 border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.03] to-transparent">
        <div className="flex items-center gap-2 justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-500/10 p-1.5">
              <Wand2 className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div>
              <span className="text-sm font-bold text-white">Brief Your Campaign</span>
              <p className="text-[10px] text-gray-500 mt-0.5">Describe your product and goals — our NLP engine does the rest</p>
            </div>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-gray-600 font-medium hidden md:block">NLP-Powered · Similarity Scoring</span>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            <div>
              <Label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Campaign Brief</Label>
              <Textarea
                className="mt-1.5 glass border-white/10 focus:border-emerald-500/40 resize-none text-sm min-h-[120px]"
                placeholder={"Describe the campaign goal, target audience, key message…\n\ne.g. Launch a summer campaign for Aurora Glow Serum targeting women 25-35 who value clean beauty. Focus on the 7-day visible glow guarantee."}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
              />
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[10px] text-gray-600">{brief.split(/\s+/).filter(Boolean).length} words</span>
                <button onClick={handleAnalyze} disabled={isAnalyzing || brief.length < 10} className="text-[10px] text-emerald-400 hover:text-emerald-300 disabled:text-gray-600 flex items-center gap-1 transition-colors">
                  {isAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Brain className="h-3 w-3" />} Analyze Brief
                </button>
              </div>
            </div>
            <Button className="w-full h-11 bg-emerald-gradient text-black font-black hover:opacity-90 glow-emerald" onClick={handleGenerateNlp} disabled={isGeneratingNlp || !brief.trim()}>
              {isGeneratingNlp ? (<span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Running NLP Pipeline…</span>) : (<span className="flex items-center gap-2"><Wand2 className="h-4 w-4" /> Generate Ad Templates</span>)}
            </Button>
          </div>
          <AnimatePresence>
            {nlpAnalysis && (
              <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} className="space-y-3">
                <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/5 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gray-500 font-bold uppercase tracking-wider">Brief Quality</span>
                    <span className={cn("font-black text-sm", (nlpAnalysis.brief_quality_score ?? 0) >= 0.7 ? "text-emerald-400" : (nlpAnalysis.brief_quality_score ?? 0) >= 0.4 ? "text-amber-400" : "text-red-400")}>{Math.round((nlpAnalysis.brief_quality_score ?? 0) * 100)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <motion.div className={cn("h-full rounded-full", (nlpAnalysis.brief_quality_score ?? 0) >= 0.7 ? "bg-emerald-400" : (nlpAnalysis.brief_quality_score ?? 0) >= 0.4 ? "bg-amber-400" : "bg-red-400")} initial={{ width: 0 }} animate={{ width: `${Math.round((nlpAnalysis.brief_quality_score ?? 0) * 100)}%` }} transition={{ duration: 0.6 }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium ring-1", TONE_COLORS[nlpAnalysis.tone] ?? TONE_COLORS.professional)}>{nlpAnalysis.tone}</span>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/20">{nlpAnalysis.intent?.replace("_", " ")}</span>
                  {nlpAnalysis.industry_vertical && nlpAnalysis.industry_vertical !== "general" && (<span className="rounded-full px-2 py-0.5 text-[10px] font-medium text-pink-400 bg-pink-500/10 ring-1 ring-pink-400/20">{nlpAnalysis.industry_vertical}</span>)}
                </div>
                {nlpAnalysis.keywords?.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-500 flex items-center gap-1"><Hash className="h-2.5 w-2.5" /> TF-IDF Keywords</span>
                    <div className="flex flex-wrap gap-1">{nlpAnalysis.keywords.slice(0, 6).map((kw: string, i: number) => (<span key={i} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-gray-300 ring-1 ring-white/10">{kw}</span>))}</div>
                  </div>
                )}
                <div className="space-y-1 text-[10px]">
                  {nlpAnalysis.entities?.product_names?.length > 0 && (<div className="flex gap-1.5"><Target className="h-3 w-3 shrink-0 text-emerald-400 mt-0.5" /><span className="text-gray-300">{nlpAnalysis.entities.product_names.join(", ")}</span></div>)}
                  {nlpAnalysis.entities?.audience_segments?.length > 0 && (<div className="flex gap-1.5"><Zap className="h-3 w-3 shrink-0 text-amber-400 mt-0.5" /><span className="text-gray-300">{nlpAnalysis.entities.audience_segments.join(", ")}</span></div>)}
                </div>
                {nlpAnalysis.missing_elements?.length > 0 && (
                  <div className="rounded-lg border border-amber-400/15 bg-amber-500/5 p-2 space-y-0.5">
                    <span className="text-[10px] font-medium text-amber-300 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Improve</span>
                    {nlpAnalysis.missing_elements.map((m: string, i: number) => (<p key={i} className="text-[10px] text-amber-200/70 pl-4">• {m}</p>))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </GlassCard>

      {/* Generated Ad Templates */}
      <AnimatePresence>
        {nlpTemplates.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-emerald-500/10" />
              <h3 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2"><Wand2 className="h-3.5 w-3.5" /> Generated Ad Templates</h3>
              <div className="h-px flex-1 bg-emerald-500/10" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {nlpTemplates.map((t: any, i: number) => (<NLPTemplateCard key={t.id ?? i} t={t} i={i} onUseInStudio={onUseInStudio} />))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Two-column: Discovery + URL Crawler ─────────────────────────── */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Discovery */}
        <GlassCard className="p-5 space-y-4 border-white/[0.06]">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-500/10 p-1.5">
              <Brain className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <span className="text-sm font-bold text-white">Market Intelligence</span>
          </div>

          {/* Presets */}
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={`${p.industry}-${p.niche}`}
                onClick={() => { setIndustry(p.industry); setNiche(p.niche); }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10px] font-medium transition-all",
                  industry === p.industry && niche === p.niche
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                    : "border-white/10 text-gray-500 hover:text-gray-300 hover:border-white/20"
                )}
              >
                {p.industry} · {p.niche}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Industry</Label>
              <Input
                className="mt-1.5 glass border-white/10 focus:border-emerald-500/40 h-10 text-sm"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="E-commerce"
              />
            </div>
            <div>
              <Label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Niche</Label>
              <Input
                className="mt-1.5 glass border-white/10 focus:border-emerald-500/40 h-10 text-sm"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="Skincare"
              />
            </div>
          </div>

          <Button
            className="w-full h-11 bg-emerald-gradient text-black font-black hover:opacity-90 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
            onClick={handleSearch}
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <div className="h-4 w-4 border-2 border-black/30 border-t-black animate-spin rounded-full" />
                Analysing…
              </span>
            ) : (
              <span className="flex items-center gap-2"><Brain className="h-4 w-4" /> Extract Market Intelligence</span>
            )}
          </Button>
        </GlassCard>

        {/* URL Crawler */}
        <UrlCrawler />
      </div>

      {/* ── Loading state ────────────────────────────────────────────────── */}
      {isLoading && (
        <div className="py-16 flex flex-col items-center justify-center gap-6">
          <div className="relative">
            <div className="h-16 w-16 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
            <Sparkles className="absolute inset-0 m-auto h-6 w-6 text-emerald-400 animate-pulse" />
          </div>
          <div className="text-center space-y-2">
            <p className="text-lg font-black text-emerald-400 animate-pulse">{LOADING_MSGS[loadingStep]}</p>
            <div className="flex gap-1.5 justify-center">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={cn("h-1 w-10 rounded-full transition-all duration-500", i <= loadingStep ? "bg-emerald-500" : "bg-white/10")} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Idle state ───────────────────────────────────────────────────── */}
      {isIdle && !isLoading && (
        <div className="py-16 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-white/[0.04]">
          <div className="rounded-3xl bg-emerald-500/5 p-6 ring-1 ring-white/5">
            <LayoutTemplate className="h-10 w-10 text-emerald-500/30" />
          </div>
          <div className="text-center">
            <h3 className="text-xl font-bold text-gray-300">Ready to build your strategy</h3>
            <p className="text-gray-600 mt-1 text-sm max-w-sm">
              Select an industry and niche above, or paste a competitor URL to generate a custom template.
            </p>
          </div>
        </div>
      )}

      {/* ── Results ──────────────────────────────────────────────────────── */}
      {!isLoading && !isIdle && trends && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">

          {/* Market insight + tone */}
          <div className="grid gap-4 md:grid-cols-3">
            <GlassCard className="md:col-span-2 p-5 border-emerald-500/15 bg-emerald-500/[0.03]">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80">Market Insight</span>
              </div>
              <p className="text-base text-gray-200 leading-relaxed italic">"{trends.market_insight}"</p>
            </GlassCard>
            <GlassCard className="p-5 flex flex-col items-center justify-center text-center border-amber-500/15">
              <Target className="h-5 w-5 text-amber-400 mb-2" />
              <span className="text-[10px] text-gray-500 uppercase font-black tracking-tighter block mb-1">Best Tone</span>
              <span className="text-lg font-black text-white">{trends.best_performing_tone}</span>
            </GlassCard>
          </div>

          {/* Winning boilerplate hero */}
          {trends.winning_boilerplate && <WinningBoilerplate tpl={trends.winning_boilerplate} onUseInStudio={onUseInStudio} />}

          {/* Trending hooks */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px flex-1 bg-white/[0.04]" />
              <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">Winning Ad Hooks</h3>
              <div className="h-px flex-1 bg-white/[0.04]" />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {trends.trending_hooks?.map((hook: string, i: number) => (
                <GlassCard key={i} className="p-4 group hover:border-emerald-500/20 transition-all relative border-white/[0.05]">
                  <span className="absolute top-3 right-3 text-[10px] font-black text-emerald-500/20 group-hover:text-emerald-500/40 font-mono">
                    #{String(i + 1).padStart(2, "0")}
                  </span>
                  <p className="text-sm text-gray-200 leading-relaxed pr-6">{hook}</p>
                  <CopyButton text={hook} className="mt-3" />
                </GlassCard>
              ))}
            </div>
          </div>

          {/* Visual trends */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px flex-1 bg-white/[0.04]" />
              <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">Visual Direction</h3>
              <div className="h-px flex-1 bg-white/[0.04]" />
            </div>
            <div className="flex flex-wrap gap-2">
              {trends.visual_trends?.map((t: string, i: number) => (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/[0.05] px-4 py-2 hover:border-emerald-500/20 transition-colors group cursor-default">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
                  <span className="text-sm text-gray-200 font-medium">{t}</span>
                  <CopyButton text={t} className="opacity-0 group-hover:opacity-100 ml-1" />
                </div>
              ))}
            </div>
          </div>

          {/* Conversion blueprints */}
          {templates && templates.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-white/[0.04]" />
                <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">Conversion Blueprints</h3>
                <div className="h-px flex-1 bg-white/[0.04]" />
              </div>
              <p className="text-xs text-gray-600 text-center -mt-2 mb-4">Deploy these directly to Ad Studio, Campaigns, or Canvas</p>
              <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-1 xl:grid-cols-1">
                {templates.map((tpl: any, i: number) => (
                  <TemplateCard key={i} tpl={tpl} index={i} onUseInStudio={onUseInStudio} />
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
