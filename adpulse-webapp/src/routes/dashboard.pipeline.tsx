import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Activity, Database, Zap, Brain, RefreshCw, CheckCircle2, AlertTriangle, XCircle, Clock } from "lucide-react";
import { GlassCard } from "@/components/ap/glass-card";
import { AIChip } from "@/components/ap/three-scenes";
import { StatusBadge } from "@/components/ap/status-badge";
import { usePipelines } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/pipeline")({
  head: () => ({ meta: [{ title: "Pipeline — AdPulse" }] }),
  component: PipelinePage,
});

const ICONS = {
  "Data Sync":     Database,
  "Kafka Events":  Zap,
  "Model Training": Brain,
  "Active Jobs":   Activity,
} as Record<string, typeof Database>;

type PipelineCard = { name: string; status: string; detail: string; metric: string };

function normalizePipelineHealth(data: any): PipelineCard[] {
  const raw = data?.health;
  if (!Array.isArray(raw) || raw.length === 0) return [];
  return raw.map((item: any) => {
    if (item?.name && item?.metric) return { name: item.name, status: item.status ?? "healthy", detail: item.detail ?? "No details", metric: item.metric };
    return {
      name:   item?.event_type ?? "Pipeline",
      status: item?.status     ?? "healthy",
      detail: item?.last_run   ? `Last run ${item.last_run}` : "No recent run",
      metric: item?.status ? String(item.status).toUpperCase() : "N/A",
    };
  });
}

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle2; color: string; bg: string }> = {
  healthy:  { icon: CheckCircle2,   color: "text-emerald-300", bg: "bg-emerald-500/10" },
  warning:  { icon: AlertTriangle,  color: "text-amber-300",   bg: "bg-amber-500/10"   },
  error:    { icon: XCircle,        color: "text-rose-300",    bg: "bg-rose-500/10"    },
  Draft:    { icon: Clock,          color: "text-gray-400",    bg: "bg-white/5"        },
};

function ConnectivityCard({ label, connected, bootstrap, baseUrl }: { label: string; connected: boolean | undefined; bootstrap?: string; baseUrl?: string }) {
  const known = typeof connected === "boolean";
  const ok    = connected === true;

  return (
    <GlassCard className={cn("p-5 ring-1 transition-all", ok ? "ring-emerald-400/20" : known ? "ring-rose-400/20" : "ring-white/5")}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs uppercase tracking-wider text-gray-500">{label}</p>
        <StatusBadge status={!known ? "Draft" : ok ? "healthy" : "warning"} />
      </div>
      <div className="flex items-center gap-2 mb-2">
        <span className={cn("h-2.5 w-2.5 rounded-full", ok ? "bg-emerald-400 animate-pulse" : known ? "bg-rose-400" : "bg-gray-600")} />
        <p className="text-sm font-medium text-white">{!known ? "Unknown" : ok ? "Connected" : "Disconnected"}</p>
      </div>
      <p className="text-xs text-gray-500">{!known ? "Start infra services to check connectivity." : ok ? "Backend can reach the service broker." : `Cannot reach: ${bootstrap || baseUrl || "not configured"}`}</p>
    </GlassCard>
  );
}

