import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { Sparkles, X, Wand2, Image as ImageIcon, Type, ArrowRight, Loader2, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Suggestion {
  id: string;
  label: string;
  value: string;
}

const QUICK_HEADLINES: string[] = [
  "Glow in 7 Days — Guaranteed ✨",
  "Your Skin's New Best Friend 🌿",
  "Science Meets Beauty — Try Risk-Free",
  "Radiance Redefined. Shop Now →",
  "Clean Beauty, Real Results 🌱",
];

const QUICK_CTAS: string[] = [
  "Shop Now", "Try Free", "Discover More", "Get Yours", "Start Today",
];

const QUICK_HASHTAGS: string[] = [
  "#cleanbeauty #glow #skincare #selfcare #beautytech",
  "#organicbeauty #skintok #glowup #skincareroutine",
  "#naturalskincare #radiantskin #beautyaddict",
];

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function AiFloat() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "headline" | "cta" | "hashtags">("menu");
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setMode("menu");
        setResult("");
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const runAction = async (action: "headline" | "cta" | "hashtags") => {
    setMode(action);
    setLoading(true);
    setResult("");
    await new Promise((r) => setTimeout(r, 700 + Math.random() * 500));
    const val =
      action === "headline"
        ? randomPick(QUICK_HEADLINES)
        : action === "cta"
        ? randomPick(QUICK_CTAS)
        : randomPick(QUICK_HASHTAGS);
    setResult(val);
    setLoading(false);
  };

  const copyResult = async () => {
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const MENU_ITEMS = [
    { id: "headline" as const, label: "Generate headline", Icon: Type, color: "text-violet-300" },
    { id: "cta" as const, label: "Write CTA",            Icon: ArrowRight, color: "text-amber-300" },
    { id: "hashtags" as const, label: "Suggest hashtags", Icon: Sparkles, color: "text-emerald-300" },
  ];

  return (
    <div ref={containerRef} className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ type: "spring", damping: 22, stiffness: 300 }}
            className="w-72 overflow-hidden rounded-2xl border border-white/10 bg-[#0d1117]/95 shadow-2xl shadow-black/60 backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/20">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                </div>
                <span className="text-xs font-semibold text-white">AI Assist</span>
              </div>
              <button
                onClick={() => { setOpen(false); setMode("menu"); setResult(""); }}
                className="rounded-md p-1 text-gray-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-3">
              {/* Menu */}
              {mode === "menu" && (
                <div className="space-y-1.5">
                  <p className="mb-2 text-[10px] uppercase tracking-wider text-gray-600">Quick actions</p>
                  {MENU_ITEMS.map(({ id, label, Icon, color }) => (
                    <button
                      key={id}
                      onClick={() => runAction(id)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5 text-left text-xs text-gray-300 transition-all hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
                    >
                      <Icon className={cn("h-3.5 w-3.5 shrink-0", color)} />
                      {label}
                      <ArrowRight className="ml-auto h-3 w-3 text-gray-600" />
                    </button>
                  ))}

                  <div className="mt-2 border-t border-white/5 pt-2">
                    <p className="mb-1.5 text-[10px] uppercase tracking-wider text-gray-600">Go to</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { label: "Templates", to: "/dashboard/templates" },
                        { label: "Gallery",   to: "/dashboard/gallery" },
                        { label: "Canvas",    to: "/dashboard/canvas" },
                        { label: "Ad Studio", to: "/dashboard/ads" },
                      ].map(({ label, to }) => (
                        <Link
                          key={to}
                          to={to as any}
                          onClick={() => setOpen(false)}
                          className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1.5 text-center text-[10px] text-gray-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white transition-all"
                        >
                          {label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Result */}
              {mode !== "menu" && (
                <div className="space-y-3">
                  <button
                    onClick={() => { setMode("menu"); setResult(""); }}
                    className="text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    ← Back
                  </button>

                  <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3 min-h-[64px] flex items-center justify-center">
                    {loading ? (
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                        Generating…
                      </div>
                    ) : (
                      <p className="text-sm text-white text-center leading-relaxed">{result}</p>
                    )}
                  </div>

                  {result && (
                    <div className="flex gap-2">
                      <button
                        onClick={copyResult}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 py-2 text-xs text-gray-300 hover:bg-white/10 hover:text-white transition-all"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied!" : "Copy"}
                      </button>
                      <button
                        onClick={() => runAction(mode as any)}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 hover:bg-emerald-500/20 transition-all"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Again
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FAB */}
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => { setOpen((o) => !o); if (!open) { setMode("menu"); setResult(""); } }}
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-2xl shadow-xl transition-all",
          open
            ? "bg-rose-500/80 text-white"
            : "bg-emerald-gradient text-black glow-emerald"
        )}
      >
        {open ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
      </motion.button>
    </div>
  );
}
