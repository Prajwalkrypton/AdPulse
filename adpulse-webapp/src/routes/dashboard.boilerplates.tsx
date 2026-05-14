import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain, Sparkles, TrendingUp, Globe, Copy, ArrowRight,
  Target, Zap, Loader2, Check, BookOpen, Megaphone, PenLine,
  LayoutTemplate, ChevronDown, ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useDiscoverTrends, useBoilerplates, useGenerateFromUrl } from "@/hooks/useApiHooks";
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

function TemplateCard({ tpl, index }: { tpl: any; index: number }) {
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
            <Link to="/dashboard/ads" search={{ connected: "" }} className="flex-1">
              <Button className="w-full h-9 bg-emerald-gradient text-black text-xs font-bold hover:opacity-90">
                <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Use in Ad Studio
              </Button>
            </Link>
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

function WinningBoilerplate({ tpl }: { tpl: any }) {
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
          <Link to="/dashboard/ads" search={{ connected: "" }} className="flex-1">
            <Button className="w-full h-9 bg-emerald-gradient text-black text-xs font-bold">
              <ArrowRight className="h-3.5 w-3.5 mr-1.5" /> Deploy to Ad Studio
            </Button>
          </Link>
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
              <Link to="/dashboard/ads" search={{ connected: "" }} className="flex-1">
                <Button size="sm" className="w-full h-8 bg-emerald-gradient text-black text-xs font-bold">Use in Ad Studio</Button>
              </Link>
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

// ── Main page ─────────────────────────────────────────────────────────────────

const LOADING_MSGS = [
  "Scanning global ad libraries…",
  "Analysing top-performing hooks…",
  "Extracting structural blueprints…",
  "Finalising market intelligence…",
];

function BoilerplateEngine() {
  const [industry, setIndustry]   = useState("E-commerce");
  const [niche, setNiche]         = useState("Skincare");
  const [trigger, setTrigger]     = useState(0);
  const [loadingStep, setStep]    = useState(0);

  const { data: trends, isLoading: tl } = useDiscoverTrends(trigger > 0 ? industry : "", trigger > 0 ? niche : "");
  const { data: templates, isLoading: tmpl } = useBoilerplates(trigger > 0 ? industry : "");
  const isLoading = tl || tmpl;
  const isIdle    = trigger === 0;

  const handleSearch = () => {
    setTrigger((p) => p + 1);
    setStep(0);
    [1500, 3500, 6000].forEach((ms, i) => setTimeout(() => setStep(i + 1), ms));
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
          {trends.winning_boilerplate && <WinningBoilerplate tpl={trends.winning_boilerplate} />}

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
                  <TemplateCard key={i} tpl={tpl} index={i} />
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
