import { createFileRoute } from "@tanstack/react-router";
import { Activity, Database, Zap, Brain } from "lucide-react";
import { GlassCard } from "@/components/ap/glass-card";
import { StatusBadge } from "@/components/ap/status-badge";
import { usePipelines } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/pipeline")({
  head: () => ({ meta: [{ title: "Pipeline — AdPulse" }] }),
  component: PipelinePage,
});

const ICONS = { "Data Sync": Database, "Kafka Events": Zap, "Model Training": Brain, "Active Jobs": Activity } as Record<string, typeof Database>;

type PipelineCard = { name: string; status: string; detail: string; metric: string };

function normalizePipelineHealth(data: any): PipelineCard[] {
  const raw = data?.health;
  if (!Array.isArray(raw) || raw.length === 0) return [];

  // Supports both mock payload shape and live summary shape from backend.
  return raw.map((item: any) => {
    if (item?.name && item?.metric) {
      return {
        name: item.name,
        status: item.status ?? "healthy",
        detail: item.detail ?? "No details available",
        metric: item.metric,
      };
    }
    return {
      name: item?.event_type ?? "Pipeline",
      status: item?.status ?? "healthy",
      detail: item?.last_run ? `Last run ${item.last_run}` : "No recent run",
      metric: item?.status ? String(item.status).toUpperCase() : "N/A",
    };
  });
}

function PipelinePage() {
  const { data, isLoading } = usePipelines();
  const pipelineHealth = normalizePipelineHealth(data);
  const pipelineEvents = data?.events ?? [];
  const kafkaConnected = data?.kafka?.connected;
  const airflowConnected = data?.airflow?.connected;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
        <p className="text-sm text-gray-400">System health for ingestion, events, and model lifecycle.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!isLoading && pipelineHealth.length === 0 && (
          <GlassCard className="p-5 sm:col-span-2 xl:col-span-4">
            <p className="text-sm text-gray-300">No pipeline health data yet. Start infra services and retry.</p>
          </GlassCard>
        )}
        {pipelineHealth.map((p) => {
          const Icon = ICONS[p.name] ?? Activity;
          return (
            <GlassCard key={p.name} className="p-5">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-white/[0.04] p-2 ring-1 ring-white/5">
                  <Icon className="h-4 w-4 text-gray-300" />
                </div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-4 text-xs uppercase tracking-wider text-gray-500">{p.name}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-gradient">{p.metric}</p>
              <p className="mt-1 text-xs text-gray-400">{p.detail}</p>
            </GlassCard>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-gray-500">Kafka Connectivity</p>
            <StatusBadge status={typeof kafkaConnected === "boolean" ? (kafkaConnected ? "healthy" : "warning") : "Draft"} />
          </div>
          <p className="mt-2 text-sm text-gray-300">
            {typeof kafkaConnected === "boolean"
              ? kafkaConnected
                ? "Backend can reach Kafka broker."
                : `Backend cannot reach Kafka (${data?.kafka?.bootstrap_servers ?? "not configured"}).`
              : "Connectivity data unavailable in this mode."}
          </p>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-gray-500">Airflow Connectivity</p>
            <StatusBadge status={typeof airflowConnected === "boolean" ? (airflowConnected ? "healthy" : "warning") : "Draft"} />
          </div>
          <p className="mt-2 text-sm text-gray-300">
            {typeof airflowConnected === "boolean"
              ? airflowConnected
                ? "Backend can reach Airflow health endpoint."
                : `Backend cannot reach Airflow (${data?.airflow?.base_url ?? "not configured"}).`
              : "Connectivity data unavailable in this mode."}
          </p>
        </GlassCard>
      </div>

      <GlassCard hover={false} className="overflow-hidden p-0">
        <div className="border-b border-white/5 px-5 py-3">
          <h3 className="text-sm font-semibold">Event Log</h3>
        </div>
        <div className="grid grid-cols-[80px_1fr_100px_100px] gap-3 border-b border-white/5 px-5 py-2.5 text-[10px] font-medium uppercase tracking-wider text-gray-500">
          <span>Type</span><span>Message</span><span>Status</span><span>Time</span>
        </div>
        {pipelineEvents.map((e) => (
          <div key={e.id} className="grid grid-cols-[80px_1fr_100px_100px] items-center gap-3 border-b border-white/[0.04] px-5 py-3 text-sm last:border-0">
            <span className="font-mono text-[11px] uppercase text-gray-400">{e.type}</span>
            <span className="text-gray-200">{e.message}</span>
            <span><StatusBadge status={e.status} /></span>
            <span className="text-xs text-gray-500">{e.time}</span>
          </div>
        ))}
        {!isLoading && pipelineEvents.length === 0 && (
          <div className="px-5 py-4 text-sm text-gray-300">No pipeline events available yet.</div>
        )}
      </GlassCard>
    </div>
  );
}
