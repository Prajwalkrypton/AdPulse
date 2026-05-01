import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-gradient glow-emerald">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-black" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12h3l3-8 4 16 3-8h5" />
        </svg>
      </div>
      <span className="text-lg font-bold tracking-tight">
        Ad<span className="text-gradient-emerald">Pulse</span>
      </span>
    </div>
  );
}
