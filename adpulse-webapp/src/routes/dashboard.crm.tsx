import { useState, useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";
import { motion, AnimatePresence } from "framer-motion";
import {
  DndContext, DragEndEvent, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors,
} from "@dnd-kit/core";
import {
  Mail, Share2, TrendingUp, Users, Star, Filter,
  Database, Brain, Zap, BarChart3, Sparkles, Building2,
  Copy, CheckCheck, Plus, ExternalLink, Clock, ChevronRight,
  Send, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { WaveOrb } from "@/components/ap/three-scenes";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCrmContacts } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/crm")({
  head: () => ({ meta: [{ title: "CRM / Leads – AdPulse" }] }),
  component: CrmPage,
});

const API = (import.meta.env.VITE_API_URL ?? "") + "/api/v1";

type LeadStage = "New" | "Contacted" | "Qualified" | "Proposal" | "Won";
type Lead = { id: string; name: string; email: string; source: string; score: number; stage: LeadStage };
type Tab = "pipeline" | "flow" | "forms";

const STAGES: LeadStage[] = ["New", "Contacted", "Qualified", "Proposal", "Won"];

const STAGE_COLORS: Record<LeadStage, string> = {
  New:        "text-blue-300 bg-blue-500/10 ring-blue-400/20",
  Contacted:  "text-violet-300 bg-violet-500/10 ring-violet-400/20",
  Qualified:  "text-amber-300 bg-amber-500/10 ring-amber-400/20",
  Proposal:   "text-orange-300 bg-orange-500/10 ring-orange-400/20",
  Won:        "text-emerald-300 bg-emerald-500/10 ring-emerald-400/20",
};

const STAGE_BORDER: Record<LeadStage, string> = {
  New:        "border-blue-400/20",
  Contacted:  "border-violet-400/20",
  Qualified:  "border-amber-400/20",
  Proposal:   "border-orange-400/20",
  Won:        "border-emerald-400/20",
};

function scoreRing(s: number) {
  if (s >= 90) return "text-emerald-300 ring-emerald-400/40";
  if (s >= 75) return "text-amber-300 ring-amber-400/40";
  return "text-gray-300 ring-white/15";
}
function initials(name: string) {
  return name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}
const AVATAR_GRADS = [
  "from-emerald-500 to-teal-600", "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600", "from-blue-500 to-indigo-600", "from-rose-500 to-pink-600",
];
function avatarGrad(name: string) { return AVATAR_GRADS[name.charCodeAt(0) % AVATAR_GRADS.length]; }

// ── Pipeline flow nodes config ─────────────────────────────────────────────────

const PIPELINE_NODES = [
  { id: "lead",      label: "Customer Interaction", sub: "Click · Form · Social",  icon: Users,     color: "#60a5fa", glow: "rgba(96,165,250,0.3)" },
  { id: "hubspot",   label: "HubSpot CRM",          sub: "Contact · Deal · Stage", icon: Building2, color: "#ff7a59", glow: "rgba(255,122,89,0.3)" },
  { id: "supabase",  label: "Supabase DB",           sub: "Store · Index · Sync",   icon: Database,  color: "#3ecf8e", glow: "rgba(62,207,142,0.3)" },
  { id: "ai",        label: "AI Analysis",           sub: "Gemini · Groq · HuggingFace", icon: Brain, color: "#a78bfa", glow: "rgba(167,139,250,0.3)" },
  { id: "brevo",     label: "Brevo Emails",          sub: "Welcome · Promo · Report", icon: Mail,   color: "#fbbf24", glow: "rgba(251,191,36,0.3)" },
  { id: "social",    label: "Social Posting",        sub: "Meta · Twitter/X",       icon: Share2,    color: "#f472b6", glow: "rgba(244,114,182,0.3)" },
  { id: "pipeline",  label: "CRM Pipeline Update",  sub: "Score · Stage · Deal",   icon: Zap,       color: "#34d399", glow: "rgba(52,211,153,0.3)" },
  { id: "analytics", label: "Analytics",             sub: "PostHog · Supabase",     icon: BarChart3, color: "#60a5fa", glow: "rgba(96,165,250,0.3)" },
  { id: "ai2",       label: "AI Recommendations",   sub: "Timing · Content · Audience", icon: Sparkles, color: "#c084fc", glow: "rgba(192,132,252,0.3)" },
];

const NODE_COLORS: Record<string, string> = {
  lead: "#60a5fa", hubspot: "#ff7a59", supabase: "#3ecf8e",
  ai: "#a78bfa", brevo: "#fbbf24", social: "#f472b6",
  pipeline: "#34d399", analytics: "#60a5fa", ai2: "#c084fc",
};

