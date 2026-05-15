import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@clerk/tanstack-react-start";
import {
  X, Twitter, Instagram, Facebook, Send, Loader2,
  CheckCircle2, AlertTriangle, ExternalLink, Hash, ImageIcon,
  Edit3, Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PublishPayload {
  caption: string;
  imageUrl?: string;
  hashtags?: string[];
  productName?: string;
  headline?: string;
}

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  payload: PublishPayload;
}

const PLATFORMS = [
  { id: "twitter", label: "X / Twitter", icon: Twitter, color: "text-[#1d9bf0]", bg: "bg-[#1d9bf0]/10", ring: "ring-[#1d9bf0]/40", active: true },
  { id: "instagram", label: "Instagram",  icon: Instagram, color: "text-pink-400",    bg: "bg-pink-500/10",    ring: "ring-pink-400/40",  active: false },
  { id: "facebook",  label: "Facebook",   icon: Facebook,  color: "text-blue-400",    bg: "bg-blue-500/10",    ring: "ring-blue-400/40",  active: false },
] as const;

type PlatformId = typeof PLATFORMS[number]["id"];

export function PublishModal({ open, onClose, payload }: PublishModalProps) {
  const { getToken } = useAuth();
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>("twitter");
  const [caption, setCaption] = useState(payload.caption);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [result, setResult] = useState<{ tweet_url?: string; platform_username?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string[]>([]);

  // Reset state when modal opens with new payload
  useEffect(() => {
    if (open) {
      setCaption(payload.caption);
      setStatus("idle");
      setResult(null);
      setErrorMsg([]);
      setTab("edit");
    }
  }, [open, payload.caption]);

  const charLimit = selectedPlatform === "twitter" ? 280 : 2200;
  const charCount = caption.length;
  const overLimit = charCount > charLimit;
  const hashtagStr = (payload.hashtags ?? []).map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");

  const fullCaption = hashtagStr
    ? `${caption}\n\n${hashtagStr}`.slice(0, charLimit)
    : caption.slice(0, charLimit);

  const handlePublish = async () => {
    if (!fullCaption.trim() || overLimit) return;
    setStatus("loading");
    setErrorMsg([]);

    try {
      const token = await getToken();
      const body: Record<string, string> = { content: fullCaption };

      const res = await fetch("/api/v1/twitter/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        const detail = data.detail;
        if (typeof detail === "object" && detail?.fix) {
          setErrorMsg([detail.message, ...(detail.fix ?? [])]);
        } else {
          setErrorMsg([typeof detail === "string" ? detail : "Failed to publish"]);
        }
        setStatus("error");
        return;
      }

      setResult(data);
      setStatus("success");
    } catch (e: any) {
      setErrorMsg([e.message ?? "Network error"]);
      setStatus("error");
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          key="modal"
          initial={{ scale: 0.94, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 12 }}
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
          className="relative w-full max-w-2xl rounded-2xl bg-[#0b0f14] ring-1 ring-white/[0.08] shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-gray-500">Publish Post</p>
              {payload.productName && (
                <p className="mt-0.5 text-xs text-gray-400">{payload.productName}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 hover:bg-white/10 transition-colors"
            >
              <X className="h-4 w-4 text-gray-400" />
            </button>
          </div>

          {/* Platform selector */}
          <div className="flex gap-2 border-b border-white/[0.06] px-5 py-3">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                onClick={() => p.active && setSelectedPlatform(p.id)}
                title={p.active ? undefined : "Coming soon"}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ring-1",
                  selectedPlatform === p.id && p.active
                    ? `${p.bg} ${p.color} ${p.ring}`
                    : p.active
                    ? "text-gray-500 hover:text-gray-300 ring-white/5 hover:ring-white/10"
                    : "text-gray-700 ring-white/5 cursor-not-allowed opacity-40",
                )}
              >
                <p.icon className="h-3.5 w-3.5" />
                {p.label}
                {!p.active && <span className="text-[9px] ml-0.5 opacity-60">soon</span>}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="flex gap-4 p-5">
            {/* Left: image preview */}
            {payload.imageUrl && (
              <div className="w-36 shrink-0">
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10">
                  <img
                    src={payload.imageUrl}
                    alt="Post image"
                    className="h-full w-full object-cover"
                    crossOrigin="anonymous"
                  />
                </div>
                <p className="mt-1.5 text-center text-[10px] text-gray-600">
                  <ImageIcon className="inline h-3 w-3 mr-0.5" />image attached
                </p>
              </div>
            )}

            {/* Right: caption editor / preview */}
            <div className="flex-1 min-w-0 space-y-3">
              {/* Edit / Preview tabs */}
              <div className="flex gap-1 w-fit rounded-lg bg-white/[0.04] p-0.5">
                {(["edit", "preview"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={cn(
                      "flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all",
                      tab === t ? "bg-white/10 text-white" : "text-gray-500 hover:text-gray-300",
                    )}
                  >
                    {t === "edit" ? <Edit3 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>

              {tab === "edit" ? (
                <>
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    rows={5}
                    placeholder="Write your caption…"
                    className={cn(
                      "w-full resize-none rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 ring-1 outline-none transition-all focus:ring-white/20",
                      overLimit ? "ring-rose-500/50" : "ring-white/[0.07]",
                    )}
                  />
                  {hashtagStr && (
                    <div className="flex flex-wrap gap-1">
                      {(payload.hashtags ?? []).map((h) => (
                        <span key={h} className="flex items-center gap-1 rounded-full bg-[#1d9bf0]/10 border border-[#1d9bf0]/20 px-2 py-0.5 text-[11px] text-[#1d9bf0]">
                          <Hash className="h-2.5 w-2.5" />
                          {h.replace(/^#/, "")}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* Preview card */
                <div className="rounded-2xl border border-[#1d9bf0]/20 bg-[#0d1117] p-4">
                  <div className="flex gap-3">
                    <div className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#1d9bf0] to-[#0d5f9e] flex items-center justify-center">
                      <Twitter className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="font-bold text-white">{result?.platform_username ? result.platform_username : "You"}</span>
                        <span className="text-gray-500">· just now</span>
                      </div>
                      <p className="mt-2 text-sm text-white leading-relaxed whitespace-pre-wrap break-words">
                        {fullCaption || <span className="text-gray-600 italic">Caption is empty…</span>}
                      </p>
                      {payload.imageUrl && (
                        <div className="mt-3 overflow-hidden rounded-xl">
                          <img src={payload.imageUrl} alt="" className="w-full max-h-52 object-cover" crossOrigin="anonymous" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Char counter */}
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-gray-600">
                  {fullCaption.length} / {charLimit}
                </span>
                <span className={cn(
                  "font-mono",
                  overLimit ? "text-rose-400 font-bold" : charCount > charLimit * 0.85 ? "text-amber-400" : "text-gray-600",
                )}>
                  {charLimit - fullCaption.length} remaining
                </span>
              </div>
            </div>
          </div>

          {/* Status banners */}
          <div className="px-5">
            <AnimatePresence>
              {status === "success" && result && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-3 flex items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div className="flex-1 text-sm">
                    <p className="font-medium text-emerald-300">Posted successfully!</p>
                    {result.tweet_url && (
                      <a
                        href={result.tweet_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-400/70 hover:text-emerald-300 transition-colors"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View on X ↗
                      </a>
                    )}
                  </div>
                </motion.div>
              )}
              {status === "error" && errorMsg.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-3 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                    <p className="text-sm font-medium text-rose-300">{errorMsg[0]}</p>
                  </div>
                  {errorMsg.slice(1).map((line, i) => (
                    <p key={i} className="pl-6 text-[11px] text-rose-400/70 font-mono leading-relaxed">{line}</p>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-4">
            <p className="text-[11px] text-gray-600">
              {payload.imageUrl ? "Text will be posted · image shown for reference" : "Text-only post"}
            </p>
            <div className="flex gap-2">
              {status === "success" ? (
                <Button variant="outline" className="glass border-white/10 text-gray-300" onClick={onClose}>
                  Done
                </Button>
              ) : (
                <>
                  <Button variant="outline" className="glass border-white/10 text-gray-400" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handlePublish}
                    disabled={status === "loading" || overLimit || !fullCaption.trim()}
                    className="bg-[#1d9bf0] text-white hover:bg-[#1a8cd8] disabled:opacity-50"
                  >
                    {status === "loading" ? (
                      <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />Posting…</>
                    ) : (
                      <><Send className="mr-1.5 h-3.5 w-3.5" />Post to X</>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
