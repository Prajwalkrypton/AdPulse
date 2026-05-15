import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitBranch, X, RefreshCw, ExternalLink, Radio, Database, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useJourneyEvents, usePipelineStatus } from "@/hooks/useApiHooks";

// ── Lane config ───────────────────────────────────────────────────────────────

const LANES = [
  { id: "knowledge",  label: "Knowledge", color: "#a855f7" },
  { id: "campaign",   label: "Campaign",  color: "#3b82f6" },
  { id: "generation", label: "Generate",  color: "#10b981" },
  { id: "social",     label: "Social",    color: "#1d9bf0" },
] as const;

type LaneId = typeof LANES[number]["id"];

// ── SVG layout ────────────────────────────────────────────────────────────────

const SVG_W    = 364;
const LEFT_PAD = 44;          // timestamp column
const LANE_W   = (SVG_W - LEFT_PAD) / 4;  // 80px per lane
const NW       = 66;          // node card width
const NH       = 32;          // node card height
const ROW_H    = 78;
const PAD_TOP  = 32;

function lx(lane: string): number {
  const i = LANES.findIndex((l) => l.id === lane);
  return LEFT_PAD + (i < 0 ? 0 : i) * LANE_W + LANE_W / 2;
}
function ly(idx: number): number { return PAD_TOP + (idx + 0.5) * ROW_H; }
function lc(lane: string): string { return LANES.find((l) => l.id === lane)?.color ?? "#6b7280"; }
function sc(status: string, lane: string): string {
  if (status === "error" || status === "failed") return "#ef4444";
  if (status === "active" || status === "running") return "#f59e0b";
  return lc(lane);
}
function fmtTime(iso: string): string {
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
  catch { return ""; }
}
function trunc(s: string, n = 13): string { return s.length > n ? s.slice(0, n) + "…" : s; }
function bezier(x1: number, y1: number, x2: number, y2: number): string {
  const my = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface JEvent {
  id: string;
  event_type: string;
  label: string;
  lane: LaneId;
  status: string;
  page: string;
  created_at: string;
  source?: string;
  parent_ids?: string[];
}

// ── Animated edge ─────────────────────────────────────────────────────────────

function Edge({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: string }) {
  const d = bezier(x1, y1, x2, y2);
  return (
    <g>
      {/* Glow blur */}
      <path d={d} stroke={color} strokeWidth={5} fill="none" opacity={0.05} />
      {/* Base line */}
      <path d={d} stroke={color} strokeWidth={1} fill="none" opacity={0.18} />
      {/* Flowing dashes — animated via injected @keyframes */}
      <path d={d} stroke={color} strokeWidth={1.5} fill="none" strokeDasharray="5 5" opacity={0.7} className="ap-flow" />
      {/* Moving particle along path */}
      <circle r="2.5" fill={color} opacity={0.9}>
        <animateMotion dur="2s" repeatCount="indefinite" path={d} />
      </circle>
      {/* Arrowhead at destination */}
      <path d={d} stroke={color} strokeWidth={1} fill="none" markerEnd={`url(#ap-arr-${color.slice(1)})`} opacity={0.5} />
    </g>
  );
}

// ── Node card ─────────────────────────────────────────────────────────────────

function Node({ event, x, y, sel, onClick }: { event: JEvent; x: number; y: number; sel: boolean; onClick: () => void }) {
  const color = lc(event.lane);
  const fill  = sc(event.status, event.lane);
  const nx = x - NW / 2;
  const ny = y - NH / 2;
  const done   = event.status === "done" || event.status === "completed";
  const active = event.status === "active" || event.status === "running";

  return (
    <g style={{ cursor: "pointer" }} onClick={onClick}>
      {/* Selection glow */}
      {sel && <rect x={nx - 4} y={ny - 4} width={NW + 8} height={NH + 8} rx={9} fill={color} opacity={0.14} />}

      {/* Active pulse */}
      {active && (
        <rect x={nx - 1} y={ny - 1} width={NW + 2} height={NH + 2} rx={8} fill="none" stroke={fill} strokeWidth={1.2} opacity={0.45}>
          <animate attributeName="opacity" values="0.45;0.1;0.45" dur="1.4s" repeatCount="indefinite" />
        </rect>
      )}

      {/* Card body */}
      <rect x={nx} y={ny} width={NW} height={NH} rx={7} fill={sel ? color : `${color}18`} stroke={fill} strokeWidth={sel ? 1.5 : 0.8} />

      {/* Left accent bar */}
      <rect x={nx} y={ny + 1} width={3} height={NH - 2} rx={2} fill={color} />

      {/* Label */}
      <text x={nx + 9} y={y - 3} fontSize={9} fontWeight={700} fill={sel ? "#fff" : color} dominantBaseline="middle">
        {trunc(event.label)}
      </text>

      {/* Sub-label: source */}
      <text x={nx + 9} y={y + 9} fontSize={7.5} fill={sel ? "#ffffff88" : "#6b7280"} dominantBaseline="middle">
        {trunc(event.source ?? event.event_type.replace(/_/g, " "), 15)}
      </text>

      {/* Status dot */}
      <circle cx={nx + NW - 9} cy={y} r={3.5} fill={fill} opacity={0.85} />
      {done && <circle cx={nx + NW - 9} cy={y} r={1.5} fill="white" opacity={0.9} />}
    </g>
  );
}

// ── Graph SVG ─────────────────────────────────────────────────────────────────

function Graph({ events, sel, onSel }: { events: JEvent[]; sel: JEvent | null; onSel: (e: JEvent | null) => void }) {
  const svgH = PAD_TOP + events.length * ROW_H + 24;

  const idxMap = useMemo(() => {
    const m: Record<string, number> = {};
    events.forEach((e, i) => { m[e.id] = i; });
    return m;
  }, [events]);

  // Unique hex colors for arrow markers (no # in id)
  const markerColors = LANES.map((l) => l.color.slice(1));

  return (
    <svg width="100%" viewBox={`0 0 ${SVG_W} ${svgH}`} style={{ overflow: "visible" }}>
      <defs>
        {/* Flowing dash animation */}
        <style>{`
          @keyframes ap-dash{from{stroke-dashoffset:10}to{stroke-dashoffset:0}}
          .ap-flow{animation:ap-dash 1.3s linear infinite}
        `}</style>

        {/* Arrowhead markers per lane color */}
        {markerColors.map((hex) => (
          <marker key={hex} id={`ap-arr-${hex}`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill={`#${hex}`} opacity={0.65} />
          </marker>
        ))}
      </defs>

      {/* Lane tracks + headers */}
      {LANES.map((lane) => {
        const x = lx(lane.id);
        return (
          <g key={lane.id}>
            <text x={x} y={16} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={lane.color} opacity={0.65} letterSpacing={0.8}>
              {lane.label.toUpperCase()}
            </text>
            <line x1={x} y1={PAD_TOP} x2={x} y2={svgH - 8} stroke={lane.color} strokeWidth={1} strokeOpacity={0.07} strokeDasharray="3 8" />
          </g>
        );
      })}

      {/* Edges — drawn under nodes */}
      {events.map((event, i) => {
        if (!event.parent_ids?.length) return null;
        const cx = lx(event.lane);
        const cy = ly(i);
        return event.parent_ids.map((pid) => {
          const pi = idxMap[pid];
          if (pi === undefined) return null;
          const p = events[pi];
          return (
            <Edge
              key={`${event.id}-${pid}`}
              x1={lx(p.lane)} y1={ly(pi) + NH / 2}
              x2={cx}         y2={cy - NH / 2}
              color={lc(event.lane)}
            />
          );
        });
      })}

      {/* Nodes + timestamps — drawn over edges */}
      {events.map((event, i) => {
        const x = lx(event.lane);
        const y = ly(i);
        return (
          <g key={event.id}>
            <text
              x={LEFT_PAD - 5} y={y}
              textAnchor="end" dominantBaseline="middle"
              fontSize={8} fill={sel?.id === event.id ? lc(event.lane) : "#4b5563"}
              fontFamily="monospace"
            >
              {fmtTime(event.created_at)}
            </text>
            <Node
              event={event} x={x} y={y}
              sel={sel?.id === event.id}
              onClick={() => onSel(sel?.id === event.id ? null : event)}
            />
          </g>
        );
      })}
    </svg>
  );
}

// ── Event detail card ─────────────────────────────────────────────────────────

function Detail({ event, onClose }: { event: JEvent; onClose: () => void }) {
  const color = lc(event.lane);
  const label = LANES.find((l) => l.id === event.lane)?.label ?? event.lane;
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      className="mx-3 mb-2 rounded-xl border p-3 text-xs"
      style={{ borderColor: `${color}35`, backgroundColor: `${color}0e` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-foreground truncate">{event.label}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">
            {event.event_type.replace(/_/g, " ")} · {event.source ?? "api"}
          </p>
        </div>
        <button onClick={onClose} className="shrink-0 text-muted-foreground hover:text-foreground">
          <X className="h-3 w-3" />
        </button>
      </div>
      <div className="flex gap-2 mt-2 items-center flex-wrap">
        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full" style={{ backgroundColor: `${color}25`, color }}>
          {label}
        </span>
        <span className="text-[9px] text-muted-foreground">
          {new Date(event.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
      <button
        onClick={() => { window.location.href = event.page; }}
        className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium border border-white/10 hover:bg-white/5 transition-colors"
        style={{ color, fontSize: 11 }}
      >
        <ExternalLink className="h-3 w-3" /> Open {label} page
      </button>
    </motion.div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export function JourneyGraph() {
  const [open, setOpen]     = useState(false);
  const [filter, setFilter] = useState<LaneId | "all">("all");
  const [sel, setSel]       = useState<JEvent | null>(null);

  const { data: jData, refetch, isFetching } = useJourneyEvents();
  const { data: pData }                       = usePipelineStatus();

  const all = useMemo<JEvent[]>(() =>
    [...(jData?.events ?? [])].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "")),
    [jData]
  );

  const events = useMemo<JEvent[]>(() =>
    filter === "all" ? all : all.filter((e) => e.lane === filter),
    [all, filter]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { knowledge: 0, campaign: 0, generation: 0, social: 0 };
    all.forEach((e) => { if (c[e.lane] !== undefined) c[e.lane]++; });
    return c;
  }, [all]);

  const kafka   = pData?.kafka;
  const airflow = pData?.airflow;

  const tabs = [
    { id: "all" as const, label: "All", color: "#e5e7eb", count: all.length },
    ...LANES.map((l) => ({ id: l.id, label: l.label, color: l.color, count: counts[l.id] ?? 0 })),
  ];

  return (
    <>
      {/* Floating button — sits above pipeline-status button at bottom-20 */}
      <motion.button
        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
        onClick={() => { setOpen((v) => !v); setSel(null); }}
        className={cn(
          "fixed right-4 bottom-36 z-40 flex h-12 w-12 items-center justify-center rounded-2xl glass shadow-2xl transition-all ring-1",
          open ? "ring-purple-400/50 bg-purple-500/10" : "ring-white/10 hover:ring-white/20",
        )}
        title="Journey Graph"
      >
        <GitBranch className={cn("h-5 w-5", open ? "text-purple-400" : "text-gray-400")} />
        {all.length > 0 && !open && (
          <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-purple-400 ring-2 ring-background" />
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed right-0 top-0 z-50 h-full w-96 border-l border-white/[0.06] bg-background/95 backdrop-blur-2xl flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-purple-500/15 p-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">Journey Graph</p>
                    <p className="text-[10px] text-muted-foreground">
                      {all.length} events · {Object.values(counts).filter(Boolean).length} active lanes
                    </p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => refetch()} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">
                    <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
                  </button>
                  <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Filter tabs */}
              <div className="flex gap-1 px-3 pt-2.5 pb-2 shrink-0 overflow-x-auto scrollbar-none">
                {tabs.map((t) => {
                  const active = filter === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => { setFilter(t.id as any); setSel(null); }}
                      className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all"
                      style={{
                        backgroundColor: active ? `${t.color}22` : undefined,
                        color: active ? t.color : "#6b7280",
                        outline: active ? `1px solid ${t.color}40` : undefined,
                      }}
                    >
                      {t.label} <span className="opacity-50">{t.count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected detail */}
              <AnimatePresence>
                {sel && <Detail key={sel.id} event={sel} onClose={() => setSel(null)} />}
              </AnimatePresence>

              {/* Graph */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin px-2 pb-4">
                {events.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 gap-3 text-center px-6">
                    <div className="rounded-2xl bg-purple-500/10 p-4">
                      <GitBranch className="h-7 w-7 text-purple-400/50" />
                    </div>
                    <p className="text-xs font-medium text-foreground">No events yet</p>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      Upload a document to Knowledge Base to start your pipeline journey.
                    </p>
                    <button
                      onClick={() => { window.location.href = "/dashboard/ingestion"; }}
                      className="flex items-center gap-1.5 rounded-full bg-purple-500/15 px-3 py-1.5 text-[11px] font-medium text-purple-400 hover:bg-purple-500/25 transition-colors"
                    >
                      <Database className="h-3 w-3" /> Knowledge Base
                    </button>
                  </div>
                ) : (
                  <Graph events={events} sel={sel} onSel={setSel} />
                )}
              </div>

              {/* Footer */}
              <div className="shrink-0 border-t border-white/[0.06] px-4 py-2.5 space-y-2">
                <div className="flex items-center gap-4 flex-wrap">
                  {kafka && (
                    <div className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", kafka.connected ? "bg-emerald-400 animate-pulse" : "bg-rose-500")} />
                      <span className={cn("text-[10px] font-medium", kafka.connected ? "text-emerald-400" : "text-muted-foreground")}>
                        Kafka {kafka.connected ? "live" : "offline"}
                      </span>
                    </div>
                  )}
                  {airflow && (
                    <div className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", airflow.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-500")} />
                      <span className={cn("text-[10px] font-medium", airflow.connected ? "text-emerald-400" : "text-amber-500/70")}>
                        Airflow {airflow.connected ? "live" : "offline"}
                      </span>
                    </div>
                  )}
                  {airflow && !airflow.connected && (
                    <span className="text-[9px] text-amber-500/60 flex items-center gap-0.5">
                      <AlertTriangle className="h-2.5 w-2.5" /> docker compose up
                    </span>
                  )}
                  <span className="text-[9px] text-muted-foreground ml-auto">30s refresh</span>
                </div>
                {kafka?.connected && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/5 border border-emerald-400/10 px-2.5 py-1.5">
                    <Radio className="h-2.5 w-2.5 text-emerald-400 animate-pulse shrink-0" />
                    <p className="text-[10px] text-muted-foreground">
                      <span className="font-mono text-emerald-400">ingestion.events</span>
                      {" · "}
                      <span className="font-mono text-emerald-400">campaign.events</span>
                    </p>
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
