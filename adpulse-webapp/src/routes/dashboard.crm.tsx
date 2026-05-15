import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  DndContext, DragEndEvent, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors,
} from "@dnd-kit/core";
import { Mail, Share2, TrendingUp, Users, Star, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { WaveOrb } from "@/components/ap/three-scenes";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCrmContacts } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/crm")({
  head: () => ({ meta: [{ title: "CRM / Leads â€” AdPulse" }] }),
  component: CrmPage,
});

type LeadStage = "New" | "Contacted" | "Qualified" | "Proposal" | "Won";
type Lead = { id: string; name: string; email: string; source: string; score: number; stage: LeadStage };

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

// Avatar gradient based on name hash
const AVATAR_GRADS = [
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-amber-500 to-orange-600",
  "from-blue-500 to-indigo-600",
  "from-rose-500 to-pink-600",
];
function avatarGrad(name: string) {
  const i = name.charCodeAt(0) % AVATAR_GRADS.length;
  return AVATAR_GRADS[i];
}

// â”€â”€ Lead card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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
        {/* Score ring */}
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 text-[11px] font-bold tabular-nums", scoreRing(lead.score))}>
          {lead.score}
        </div>
      </div>
    </div>
  );
}

// â”€â”€ Column â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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
        {leads.length > 0 && (
          <span className="text-[10px] text-gray-600">Î£ {value}</span>
        )}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[440px] flex-1 space-y-2 rounded-2xl border border-dashed p-2 transition-all",
          isOver
            ? `${STAGE_BORDER[stage]} bg-white/[0.03]`
            : "border-white/[0.06] bg-white/[0.01]",
        )}
      >
        {leads.map((l) => <LeadCard key={l.id} lead={l} onOpen={onOpen} />)}
        {leads.length === 0 && (
          <div className="flex h-20 items-center justify-center text-[11px] text-gray-600">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

// â”€â”€ Main page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CrmPage() {
  const { data, isLoading } = useCrmContacts();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [openLead, setOpenLead] = useState<Lead | null>(null);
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
            <p className="mt-1 text-sm text-gray-400">Drag leads across the pipeline to update stage.</p>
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
          { label: "Total leads", value: leads.length.toString(), icon: Users, color: "text-blue-300 bg-blue-500/10" },
          { label: "Hot leads (90+)", value: hotLeads.toString(), icon: Star, color: "text-amber-300 bg-amber-500/10" },
          { label: "Won", value: wonLeads.toString(), icon: TrendingUp, color: "text-emerald-300 bg-emerald-500/10" },
        ].map(({ label, value, icon: Icon, color }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <GlassCard className="flex items-center gap-4 p-4">
              <div className={cn("rounded-xl p-2.5", color)}><Icon className="h-4 w-4" /></div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums text-white">{isLoading ? "â€”" : value}</p>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {/* Kanban */}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
          {STAGES.map((s) => (
            <Column key={s} stage={s} leads={leads.filter((l) => l.stage === s)} onOpen={setOpenLead} />
          ))}
        </div>
      </DndContext>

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

              {/* Score bar */}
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


