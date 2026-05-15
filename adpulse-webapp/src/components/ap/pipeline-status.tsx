import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity, X, Database, Cpu, Layers, LayoutTemplate, Sparkles, Send,
  CheckCircle2, Clock, AlertCircle, Loader2, RefreshCw, ChevronRight,
  Zap, Radio,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSystemHealth, usePipelineEvents, usePipelineStatus } from "@/hooks/useApiHooks";

// ── Journey stages ────────────────────────────────────────────────────────────

const STAGES = [
  { id: "ingest",      label: "Knowledge Ingest",   icon: Database,      keywords: ["ingest", "upload", "document"] },
  { id: "process",     label: "Process & Chunk",     icon: Cpu,           keywords: ["process", "chunk", "nlp"] },
  { id: "embed",       label: "Vector Embedding",    icon: Layers,        keywords: ["embed", "vector", "semantic"] },
  { id: "boilerplate", label: "Boilerplate Gen",     icon: LayoutTemplate, keywords: ["boilerplate", "template", "trend"] },
  { id: "generate",    label: "Ad Generation",       icon: Sparkles,      keywords: ["generate", "ad", "creative"] },
  { id: "publish",     label: "Publish",             icon: Send,          keywords: ["publish", "post", "tweet"] },
] as const;

type StageStatus = "done" | "active" | "pending" | "error";

function stageStatusFromEvents(stageId: string, events: any[]): { status: StageStatus; time?: string } {
  if (!events?.length) return { status: "pending" };
  const stage = STAGES.find((s) => s.id === stageId);
  if (!stage) return { status: "pending" };
  const match = events.find((e: any) =>
    stage.keywords.some((kw) =>
      (e.event_type || e.type || "").toLowerCase().includes(kw)
    )
  );
  if (!match) return { status: "pending" };
  const s = (match.status || "").toLowerCase();
  return {
    status: s === "done" || s === "completed" || s === "success" ? "done"
          : s === "failed" || s === "error" ? "error"
          : s === "processing" || s === "running" ? "active"
          : "done",
    time: match.created_at || match.completed_at,
  };
}

// ── Infra status ──────────────────────────────────────────────────────────────

function infraColor(s: string) {
  if (s === "ok" || s === "enabled") return "text-emerald-400";
  if (s === "mocked") return "text-amber-400";
  if (s === "down") return "text-rose-400";
  return "text-gray-500";
}

function infraDot(s: string) {
  if (s === "ok" || s === "enabled") return "bg-emerald-400 animate-pulse";
  if (s === "mocked") return "bg-amber-400";
  if (s === "down") return "bg-rose-500";
  return "bg-gray-600";
}

// ── Animated flow line ────────────────────────────────────────────────────────

function FlowLine({ active }: { active: boolean }) {
  return (
    <div className="relative mx-auto w-px h-8 bg-white/[0.06]">
      {active && (
        <motion.div
          className="absolute top-0 left-0 w-full bg-emerald-400 rounded-full"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "100%", opacity: 1 }}
          transition={{ duration: 0.6 }}
        />
      )}
      {active && (
        <motion.div
          className="absolute w-1.5 h-1.5 rounded-full bg-emerald-300 -left-[2px]"
          animate={{ top: ["0%", "100%"], opacity: [1, 0] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
        />
      )}
    </div>
  );
}

// ── Stage node ────────────────────────────────────────────────────────────────