// ── Animated Flow Console ─────────────────────────────────────────────────────

function FlowNode({ node, index, active }: { node: typeof PIPELINE_NODES[0]; index: number; active: boolean }) {
  const Icon = node.icon;
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06 }}
      className={cn(
        "relative flex items-center gap-3 rounded-xl border p-3 transition-all duration-500",
        active
          ? "border-white/20 bg-white/[0.06]"
          : "border-white/[0.06] bg-white/[0.02]",
      )}
    >
      {/* Glow when active */}
      {active && (
        <motion.div
          layoutId={`glow-${node.id}`}
          className="absolute inset-0 rounded-xl"
          style={{ background: `radial-gradient(circle at 30% 50%, ${node.glow}, transparent 70%)` }}
        />
      )}

      {/* Step number */}
      <span className="relative z-10 w-5 text-[10px] font-bold tabular-nums text-gray-600">{index + 1}</span>

      {/* Icon */}
      <div
        className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ background: `${node.color}20`, border: `1px solid ${node.color}30` }}
      >
        <Icon className="h-4 w-4" style={{ color: node.color }} />
        {active && (
          <motion.span
            className="absolute inset-0 rounded-xl"
            style={{ border: `1px solid ${node.color}` }}
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        )}
      </div>

      {/* Label */}
      <div className="relative z-10 flex-1 min-w-0">
        <p className="text-xs font-semibold text-white truncate">{node.label}</p>
        <p className="text-[10px] text-gray-500 truncate">{node.sub}</p>
      </div>

      {/* Status dot */}
      <div className={cn("relative z-10 h-2 w-2 rounded-full shrink-0",
        active ? "bg-emerald-400" : "bg-white/10"
      )}>
        {active && (
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ background: "#34d399" }}
            animate={{ scale: [1, 1.8, 1], opacity: [1, 0, 1] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
        )}
      </div>
    </motion.div>
  );
}

type GetToken = () => Promise<string | null>;

