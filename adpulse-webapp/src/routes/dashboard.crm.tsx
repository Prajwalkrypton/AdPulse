import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DndContext, DragEndEvent, useDraggable, useDroppable, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { Mail, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCrmContacts } from "@/hooks/useApiHooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/crm")({
  head: () => ({ meta: [{ title: "CRM / Leads — AdPulse" }] }),
  component: CrmPage,
});

type LeadStage = "New" | "Contacted" | "Qualified" | "Proposal" | "Won";
type Lead = {
  id: string;
  name: string;
  email: string;
  source: string;
  score: number;
  stage: LeadStage;
};

const STAGES: LeadStage[] = ["New", "Contacted", "Qualified", "Proposal", "Won"];

function scoreColor(s: number) {
  if (s >= 90) return "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30";
  if (s >= 75) return "bg-amber-500/15 text-amber-300 ring-amber-400/30";
  return "bg-white/5 text-gray-300 ring-white/10";
}

function LeadCard({ lead, onOpen }: { lead: Lead; onOpen: (l: Lead) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}
      className={cn("cursor-grab rounded-xl glass p-3 transition active:cursor-grabbing", isDragging && "opacity-50")}>
      <div className="flex items-start justify-between gap-2">
        <button onClick={() => onOpen(lead)} className="text-left">
          <p className="font-medium leading-tight">{lead.name}</p>
          <p className="text-[11px] text-gray-500">{lead.email}</p>
        </button>
        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-mono ring-1", scoreColor(lead.score))}>{lead.score}</span>
      </div>
      <p className="mt-2 text-[11px] text-gray-400">via {lead.source}</p>
    </div>
  );
}

function Column({ stage, leads, onOpen }: { stage: LeadStage; leads: Lead[]; onOpen: (l: Lead) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div className="flex w-72 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{stage}</p>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-gray-400">{leads.length}</span>
      </div>
      <div ref={setNodeRef}
        className={cn("min-h-[400px] flex-1 space-y-2 rounded-2xl border border-dashed p-2 transition",
          isOver ? "border-emerald-400/40 bg-emerald-500/[0.04]" : "border-white/[0.06] bg-white/[0.015]")}>
        {leads.map((l) => <LeadCard key={l.id} lead={l} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

function CrmPage() {
  const { data, isLoading } = useCrmContacts();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [openLead, setOpenLead] = useState<Lead | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    if (data?.items?.length) {
      setLeads(data.items);
    } else {
      setLeads([]);
    }
  }, [data]);

  const onDragEnd = (e: DragEndEvent) => {
    const target = e.over?.id as LeadStage | undefined;
    if (!target) return;
    setLeads((prev) => prev.map((l) => (l.id === e.active.id ? { ...l, stage: target } : l)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">CRM / Leads</h1>
          <p className="text-sm text-gray-400">Drag leads across the pipeline to update stage.</p>
        </div>
        <Button className="glass border-white/10 text-amber-300 hover:bg-white/[0.06]" variant="outline">
          <Share2 className="mr-1.5 h-4 w-4" /> Sync with HubSpot
        </Button>
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-thin">
          {STAGES.map((s) => (
            <Column key={s} stage={s} leads={leads.filter((l) => l.stage === s)} onOpen={setOpenLead} />
          ))}
        </div>
      </DndContext>

      <Sheet open={!!openLead} onOpenChange={(o) => !o && setOpenLead(null)}>
        <SheetContent className="glass-strong border-white/10 sm:max-w-md">
          <SheetHeader><SheetTitle>{openLead?.name}</SheetTitle></SheetHeader>
          {openLead && (
            <div className="mt-6 space-y-4 text-sm">
              <GlassCard className="p-4">
                <p className="text-xs uppercase tracking-wider text-gray-500">Contact</p>
                <p className="mt-1 flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-gray-400" /> {openLead.email}</p>
              </GlassCard>
              <div className="grid grid-cols-2 gap-3">
                <GlassCard className="p-4"><p className="text-xs text-gray-500">Score</p><p className="mt-1 text-2xl font-bold text-gradient-emerald">{openLead.score}</p></GlassCard>
                <GlassCard className="p-4"><p className="text-xs text-gray-500">Stage</p><p className="mt-1 text-lg font-semibold">{openLead.stage}</p></GlassCard>
              </div>
              <GlassCard className="p-4">
                <p className="text-xs uppercase tracking-wider text-gray-500">Source campaign</p>
                <p className="mt-1">{openLead.source}</p>
              </GlassCard>
              <Button className="w-full bg-emerald-gradient text-black hover:opacity-90">Send follow-up</Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