function PipelinePage() {
  const { data, isLoading, refetch } = usePipelines();
  const pipelineHealth = normalizePipelineHealth(data);
  const pipelineEvents = data?.events ?? [];
  const kafkaConnected   = data?.kafka?.connected;
  const airflowConnected = data?.airflow?.connected;

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <AIChip className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-80" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Infrastructure</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Pipeline</h1>
            <p className="mt-1 text-sm text-gray-400">System health for ingestion, events, and model lifecycle.</p>
          </div>
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 rounded-xl glass px-3 py-2 text-xs text-gray-400 hover:text-white transition-colors shrink-0"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
            Refresh
          </button>
        </div>
      </GlassCard>

      {/* Health cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading && [...Array(4)].map((_, i) => (
          <GlassCard key={i} className="p-5">
            <div className="h-10 w-10 animate-pulse rounded-xl bg-white/5" />
            <div className="mt-4 h-4 w-24 animate-pulse rounded-lg bg-white/5" />
            <div className="mt-2 h-8 w-16 animate-pulse rounded-lg bg-white/5" />
          </GlassCard>
        ))}
        {pipelineHealth.length === 0 && !isLoading && (
          <GlassCard className="p-5 sm:col-span-2 xl:col-span-4 flex flex-col items-center gap-3 py-10 text-center">
            <Activity className="h-8 w-8 text-gray-600" />
            <p className="text-sm text-gray-400">No pipeline health data yet.</p>
            <p className="text-xs text-gray-600">Start the infra services (Redis, Kafka, Airflow) and retry.</p>
            <button onClick={() => refetch()} className="mt-2 rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors">
              <RefreshCw className="mr-1.5 inline h-3 w-3" /> Retry
            </button>
          </GlassCard>
        )}
        {pipelineHealth.map((p, i) => {
          const Icon    = ICONS[p.name] ?? Activity;
          const cfg     = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.Draft;
          const SIcon   = cfg.icon;
          return (
            <motion.div key={p.name} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <GlassCard className="p-5 hover:ring-1 hover:ring-white/10 transition-all">
                <div className="flex items-start justify-between">
                  <div className="rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/5">
                    <Icon className="h-4 w-4 text-gray-300" />
                  </div>
                  <div className={cn("rounded-full p-1", cfg.bg)}>
                    <SIcon className={cn("h-3.5 w-3.5", cfg.color)} />
                  </div>
                </div>
                <p className="mt-4 text-[10px] uppercase tracking-wider text-gray-500">{p.name}</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-gradient">{p.metric}</p>
                <p className="mt-1 text-xs text-gray-400">{p.detail}</p>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>

      {/* Connectivity */}
      <div className="grid gap-4 md:grid-cols-2">
        <ConnectivityCard
          label="Kafka Connectivity"
          connected={kafkaConnected}
          bootstrap={data?.kafka?.bootstrap_servers}
        />
        <ConnectivityCard
          label="Airflow Connectivity"
          connected={airflowConnected}
          baseUrl={data?.airflow?.base_url}
        />
      </div>

      {/* Kafka topics */}
      <GlassCard className="p-5">
        <h3 className="mb-4 text-sm font-semibold">Kafka Topics</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { name: "engagement.raw",       desc: "Raw social metrics", partitions: 3 },
            { name: "engagement.processed", desc: "Normalized features", partitions: 3 },
            { name: "campaign.events",      desc: "Campaign lifecycle", partitions: 3 },
            { name: "model.triggers",       desc: "ML retraining signals", partitions: 1 },
            { name: "ad.generation",        desc: "Ad generation queue", partitions: 3 },
            { name: "crm.sync",             desc: "HubSpot CRM sync", partitions: 1 },
            { name: "ingestion.events",     desc: "KB ingestion lifecycle", partitions: 2 },
          ].map((t) => (
            <div key={t.name} className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
              <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs text-white truncate">{t.name}</p>
                <p className="text-[10px] text-gray-500">{t.desc} · {t.partitions}p</p>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Event log */}
      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-3">
          <h3 className="text-sm font-semibold">Event Log</h3>
          <span className="text-[10px] uppercase tracking-wider text-gray-500">Latest {pipelineEvents.length} events</span>
        </div>
        <div className="grid grid-cols-[80px_1fr_100px_100px] gap-3 border-b border-white/5 bg-white/[0.01] px-5 py-2.5 text-[10px] font-medium uppercase tracking-wider text-gray-500">
          <span>Type</span><span>Message</span><span>Status</span><span>Time</span>
        </div>
        {pipelineEvents.map((e: any) => (
          <div key={e.id} className="grid grid-cols-[80px_1fr_100px_100px] items-center gap-3 border-b border-white/[0.04] px-5 py-3 text-sm last:border-0 hover:bg-white/[0.01] transition-colors">
            <span className="font-mono text-[11px] uppercase text-gray-400">{e.type}</span>
            <span className="text-gray-200 text-xs">{e.message}</span>
            <span><StatusBadge status={e.status} /></span>
            <span className="text-xs text-gray-500">{e.time}</span>
          </div>
        ))}
        {!isLoading && pipelineEvents.length === 0 && (
          <div className="flex items-center gap-2 px-5 py-6 text-sm text-gray-500">
            <Clock className="h-4 w-4" /> No pipeline events yet — events appear here as the system processes jobs.
          </div>
        )}
      </GlassCard>
    </div>
  );
}