function PipelineFlowConsole({ getToken }: { getToken: GetToken }) {
  const [activeNode, setActiveNode] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Rotate active node every 1.8s to simulate data flowing
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setActiveNode((n) => (n + 1) % PIPELINE_NODES.length);
    }, 1800);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const { data: eventsData, refetch } = useQuery({
    queryKey: ["pipeline-events"],
    queryFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API}/crm/pipeline-events?limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return r.json();
    },
    refetchInterval: 8000,
  });

  const events: Array<{ id: string; node: string; action: string; meta: Record<string, string>; ts: string }> =
    eventsData?.events ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {/* Pipeline nodes — 2 col */}
      <div className="lg:col-span-2 space-y-2">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">Pipeline Nodes</p>
          <span className="flex items-center gap-1 text-[10px] text-emerald-400">
            <motion.span className="h-1.5 w-1.5 rounded-full bg-emerald-400"
              animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.2, repeat: Infinity }} />
            Live
          </span>
        </div>
        {PIPELINE_NODES.map((node, i) => (
          <FlowNode key={node.id} node={node} index={i} active={activeNode === i} />
        ))}
      </div>

      {/* SVG flow visualization — 1 col (center) */}
      <div className="lg:col-span-1 flex items-center justify-center">
        <svg width="80" height="100%" viewBox="0 0 80 780" className="h-full max-h-[580px] w-20">
          {/* Vertical spine */}
          <line x1="40" y1="20" x2="40" y2="760" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />

          {/* Animated particle flowing down */}
          {[0, 1, 2].map((offset) => (
            <motion.circle
              key={offset}
              cx={40} r={5}
              fill={PIPELINE_NODES[activeNode]?.color ?? "#34d399"}
              initial={{ cy: 20, opacity: 0 }}
              animate={{ cy: [20, 760], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 3.2,
                delay: offset * 1.05,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          ))}

          {/* Node dots on spine */}
          {PIPELINE_NODES.map((node, i) => {
            const cy = 20 + i * (740 / 8);
            return (
              <g key={node.id}>
                <circle cx={40} cy={cy} r={activeNode === i ? 7 : 4}
                  fill={activeNode === i ? node.color : "rgba(255,255,255,0.12)"}
                  style={{ transition: "all 0.4s ease" }}
                />
                {activeNode === i && (
                  <motion.circle cx={40} cy={cy} r={12} fill="none"
                    stroke={node.color} strokeWidth="1.5" strokeOpacity={0.5}
                    animate={{ r: [8, 14], opacity: [0.8, 0] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Event log — 2 col */}
      <div className="lg:col-span-2 flex flex-col">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">Event Log</p>
          <button onClick={() => refetch()} className="text-gray-500 hover:text-white transition-colors">
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="space-y-2 flex-1 overflow-y-auto max-h-[580px] pr-1 scrollbar-thin">
          {events.map((ev) => {
            const color = NODE_COLORS[ev.node] ?? "#9ca3af";
            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5"
              >
                <div className="flex items-start gap-2">
                  <span
                    className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ background: color, boxShadow: `0 0 6px ${color}` }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white">
                      <span style={{ color }} className="capitalize">{ev.node}</span>
                      {" · "}
                      <span className="text-gray-300">{ev.action.replace(/_/g, " ")}</span>
                    </p>
                    {Object.entries(ev.meta ?? {}).slice(0, 2).map(([k, v]) => (
                      <p key={k} className="text-[10px] text-gray-500 truncate">
                        {k}: <span className="text-gray-400">{String(v)}</span>
                      </p>
                    ))}
                  </div>
                  <span className="text-[9px] text-gray-600 shrink-0">
                    {new Date(ev.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </motion.div>
            );
          })}
          {events.length === 0 && (
            <p className="py-8 text-center text-xs text-gray-600">No events yet — activity will appear here.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Feedback Forms panel ───────────────────────────────────────────────────────

function FeedbackFormsPanel({ getToken }: { getToken: GetToken }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [desc, setDesc] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["feedback-forms"],
    queryFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API}/crm/feedback-forms`, { headers: { Authorization: `Bearer ${token}` } });
      return r.json();
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      const r = await fetch(`${API}/crm/feedback-forms`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title, campaign_source: source, description: desc }),
      });
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feedback-forms"] });
      setTitle(""); setSource(""); setDesc("");
    },
  });

  const copyLink = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const forms: Array<{ id: string; title: string; campaign_source: string; submission_count: number; created_at: string; share_url: string }> =
    data?.forms ?? [];

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* Create form — 2 col */}
      <div className="lg:col-span-2">
        <GlassCard className="p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Plus className="h-4 w-4 text-emerald-400" />
            Create Feedback Form
          </h3>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-gray-500">Form Title</label>
              <input
                value={title} onChange={e => setTitle(e.target.value)}
                placeholder="Summer Glow Campaign"
                className="w-full rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-gray-500">Campaign Source</label>
              <input
                value={source} onChange={e => setSource(e.target.value)}
                placeholder="instagram_ad / twitter_post / direct"
                className="w-full rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-gray-500">Description (optional)</label>
              <textarea
                rows={2} value={desc} onChange={e => setDesc(e.target.value)}
                placeholder="We'd love your feedback!"
                className="w-full resize-none rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
              />
            </div>
            <p className="text-[10px] text-gray-500">
              Fields included: Name, Email, Phone, Where did you find us, Message
            </p>
            <Button
              onClick={() => create.mutate()}
              disabled={!title.trim() || create.isPending}
              className="w-full bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30"
              variant="outline"
            >
              <Send className="mr-1.5 h-4 w-4" />
              {create.isPending ? "Creating…" : "Generate Shareable Link"}
            </Button>
          </div>

          {/* New form link flash */}
          <AnimatePresence>
            {create.data?.share_url && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2"
              >
                <span className="flex-1 truncate text-[11px] text-emerald-300">{create.data.share_url}</span>
                <button onClick={() => copyLink(create.data.share_url, "new")} className="shrink-0 text-emerald-400 hover:text-emerald-300">
                  {copied === "new" ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </GlassCard>

        {/* How to embed */}
        <GlassCard className="mt-4 p-4">
          <p className="mb-2 text-[10px] uppercase tracking-wider text-gray-500">Embed in Posts</p>
          <p className="text-xs text-gray-400 leading-relaxed">
            Copy the shareable link and add it to your Instagram bio, Twitter post, or Facebook caption.
            Every submission is automatically captured as a lead in the CRM pipeline and synced to HubSpot.
          </p>
          <div className="mt-3 space-y-1.5">
            {[
              { p: "Instagram", tip: "Add to bio · Use link-in-bio tools" },
              { p: "Twitter/X", tip: "Paste in tweet · Works with t.co" },
              { p: "Facebook",  tip: "Post comment or caption link" },
            ].map(({ p, tip }) => (
              <div key={p} className="flex items-center gap-2 text-[11px]">
                <ChevronRight className="h-3 w-3 text-emerald-400 shrink-0" />
                <span className="font-medium text-white">{p}</span>
                <span className="text-gray-500">— {tip}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Form list — 3 col */}
      <div className="lg:col-span-3 space-y-3">
        <p className="text-[10px] uppercase tracking-wider text-gray-500">Your Forms ({forms.length})</p>
        {forms.length === 0 && (
          <GlassCard className="py-12 text-center">
            <p className="text-sm text-gray-500">No forms yet — create one on the left.</p>
          </GlassCard>
        )}
        {forms.map((form, i) => (
          <motion.div
            key={form.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <GlassCard className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{form.title}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    Source: <span className="text-gray-400">{form.campaign_source || "direct"}</span>
                    {" · "}
                    <Clock className="inline h-2.5 w-2.5" />
                    {" "}
                    {new Date(form.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xl font-bold tabular-nums text-emerald-300">{form.submission_count ?? 0}</p>
                  <p className="text-[9px] uppercase text-gray-600">submissions</p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <span className="flex-1 truncate rounded-lg bg-white/5 px-2.5 py-1.5 font-mono text-[10px] text-gray-400">
                  {form.share_url}
                </span>
                <button
                  onClick={() => copyLink(form.share_url, form.id)}
                  className={cn("shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-medium transition-colors",
                    copied === form.id
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-white/5 text-gray-400 hover:text-white"
                  )}
                >
                  {copied === form.id ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <a
                  href={form.share_url} target="_blank" rel="noreferrer"
                  className="shrink-0 rounded-lg bg-white/5 px-2.5 py-1.5 text-gray-400 hover:text-white transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ── Lead Kanban ────────────────────────────────────────────────────────────────

function LeadCard({ lead, onOpen }: { lead: Lead; onOpen: (l: Lead) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });
  const style = transform ? { transform: `translate3d(${transform.x}px,${transform.y}px,0)` } : undefined;
  return (
    <div
      ref={setNodeRef} style={style} {...attributes} {...listeners}
      className={cn(
        "cursor-grab rounded-xl glass p-3 transition-all active:cursor-grabbing select-none",
        isDragging ? "opacity-40 scale-95 rotate-1" : "hover:ring-1 hover:ring-white/10",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white", avatarGrad(lead.name))}>
          {initials(lead.name)}
        </div>
        <div className="flex-1 min-w-0">
          <button onClick={(e) => { e.stopPropagation(); onOpen(lead); }} className="text-left w-full">
            <p className="text-sm font-medium leading-tight text-white truncate">{lead.name}</p>
            <p className="text-[11px] text-gray-500 truncate">{lead.email}</p>
          </button>
          <p className="mt-1.5 text-[10px] text-gray-500">via {lead.source}</p>
        </div>
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 text-[11px] font-bold tabular-nums", scoreRing(lead.score))}>
          {lead.score}
        </div>
      </div>
    </div>
  );
}

function Column({ stage, leads, onOpen }: { stage: LeadStage; leads: Lead[]; onOpen: (l: Lead) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const value = leads.reduce((s, l) => s + l.score, 0);
  return (
    <div className="flex w-64 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1", STAGE_COLORS[stage])}>
            {stage}
          </span>
          <span className="text-[10px] text-gray-500">{leads.length}</span>
        </div>
        {leads.length > 0 && <span className="text-[10px] text-gray-600">Σ {value}</span>}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[440px] flex-1 space-y-2 rounded-2xl border border-dashed p-2 transition-all",
          isOver ? `${STAGE_BORDER[stage]} bg-white/[0.03]` : "border-white/[0.06] bg-white/[0.01]",
        )}
      >
        {leads.map((l) => <LeadCard key={l.id} lead={l} onOpen={onOpen} />)}
        {leads.length === 0 && (
          <div className="flex h-20 items-center justify-center text-[11px] text-gray-600">Drop here</div>
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "pipeline", label: "Pipeline",      icon: Users },
  { id: "flow",     label: "Flow Console",  icon: Zap },
  { id: "forms",    label: "Feedback Forms",icon: Mail },
];

function CrmPage() {
  const { getToken, isLoaded } = useAuth();
  const { data, isLoading } = useCrmContacts();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [openLead, setOpenLead] = useState<Lead | null>(null);
  const [tab, setTab] = useState<Tab>("pipeline");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    if (data?.items?.length) setLeads(data.items);
  }, [data]);

  const onDragEnd = (e: DragEndEvent) => {
    const target = e.over?.id as LeadStage | undefined;
    if (!target) return;
    setLeads((prev) => prev.map((l) => (l.id === e.active.id ? { ...l, stage: target } : l)));
  };

  const totalScore = leads.reduce((s, l) => s + l.score, 0);
  const wonLeads   = leads.filter((l) => l.stage === "Won").length;
  const hotLeads   = leads.filter((l) => l.score >= 90).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <WaveOrb className="pointer-events-none absolute right-0 top-0 h-full w-72 opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Pipeline</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">CRM / Leads</h1>
            <p className="mt-1 text-sm text-gray-400">Full pipeline: capture → enrich → email → post → analyze.</p>
          </div>
          <div className="flex gap-2">
            <Button className="glass border-white/10 text-gray-300" variant="outline">
              <Filter className="mr-1.5 h-4 w-4" /> Filter
            </Button>
            <Button className="glass border-white/10 text-amber-300 hover:bg-white/[0.06]" variant="outline">
              <Share2 className="mr-1.5 h-4 w-4" /> Sync HubSpot
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* Summary strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total leads",    value: leads.length.toString(), icon: Users,     color: "text-blue-300 bg-blue-500/10" },
          { label: "Hot leads (90+)", value: hotLeads.toString(),    icon: Star,      color: "text-amber-300 bg-amber-500/10" },
          { label: "Won",            value: wonLeads.toString(),     icon: TrendingUp, color: "text-emerald-300 bg-emerald-500/10" },
        ].map(({ label, value, icon: Icon, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <GlassCard className="flex items-center gap-4 p-4">
              <div className={cn("rounded-xl p-2.5", color)}><Icon className="h-4 w-4" /></div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums text-white">{isLoading ? "—" : value}</p>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 rounded-xl bg-white/[0.03] p-1 ring-1 ring-white/[0.06] w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-all",
              tab === id
                ? "bg-white/10 text-white shadow"
                : "text-gray-500 hover:text-gray-300",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        {tab === "pipeline" && (
          <motion.div key="pipeline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <DndContext sensors={sensors} onDragEnd={onDragEnd}>
              <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
                {STAGES.map((s) => (
                  <Column key={s} stage={s} leads={leads.filter((l) => l.stage === s)} onOpen={setOpenLead} />
                ))}
              </div>
            </DndContext>
          </motion.div>
        )}

        {tab === "flow" && (
          <motion.div key="flow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <GlassCard className="p-5">
              <div className="mb-5 flex items-center gap-2">
                <Zap className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold">Live Pipeline Flow Console</h3>
                <span className="text-[10px] text-gray-500 bg-white/5 rounded-full px-2 py-0.5">9 Stages</span>
              </div>
              {isLoaded && <PipelineFlowConsole getToken={getToken} />}
            </GlassCard>
          </motion.div>
        )}

        {tab === "forms" && (
          <motion.div key="forms" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {isLoaded && <FeedbackFormsPanel getToken={getToken} />}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lead detail sheet */}
      <Sheet open={!!openLead} onOpenChange={(o) => !o && setOpenLead(null)}>
        <SheetContent className="glass-strong border-white/10 sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-3">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white", openLead ? avatarGrad(openLead.name) : "")}>
                {openLead ? initials(openLead.name) : ""}
              </div>
              {openLead?.name}
            </SheetTitle>
          </SheetHeader>
          {openLead && (
            <div className="mt-6 space-y-4 text-sm">
              <GlassCard className="p-4">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Contact</p>
                <p className="flex items-center gap-2 text-gray-200">
                  <Mail className="h-3.5 w-3.5 text-gray-400" /> {openLead.email}
                </p>
              </GlassCard>
              <div className="grid grid-cols-2 gap-3">
                <GlassCard className="p-4 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500">Score</p>
                  <p className={cn("mt-2 text-3xl font-bold tabular-nums", openLead.score >= 90 ? "text-emerald-300" : openLead.score >= 75 ? "text-amber-300" : "text-gray-200")}>
                    {openLead.score}
                  </p>
                </GlassCard>
                <GlassCard className="p-4 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500">Stage</p>
                  <span className={cn("mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ring-1", STAGE_COLORS[openLead.stage])}>
                    {openLead.stage}
                  </span>
                </GlassCard>
              </div>
              <GlassCard className="p-4">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Source campaign</p>
                <p className="text-gray-200">{openLead.source}</p>
              </GlassCard>
              <GlassCard className="p-4">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Lead quality</p>
                <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${openLead.score}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className={cn("h-full rounded-full", openLead.score >= 90 ? "bg-emerald-400" : openLead.score >= 75 ? "bg-amber-400" : "bg-blue-400")}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-gray-600">
                  <span>0</span><span>{openLead.score}/100</span>
                </div>
              </GlassCard>
              <Button className="w-full bg-emerald-gradient text-black hover:opacity-90">
                <Mail className="mr-1.5 h-4 w-4" /> Send follow-up
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
