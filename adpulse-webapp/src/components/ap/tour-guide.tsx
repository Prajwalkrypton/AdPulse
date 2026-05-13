import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { X, ChevronRight, ChevronLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "adpulse_tour_v1";

interface TourStep {
  title: string;
  description: string;
  emoji: string;
  to: string;
  cta: string;
  accent: string;
}

const STEPS: TourStep[] = [
  {
    title: "Welcome to AdPulse ✨",
    description: "Your AI-powered marketing command centre. Let's take a 60-second tour so you can hit the ground running.",
    emoji: "🚀",
    to: "/dashboard",
    cta: "Let's go",
    accent: "from-emerald-500 to-emerald-600",
  },
  {
    title: "Upload your brand knowledge",
    description: "Go to Knowledge Base → upload PDFs, paste text, or crawl URLs. This trains the AI on your brand voice, products, and tone.",
    emoji: "📚",
    to: "/dashboard/ingestion",
    cta: "Go to Knowledge Base",
    accent: "from-sky-500 to-sky-600",
  },
  {
    title: "Generate market templates",
    description: "In Templates, write a campaign brief. The AI retrieves relevant brand knowledge and generates 5 on-brand ad variants in seconds.",
    emoji: "🎨",
    to: "/dashboard/templates",
    cta: "Go to Templates",
    accent: "from-violet-500 to-violet-600",
  },
  {
    title: "Use the Ad Workflow wizard",
    description: "Ad Workflow guides you step-by-step: pick a market → ingest content → brief → templates → generate → gallery. Never miss a step.",
    emoji: "🔄",
    to: "/dashboard/workflow",
    cta: "Start Workflow",
    accent: "from-amber-500 to-amber-600",
  },
  {
    title: "Generate AI images in Gallery",
    description: "Gallery uses Gemini Imagen + your Knowledge Base to create photorealistic ad creatives. Label, filter, and post to social directly.",
    emoji: "🖼️",
    to: "/dashboard/gallery",
    cta: "Go to Gallery",
    accent: "from-rose-500 to-rose-600",
  },
  {
    title: "Edit in Canvas",
    description: "Open any gallery image in Canvas to add text overlays, draw, apply filters, and save the result back to your gallery. Ready to publish.",
    emoji: "🎭",
    to: "/dashboard/canvas",
    cta: "Open Canvas",
    accent: "from-emerald-500 to-teal-600",
  },
];

export function useTour() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      const t = setTimeout(() => setOpen(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "done");
    setOpen(false);
  };

  return { open, setOpen, dismiss };
}

export function TourGuide({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const handleNext = () => {
    if (isLast) { onDismiss(); return; }
    setStep((s) => s + 1);
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            onClick={onDismiss}
          />

          {/* Card */}
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ type: "spring", damping: 24, stiffness: 300 }}
            className="fixed bottom-8 right-8 z-50 w-[360px]"
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1117]/95 shadow-2xl shadow-black/60 backdrop-blur-xl">
              {/* Gradient bar */}
              <div className={`h-1 w-full bg-gradient-to-r ${current.accent}`} />

              {/* Close */}
              <button
                onClick={onDismiss}
                className="absolute right-3 top-3 rounded-lg p-1.5 text-gray-500 hover:bg-white/5 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="p-6">
                {/* Emoji */}
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-2xl">
                  {current.emoji}
                </div>

                {/* Content */}
                <h3 className="text-base font-bold text-white">{current.title}</h3>
                <p className="mt-2 text-sm text-gray-400 leading-relaxed">{current.description}</p>

                {/* Progress dots */}
                <div className="mt-5 flex items-center gap-1.5">
                  {STEPS.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setStep(i)}
                      className={`rounded-full transition-all ${
                        i === step ? "h-2 w-6 bg-emerald-400" : "h-2 w-2 bg-white/20 hover:bg-white/40"
                      }`}
                    />
                  ))}
                  <span className="ml-auto text-[10px] text-gray-600">{step + 1} / {STEPS.length}</span>
                </div>

                {/* Actions */}
                <div className="mt-4 flex gap-2">
                  {step > 0 && (
                    <button
                      onClick={() => setStep((s) => s - 1)}
                      className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Back
                    </button>
                  )}
                  <Link
                    to={current.to as any}
                    onClick={handleNext}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r ${current.accent} px-4 py-2 text-sm font-semibold text-white shadow-lg hover:opacity-90 transition-opacity`}
                  >
                    {current.cta} <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                {step === 0 && (
                  <button onClick={onDismiss} className="mt-3 w-full text-center text-[11px] text-gray-600 hover:text-gray-400 transition-colors">
                    Skip tour
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function TourTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-lg glass border border-white/10 px-2.5 py-1.5 text-[11px] text-gray-400 hover:text-white transition-colors"
      title="Product tour"
    >
      <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
      Tour
    </button>
  );
}
