import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  Brain,
  Search,
  Sparkles,
  TrendingUp,
  FileText,
  Copy,
  ArrowRight,
  Target,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { useDiscoverTrends, useBoilerplates, useGenerateFromUrl } from "@/hooks/useApiHooks";
import { Globe, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { DataParticles } from "@/components/ap/three-scenes";

export const Route = createFileRoute("/dashboard/boilerplates")({
  head: () => ({ meta: [{ title: "Boilerplate Engine — AdPulse" }] }),
  component: BoilerplateEngine,
});

function BoilerplateEngine() {
  const navigate = useNavigate();
  const [industry, setIndustry] = useState("E-commerce");
  const [niche, setNiche] = useState("Skincare");
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [loadingStep, setLoadingStep] = useState(0);
  const [crawlUrl, setCrawlUrl] = useState("");
  const [crawlPrompt, setCrawlPrompt] = useState("");
  const [crawlResult, setCrawlResult] = useState<any>(null);
  const { mutate: generateFromUrl, isPending: crawling } = useGenerateFromUrl();

  const { data: trends, isLoading: trendsLoading } = useDiscoverTrends(
    searchTrigger > 0 ? industry : "",
    searchTrigger > 0 ? niche : ""
  );

  const { data: templates, isLoading: templatesLoading } = useBoilerplates(
    searchTrigger > 0 ? industry : ""
  );

  const handleSearch = () => {
    setSearchTrigger(prev => prev + 1);
    setLoadingStep(0);
    // Simulate loading steps for better UX
    const intervals = [1500, 3500, 6000];
    intervals.forEach((ms, i) => {
      setTimeout(() => setLoadingStep(i + 1), ms);
    });
  };

  const handleCrawl = () => {
    if (!crawlUrl.trim()) return;
    setCrawlResult(null);
    generateFromUrl(
      { url: crawlUrl.trim(), prompt: crawlPrompt || "Generate a high-converting ad template" },
      { onSuccess: (data) => setCrawlResult(data) },
    );
  };

  const isIdle = searchTrigger === 0;
  const isLoading = trendsLoading || templatesLoading;

  const loadingMessages = [
    "Searching global ad libraries...",
    "Analyzing top-performing hooks...",
    "Extracting structural blueprints...",
    "Finalizing market intelligence..."
  ];

  return (
    <div className="max-w-[1000px] mx-auto space-y-10 pb-20 px-4 relative">
      <DataParticles className="pointer-events-none absolute inset-0 h-64 w-full opacity-30" />
      {/* Header Section */}
      <div className="relative flex flex-col items-center text-center gap-3">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
           <Sparkles className="h-3 w-3 text-emerald-400" />
           <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">Strategic Intelligence</span>
        </div>
        <h1 className="text-5xl font-black tracking-tight text-white">
          Boilerplate Engine
        </h1>
        <p className="text-gray-400 max-w-xl text-lg">
          Uncover winning industry DNA and deploy proven ad structures instantly.
        </p>
      </div>

      {/* Discovery Input - Now Centered and Slimmer */}
      <div className="max-w-2xl mx-auto w-full">
        <GlassCard className="p-8 border-white/10 shadow-2xl relative overflow-hidden">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs text-gray-400 font-bold uppercase tracking-wider">Industry</Label>
              <Input
                className="h-12 glass border-white/10 focus:border-emerald-500/50 transition-all text-base"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. SaaS, E-commerce"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-gray-400 font-bold uppercase tracking-wider">Market Niche</Label>
              <Input
                className="h-12 glass border-white/10 focus:border-emerald-500/50 transition-all text-base"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g. CRM, Luxury Watches"
              />
            </div>
          </div>
          <Button
            className="w-full h-14 mt-8 bg-emerald-gradient text-black font-black text-lg hover:scale-[1.01] active:scale-[0.99] transition-all shadow-glow-emerald"
            onClick={handleSearch}
            disabled={isLoading}
          >
            {isLoading ? (
               <div className="flex items-center gap-3">
                 <div className="h-5 w-5 border-2 border-black/30 border-t-black animate-spin rounded-full" />
                 <span>Analyzing Market...</span>
               </div>
            ) : (
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                <span>Extract Market Intelligence</span>
              </div>
            )}
          </Button>
        </GlassCard>
      </div>

      {/* Web Crawler — Generate from URL */}
      <div className="max-w-2xl mx-auto w-full">
        <GlassCard className="p-6 border-white/10 shadow-xl space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-emerald-400" />
            <span className="text-sm font-bold text-white">Generate Template from URL</span>
            <span className="ml-auto text-[10px] text-gray-500 uppercase tracking-wider">Web Intelligence</span>
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-gray-400 font-bold uppercase tracking-wider">Website / Competitor URL</Label>
            <Input
              className="glass border-white/10 focus:border-emerald-500/50"
              placeholder="https://example.com/product"
              value={crawlUrl}
              onChange={(e) => setCrawlUrl(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-gray-400 font-bold uppercase tracking-wider">What kind of template?</Label>
            <Textarea
              className="glass border-white/10 focus:border-emerald-500/50 resize-none text-sm"
              rows={2}
              placeholder="e.g. Direct response ad for skincare serum targeting women 25-40"
              value={crawlPrompt}
              onChange={(e) => setCrawlPrompt(e.target.value)}
            />
          </div>
          <Button
            className="w-full bg-emerald-gradient text-black font-bold hover:opacity-90"
            onClick={handleCrawl}
            disabled={crawling || !crawlUrl.trim()}
          >
            {crawling ? (
              <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Crawling & Generating...</span>
            ) : (
              <span className="flex items-center gap-2"><Globe className="h-4 w-4" />Crawl & Build Template</span>
            )}
          </Button>
          {crawlResult && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl bg-emerald-500/5 border border-emerald-400/20 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-300">{crawlResult.title}</span>
                <span className="text-[10px] text-gray-500 rounded-full bg-white/5 px-2 py-0.5">{crawlResult.type}</span>
              </div>
              {crawlResult.headline && (
                <p className="text-xs text-white font-medium">"{crawlResult.headline}"</p>
              )}
              {crawlResult.body_copy && (
                <p className="text-xs text-gray-400 leading-relaxed">{crawlResult.body_copy}</p>
              )}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {crawlResult.cta && <div className="rounded bg-white/5 px-2 py-1"><span className="text-gray-500">CTA: </span><span className="text-white">{crawlResult.cta}</span></div>}
                {crawlResult.tone && <div className="rounded bg-white/5 px-2 py-1"><span className="text-gray-500">Tone: </span><span className="text-white">{crawlResult.tone}</span></div>}
              </div>
              {crawlResult.structure && (
                <p className="text-[11px] text-gray-500 border-t border-white/5 pt-2">{crawlResult.structure}</p>
              )}
              {crawlResult.usage_tip && (
                <p className="text-[11px] text-emerald-400/70 italic">{crawlResult.usage_tip}</p>
              )}
              <button
                onClick={() => { navigator.clipboard.writeText(JSON.stringify(crawlResult, null, 2)); }}
                className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
              >
                <Copy className="h-3 w-3" /> Copy JSON
              </button>
            </motion.div>
          )}
        </GlassCard>
      </div>

      {/* Results Container - Vertical Layout */}
      <div className="space-y-12">
        {isIdle ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-white/5 rounded-[40px] bg-white/[0.01]">
            <div className="p-8 rounded-3xl bg-emerald-500/5 mb-6 ring-1 ring-white/5">
              <Target className="h-12 w-12 text-emerald-500/30" />
            </div>
            <h3 className="text-2xl font-bold text-gray-300">Ready to build your strategy?</h3>
            <p className="text-gray-500 mt-2 text-center max-w-sm">
              AdPulse AI will scan current trending ads to find what's actually converting in your niche.
            </p>
          </div>
        ) : isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-8">
            <div className="relative">
              <div className="h-20 w-20 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
              <Sparkles className="absolute inset-0 m-auto h-8 w-8 text-emerald-500 animate-pulse" />
            </div>
            <div className="flex flex-col items-center gap-4">
              <p className="text-2xl font-black text-emerald-500 animate-pulse tracking-tight">
                {loadingMessages[loadingStep] || "AdPulse AI is working..."}
              </p>
              <div className="flex gap-2">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={cn("h-1.5 w-12 rounded-full transition-all duration-500", i <= loadingStep ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "bg-white/10")} />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-16"
          >
            {/* 1. Market Insight Row */}
            <div className="grid gap-6 md:grid-cols-3">
               <GlassCard className="p-6 border-emerald-500/20 bg-emerald-500/5 md:col-span-2">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80">Expert Market Summary</span>
                  </div>
                  <p className="text-lg text-gray-200 leading-relaxed font-medium italic">
                    "{trends?.market_insight}"
                  </p>
               </GlassCard>
               <GlassCard className="p-6 flex flex-col items-center justify-center text-center border-amber-500/20">
                  <Target className="h-6 w-6 text-amber-400 mb-3" />
                  <span className="text-[10px] text-gray-500 uppercase font-black tracking-tighter mb-1">Recommended Tone</span>
                  <span className="text-xl font-black text-white">{trends?.best_performing_tone}</span>
               </GlassCard>
            </div>

            {/* 2. Trending Hooks (Full Width) */}
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/5" />
                <h3 className="text-sm font-black text-gray-500 uppercase tracking-[0.3em]">Winning Ad Hooks</h3>
                <div className="h-px flex-1 bg-white/5" />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {trends?.trending_hooks?.map((hook: string, i: number) => (
                  <GlassCard key={i} className="p-6 group hover:bg-white/[0.04] transition-all relative">
                    <span className="absolute top-4 right-4 text-[10px] font-black text-emerald-500/20 group-hover:text-emerald-500/40">#0{i+1}</span>
                    <p className="text-sm text-gray-200 leading-relaxed font-semibold pr-4">{hook}</p>
                    <Button variant="ghost" size="icon" className="mt-4 h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-all">
                      <Copy className="h-3.5 w-3.5 text-gray-400" />
                    </Button>
                  </GlassCard>
                ))}
              </div>
            </div>

            {/* 3. Visual Strategy (Full Width) */}
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/5" />
                <h3 className="text-sm font-black text-gray-500 uppercase tracking-[0.3em]">Visual Direction</h3>
                <div className="h-px flex-1 bg-white/5" />
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {trends?.visual_trends?.map((trend: string, i: number) => (
                  <div key={i} className="px-6 py-3 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center gap-3 hover:border-emerald-500/30 transition-colors">
                    <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                    <span className="text-sm text-gray-200 font-bold">{trend}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. High-Conversion Blueprints (Vertical Grid) */}
            <div className="space-y-8 pt-4">
              <div className="flex flex-col items-center text-center gap-2 mb-10">
                <h3 className="text-3xl font-black text-white">Conversion Blueprints</h3>
                <p className="text-gray-500 text-sm">Deploy these structural templates directly to the Ad Studio</p>
              </div>
              
              <div className="grid gap-8">
                {templates?.map((tpl: any, i: number) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.15 }}
                  >
                    <GlassCard className="p-0 overflow-hidden border-white/5 hover:border-emerald-500/30 transition-all duration-500 group shadow-2xl">
                      <div className="grid md:grid-cols-[1fr_350px]">
                        {/* Blueprint Content */}
                        <div className="p-8 space-y-6">
                          <div className="flex items-center gap-3">
                            <div className="px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase text-emerald-400">
                              {tpl.type}
                            </div>
                            <h4 className="text-2xl font-black text-white">{tpl.title}</h4>
                          </div>
                          
                          <div className="p-6 rounded-3xl bg-black/40 border border-white/5 relative group-hover:bg-black/60 transition-all shadow-inner">
                             <div className="absolute top-4 right-4"><Sparkles className="h-4 w-4 text-emerald-500/20" /></div>
                             <p className="text-sm text-gray-300 font-medium leading-loose italic">
                               {tpl.structure}
                             </p>
                          </div>
                        </div>

                        {/* Blueprint Actions */}
                        <div className="bg-white/[0.02] border-l border-white/5 p-8 flex flex-col justify-center gap-6">
                           <div className="space-y-2">
                             <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Implementation Tip</span>
                             <p className="text-xs text-gray-400 leading-relaxed">{tpl.usage_tip}</p>
                           </div>
                           <Button 
                             className="w-full h-12 bg-white/5 hover:bg-emerald-500 hover:text-black transition-all border border-white/10 group-hover:border-emerald-500/50"
                             onClick={() => navigate({
                               to: "/dashboard/ads",
                               search: { connected: "" },
                               state: { blueprint: tpl.structure } as any
                             })}
                           >
                             Use this Blueprint
                             <ArrowRight className="ml-2 h-4 w-4" />
                           </Button>
                        </div>
                      </div>
                    </GlassCard>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
