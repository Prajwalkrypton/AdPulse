import { cn } from "@/lib/utils";

type CampaignStatus = "Active" | "Scheduled" | "Completed" | "Draft";

export function StatusBadge({ status }: { status: CampaignStatus | string }) {
  const styles: Record<string, string> = {
    Active: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30",
    Scheduled: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30",
    Completed: "bg-white/5 text-gray-300 ring-1 ring-white/10",
    Draft: "bg-white/5 text-gray-400 ring-1 ring-white/10",
    healthy: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30",
    warning: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30",
    error: "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30",
    success: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium", styles[status] ?? styles.Draft)}>
      <span className={cn("mr-1.5 h-1.5 w-1.5 rounded-full",
        status === "Active" || status === "healthy" || status === "success" ? "bg-emerald-400 animate-pulse" :
        status === "Scheduled" || status === "warning" ? "bg-amber-400" :
        status === "error" ? "bg-rose-400" : "bg-gray-400"
      )} />
      {typeof status === "string" ? status.charAt(0).toUpperCase() + status.slice(1) : status}
    </span>
  );
}