function StageNode({
  stage, status, time, isLast,
}: {
  stage: typeof STAGES[number];
  status: StageStatus;
  time?: string;
  isLast: boolean;
}) {
  const Icon = stage.icon;
  const colors: Record<StageStatus, string> = {
    done:    "border-emerald-400/60 bg-emerald-500/10 text-emerald-300",
    active:  "border-[#1d9bf0]/60 bg-[#1d9bf0]/10 text-[#1d9bf0] animate-pulse",
    pending: "border-white/10 bg-white/[0.02] text-gray-600",
    error:   "border-rose-500/60 bg-rose-500/10 text-rose-400",
  };
  const StatusIcon = status === "done" ? CheckCircle2
    : status === "error" ? AlertCircle
    : status === "active" ? Loader2
    : Clock;

  return (
    <div className="flex flex-col items-center">
      <div className={cn("flex items-center gap-3 w-full rounded-xl border p-3 transition-all", colors[status])}>
        <div className={cn("rounded-lg p-2 shrink-0", colors[status].split(" ").slice(0,2).join(" "))}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">{stage.label}</p>
          {time && (
            <p className="text-[10px] text-gray-600 truncate">
              {new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </div>
        <StatusIcon className={cn("h-3.5 w-3.5 shrink-0", status === "active" && "animate-spin")} />
      </div>
      {!isLast && <FlowLine active={status === "done" || status === "active"} />}
    </div>
  );
}

// ── Recent events ─────────────────────────────────────────────────────────────

function EventItem({ event }: { event: any }) {
  const type = event.event_type || event.type || "event";
  const status = event.status || "unknown";
  return (
    <div className="flex items-start gap-2 py-2 border-b border-white/[0.04] last:border-0">
      <div className={cn("mt-0.5 h-1.5 w-1.5 rounded-full shrink-0",
        status === "done" || status === "completed" ? "bg-emerald-400"
        : status === "failed" || status === "error" ? "bg-rose-400"
        : "bg-amber-400 animate-pulse"
      )} />
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-gray-300 truncate capitalize">{type.replace(/_/g, " ")}</p>
        {event.created_at && (
          <p className="text-[10px] text-gray-600">
            {new Date(event.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          </p>
        )}
      </div>
      <span className={cn("text-[9px] font-bold uppercase rounded-full px-1.5 py-0.5",
        status === "done" || status === "completed" ? "bg-emerald-500/10 text-emerald-400"
        : status === "failed" ? "bg-rose-500/10 text-rose-400"
        : "bg-amber-500/10 text-amber-400"
      )}>{status}</span>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export function PipelineStatus() {
  const [open, setOpen] = useState(false);
  const { data: health } = useSystemHealth();
  const { data: eventsData, refetch: refetchEvents } = usePipelineEvents();
  const { data: pipelineData } = usePipelineStatus();

  const events: any[] = useMemo(() => eventsData?.items ?? [], [eventsData]);

  const stageStatuses = useMemo(() =>
    STAGES.map((s) => ({ ...s, ...stageStatusFromEvents(s.id, events) })),
    [events]
  );

  const doneCount = stageStatuses.filter((s) => s.status === "done").length;
  const hasActive  = stageStatuses.some((s) => s.status === "active");
  const hasError   = stageStatuses.some((s) => s.status === "error");

  const overallColor = hasError ? "text-rose-400" : hasActive ? "text-[#1d9bf0]" : doneCount > 0 ? "text-emerald-400" : "text-gray-500";

  const kafka   = pipelineData?.kafka;
  const airflow = pipelineData?.airflow;

  return (
    <>
      {/* Toggle button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "fixed right-4 bottom-20 z-40 flex h-12 w-12 items-center justify-center rounded-2xl glass shadow-2xl transition-all ring-1",
          open ? "ring-emerald-400/50 bg-emerald-500/10" : "ring-white/10 hover:ring-white/20",
        )}
        title="Pipeline Status"
      >
        <Activity className={cn("h-5 w-5", overallColor)} />
        {(hasActive || doneCount > 0) && (
          <span className={cn("absolute -top-1 -right-1 h-3 w-3 rounded-full ring-2 ring-background",
            hasError ? "bg-rose-400" : hasActive ? "bg-[#1d9bf0] animate-pulse" : "bg-emerald-400"
          )} />
        )}
      </motion.button>

      {/* Slide-in panel */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed right-0 top-0 z-50 h-full w-80 border-l border-white/[0.06] bg-background/95 backdrop-blur-2xl flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-emerald-500/15 p-1.5">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Pipeline Status</p>
                    <p className="text-[10px] text-gray-500">{doneCount}/{STAGES.length} stages complete</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => refetchEvents()} className="rounded-lg p-1.5 text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4 space-y-5">
                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gray-500 uppercase tracking-wider font-medium">User Journey Progress</span>
                    <span className={cn("font-bold", overallColor)}>{Math.round((doneCount / STAGES.length) * 100)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.04]">
                    <motion.div
                      className={cn("h-full rounded-full", hasError ? "bg-rose-500" : "bg-emerald-gradient")}
                      initial={{ width: 0 }}
                      animate={{ width: `${(doneCount / STAGES.length) * 100}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                </div>

                {/* Journey graph */}
                <div className="space-y-0">
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-3">Journey Graph</p>
                  {stageStatuses.map((stage, i) => (
                    <StageNode
                      key={stage.id}
                      stage={stage}
                      status={stage.status}
                      time={stage.time}
                      isLast={i === STAGES.length - 1}
                    />
                  ))}
                </div>

                {/* AI explanation */}
                {doneCount === 0 && !hasActive && (
                  <div className="rounded-xl bg-emerald-500/5 border border-emerald-400/15 p-3">
                    <p className="text-[11px] text-emerald-300/80 leading-relaxed">
                      <Sparkles className="h-3 w-3 inline mr-1" />
                      <strong>Getting started:</strong> Upload a document to the Knowledge Base to begin your AI pipeline. Each stage unlocks the next.
                    </p>
                  </div>
                )}
                {hasActive && (
                  <div className="rounded-xl bg-[#1d9bf0]/5 border border-[#1d9bf0]/20 p-3">
                    <p className="text-[11px] text-[#1d9bf0]/80 leading-relaxed">
                      <Loader2 className="h-3 w-3 inline mr-1 animate-spin" />
                      Pipeline is actively processing. AI is working on your content — this usually takes 30–120 seconds.
                    </p>
                  </div>
                )}
                {doneCount === STAGES.length && (
                  <div className="rounded-xl bg-emerald-500/5 border border-emerald-400/20 p-3">
                    <p className="text-[11px] text-emerald-300 leading-relaxed">
                      <CheckCircle2 className="h-3 w-3 inline mr-1" />
                      All stages complete! Your knowledge base is indexed, boilerplates are ready, and you can generate and publish ads.
                    </p>
                  </div>
                )}

                {/* Infrastructure */}
                <div>
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Infrastructure</p>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] divide-y divide-white/[0.04]">
                    {Object.entries(health?.services ?? {}).map(([svc, status]) => (
                      <div key={svc} className="flex items-center justify-between px-3 py-2">
                        <span className="text-xs text-gray-400 capitalize">{svc}</span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn("h-1.5 w-1.5 rounded-full", infraDot(status as string))} />
                          <span className={cn("text-[10px] font-medium capitalize", infraColor(status as string))}>{status as string}</span>
                        </div>
                      </div>
                    ))}
                    {kafka && (
                      <div className="flex items-center justify-between px-3 py-2">
                        <span className="text-xs text-gray-400">Kafka</span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn("h-1.5 w-1.5 rounded-full", kafka.connected ? "bg-emerald-400 animate-pulse" : "bg-rose-500")} />
                          <span className={cn("text-[10px] font-medium", kafka.connected ? "text-emerald-400" : "text-rose-400")}>
                            {kafka.connected ? "connected" : "offline"}
                          </span>
                        </div>
                      </div>
                    )}
                    {airflow && (
                      <div className="flex items-center justify-between px-3 py-2">
                        <span className="text-xs text-gray-400">Airflow</span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn("h-1.5 w-1.5 rounded-full", airflow.connected ? "bg-emerald-400 animate-pulse" : "bg-rose-500")} />
                          <span className={cn("text-[10px] font-medium", airflow.connected ? "text-emerald-400" : "text-rose-400")}>
                            {airflow.connected ? "connected" : "offline"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Kafka event ticker */}
                {kafka?.connected && (
                  <div className="rounded-xl border border-[#1d9bf0]/15 bg-[#1d9bf0]/5 p-3 flex items-center gap-2">
                    <Radio className="h-3 w-3 text-[#1d9bf0] animate-pulse shrink-0" />
                    <p className="text-[11px] text-gray-400">Kafka broker live — events streaming on <span className="text-[#1d9bf0] font-mono">ingestion.events</span> & <span className="text-[#1d9bf0] font-mono">campaign.events</span></p>
                  </div>
                )}

                {/* Recent events */}
                {events.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Recent Events</p>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3">
                      {events.slice(0, 8).map((e: any, i: number) => (
                        <EventItem key={e.id ?? i} event={e} />
                      ))}
                    </div>
                  </div>
                )}

                {events.length === 0 && (
                  <div className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 text-center">
                    <Zap className="h-5 w-5 text-gray-700 mx-auto mb-2" />
                    <p className="text-xs text-gray-600">No pipeline events yet.</p>
                    <p className="text-[10px] text-gray-700 mt-1">Start by uploading a document to the Knowledge Base.</p>
                    <a href="/dashboard/ingestion" className="mt-2 inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 transition-colors">
                      Go to Knowledge Base <ChevronRight className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
