import { useState, useCallback, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Database,
  Upload,
  FileText,
  Image as ImageIcon,
  File,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Sparkles,
  Tag,
  Users,
  Star,
  Plus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { DataParticles } from "@/components/ap/three-scenes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  useDocuments,
  useUploadDocuments,
  useDeleteDocument,
  useIngestText,
} from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/ingestion")({
  head: () => ({ meta: [{ title: "Knowledge Base — AdPulse" }] }),
  component: KnowledgeBasePage,
});

const DOC_TYPES = [
  { value: "brand_guide", label: "Brand Guide", color: "emerald" },
  { value: "product_sheet", label: "Product Sheet", color: "violet" },
  { value: "competitor", label: "Competitor Intel", color: "amber" },
  { value: "creative_brief", label: "Creative Brief", color: "rose" },
] as const;
type DocType = (typeof DOC_TYPES)[number]["value"];

const STORE_ID = "00000000-0000-0000-0000-000000000000";

function docTypeColor(dt: string) {
  switch (dt) {
    case "brand_guide": return "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30";
    case "product_sheet": return "bg-violet-500/15 text-violet-300 ring-violet-400/30";
    case "competitor": return "bg-amber-500/15 text-amber-300 ring-amber-400/30";
    case "creative_brief": return "bg-rose-500/15 text-rose-300 ring-rose-400/30";
    default: return "bg-white/10 text-gray-300 ring-white/10";
  }
}

function fileIcon(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return <FileText className="h-4 w-4 text-rose-400" />;
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return <ImageIcon className="h-4 w-4 text-violet-400" />;
  if (["docx", "doc"].includes(ext)) return <BookOpen className="h-4 w-4 text-blue-400" />;
  return <File className="h-4 w-4 text-gray-400" />;
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

// ─── Drop Zone ───────────────────────────────────────────────────────────────

function DropZone({
  onFiles,
  disabled,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      className={cn(
        "relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer select-none",
        dragging
          ? "border-emerald-400/60 bg-emerald-500/10 scale-[1.01]"
          : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      <div className={cn(
        "flex h-16 w-16 items-center justify-center rounded-2xl transition-all",
        dragging ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-gray-400"
      )}>
        <Upload className="h-7 w-7" />
      </div>
      <div>
        <p className="text-sm font-medium text-white">
          {dragging ? "Drop files here" : "Drag & drop your files"}
        </p>
        <p className="mt-1 text-xs text-gray-500">
          PDF, DOCX, PNG, JPG, TXT — up to 20 MB each
        </p>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="mt-1 glass border-white/10 text-sm"
        onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" /> Browse Files
      </Button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.webp,.txt,.md,.csv"
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

// ─── Entity Preview Card ──────────────────────────────────────────────────────

function EntityPreview({ entities }: { entities: any }) {
  const [open, setOpen] = useState(false);
  if (!entities || typeof entities !== "object") return null;

  const hasData =
    (entities.product_names?.length ?? 0) +
    (entities.features?.length ?? 0) +
    (entities.taglines?.length ?? 0) +
    (entities.brand_voice_keywords?.length ?? 0) > 0;

  if (!hasData) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-emerald-300 transition-colors"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Eye className="h-3 w-3" />
        View extracted entities
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2.5 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-xs">
              {entities.product_names?.length > 0 && (
                <div className="flex gap-2">
                  <Tag className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" />
                  <div>
                    <span className="text-gray-400">Products:</span>{" "}
                    <span className="text-white">{entities.product_names.join(", ")}</span>
                  </div>
                </div>
              )}
              {entities.features?.length > 0 && (
                <div className="flex gap-2">
                  <Star className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  <div>
                    <span className="text-gray-400">Features:</span>{" "}
                    <span className="text-white">{entities.features.slice(0, 6).join(", ")}</span>
                  </div>
                </div>
              )}
              {entities.target_audience && (
                <div className="flex gap-2">
                  <Users className="mt-0.5 h-3 w-3 shrink-0 text-blue-400" />
                  <div>
                    <span className="text-gray-400">Audience:</span>{" "}
                    <span className="text-white">{entities.target_audience}</span>
                  </div>
                </div>
              )}
              {entities.unique_selling_points?.length > 0 && (
                <div className="flex gap-2">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                  <div>
                    <span className="text-gray-400">USPs:</span>{" "}
                    <span className="text-white">{entities.unique_selling_points.slice(0, 4).join(", ")}</span>
                  </div>
                </div>
              )}
              {entities.taglines?.length > 0 && (
                <div className="flex gap-2">
                  <BookOpen className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" />
                  <div>
                    <span className="text-gray-400">Taglines:</span>{" "}
                    <span className="text-white">{entities.taglines.slice(0, 3).join(" · ")}</span>
                  </div>
                </div>
              )}
              {entities.brand_voice_keywords?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {entities.brand_voice_keywords.slice(0, 8).map((k: string) => (
                    <span key={k} className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-gray-300">
                      {k}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Document Row ─────────────────────────────────────────────────────────────

function DocRow({
  doc,
  onDelete,
  deleting,
}: {
  doc: any;
  onDelete: (id: string) => void;
  deleting: boolean;
}) {
  let entities: any = null;
  try {
    entities = typeof doc.entities_preview === "string"
      ? JSON.parse(doc.entities_preview)
      : doc.entities_preview;
  } catch { /* ignore */ }

  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.025] p-4 transition-all hover:bg-white/[0.04]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{fileIcon(doc.filename || "")}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-medium text-white">{doc.filename}</p>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium ring-1", docTypeColor(doc.doc_type))}>
              {DOC_TYPES.find((d) => d.value === doc.doc_type)?.label ?? doc.doc_type}
            </span>
            {doc.status === "done" && (
              <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> Done
              </span>
            )}
            {doc.status === "processing" && (
              <span className="flex items-center gap-1 text-[10px] text-amber-400">
                <Loader2 className="h-3 w-3 animate-spin" /> Processing
              </span>
            )}
            {doc.status === "failed" && (
              <span className="flex items-center gap-1 text-[10px] text-rose-400">
                <AlertCircle className="h-3 w-3" /> Failed
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {doc.chunk_count > 0 && <>{doc.chunk_count} chunks · </>}
            {new Date(doc.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
          <EntityPreview entities={entities} />
        </div>
        <button
          onClick={() => onDelete(doc.id)}
          disabled={deleting}
          className="ml-2 shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

// ─── Text Ingest Panel ────────────────────────────────────────────────────────

function TextIngestPanel({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [docType, setDocType] = useState<DocType>("product_sheet");
  const [title, setTitle] = useState("Product description");
  const { mutate, isPending, isSuccess } = useIngestText();

  const handleSubmit = () => {
    if (!text.trim()) return;
    mutate({ text, doc_type: docType, store_id: STORE_ID, title }, {
      onSuccess: () => {
        setTimeout(onClose, 1500);
      },
    });
  };

  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4 text-emerald-400" /> Paste Text
        </h3>
        <button onClick={onClose} className="rounded-lg p-1 text-gray-500 hover:text-white transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-xs">Title</Label>
          <input
            className="mt-1 w-full rounded-lg glass border border-white/10 bg-transparent px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-emerald-400/40"
            placeholder="e.g. Aurora Glow Serum – Product Sheet"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <Label className="text-xs">Document Type</Label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {DOC_TYPES.map((dt) => (
              <button
                key={dt.value}
                onClick={() => setDocType(dt.value)}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] ring-1 transition",
                  docType === dt.value
                    ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                    : "bg-white/[0.03] text-gray-400 ring-white/10 hover:text-white"
                )}
              >
                {dt.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label className="text-xs">Content</Label>
          <Textarea
            className="mt-1 glass border-white/10 min-h-[120px] text-sm"
            placeholder="Paste product description, brand guidelines, competitor notes…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Button
          className="w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
          onClick={handleSubmit}
          disabled={isPending || !text.trim() || isSuccess}
        >
          {isPending ? (
            <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Processing…</>
          ) : isSuccess ? (
            <><CheckCircle2 className="mr-1.5 h-4 w-4" /> Ingested!</>
          ) : (
            <><Database className="mr-1.5 h-4 w-4" /> Add to Knowledge Base</>
          )}
        </Button>
      </div>
    </GlassCard>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

function KnowledgeBasePage() {
  const [selectedDocType, setSelectedDocType] = useState<DocType>("product_sheet");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [showTextPanel, setShowTextPanel] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, "uploading" | "done" | "error">>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: docsData, isLoading } = useDocuments(STORE_ID);
  const { mutate: upload, isPending: isUploading } = useUploadDocuments();
  const { mutate: deleteDoc } = useDeleteDocument();

  const documents = docsData?.documents ?? [];

  const handleFiles = (files: File[]) => {
    setPendingFiles((prev) => [...prev, ...files]);
  };

  const removeFile = (name: string) => {
    setPendingFiles((f) => f.filter((x) => x.name !== name));
  };

  const handleUpload = () => {
    if (!pendingFiles.length) return;
    const formData = new FormData();
    formData.append("store_id", STORE_ID);
    formData.append("doc_type", selectedDocType);
    pendingFiles.forEach((f) => {
      formData.append("files", f, f.name);
      setUploadProgress((p) => ({ ...p, [f.name]: "uploading" }));
    });

    upload(formData, {
      onSuccess: () => {
        setPendingFiles([]);
        setUploadProgress({});
      },
      onError: () => {
        pendingFiles.forEach((f) => {
          setUploadProgress((p) => ({ ...p, [f.name]: "error" }));
        });
      },
    });
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    deleteDoc(id, { onSettled: () => setDeletingId(null) });
  };

  // Stats
  const totalChunks = documents.reduce((s: number, d: any) => s + (d.chunk_count ?? 0), 0);
  const doneCount = documents.filter((d: any) => d.status === "done").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <DataParticles className="pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14]/95 via-[#0B0F14]/75 to-[#0B0F14]/40" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">KB-Grounded</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Knowledge Base</h1>
            <p className="mt-1 text-sm text-gray-400">
              Upload brand materials to power AI-generated ads with your exact voice, features, and audience.
            </p>
          </div>
          <Button
            variant="outline"
            className="glass border-white/10 shrink-0"
            onClick={() => setShowTextPanel((v) => !v)}
          >
            <FileText className="mr-1.5 h-4 w-4" /> Paste Text
          </Button>
        </div>
      </GlassCard>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Documents", value: documents.length, icon: Database, color: "text-emerald-400" },
          { label: "Ingested", value: doneCount, icon: CheckCircle2, color: "text-emerald-400" },
          { label: "Total Chunks", value: totalChunks.toLocaleString(), icon: BookOpen, color: "text-violet-400" },
          { label: "Knowledge Items", value: totalChunks > 0 ? `${Math.round(totalChunks / 8)} clusters` : "—", icon: Sparkles, color: "text-amber-400" },
        ].map(({ label, value, icon: Icon, color }) => (
          <GlassCard key={label} className="p-4">
            <div className="flex items-center gap-2">
              <Icon className={cn("h-4 w-4", color)} />
              <span className="text-xs text-gray-400">{label}</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </GlassCard>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left: Document Library */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Document Library</h2>
            <span className="text-xs text-gray-500">{documents.length} document{documents.length !== 1 ? "s" : ""}</span>
          </div>

          {isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
            </div>
          ) : documents.length === 0 ? (
            <GlassCard className="flex flex-col items-center gap-3 p-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5">
                <Database className="h-6 w-6 text-gray-500" />
              </div>
              <p className="text-sm text-gray-400">No documents yet. Upload your brand materials to get started.</p>
            </GlassCard>
          ) : (
            <AnimatePresence>
              <div className="space-y-2">
                {documents.map((doc: any, i: number) => (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <DocRow
                      doc={doc}
                      onDelete={handleDelete}
                      deleting={deletingId === doc.id}
                    />
                  </motion.div>
                ))}
              </div>
            </AnimatePresence>
          )}
        </div>

        {/* Right: Upload Panel */}
        <div className="space-y-4">
          <AnimatePresence>
            {showTextPanel && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <TextIngestPanel onClose={() => setShowTextPanel(false)} />
              </motion.div>
            )}
          </AnimatePresence>

          <GlassCard className="p-5">
            <h3 className="mb-4 text-sm font-semibold">Upload Files</h3>

            {/* Doc type selector */}
            <div className="mb-4">
              <Label className="text-xs">Document Type</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {DOC_TYPES.map((dt) => (
                  <button
                    key={dt.value}
                    onClick={() => setSelectedDocType(dt.value)}
                    className={cn(
                      "rounded-xl px-3 py-2 text-[11px] font-medium ring-1 transition text-left",
                      selectedDocType === dt.value
                        ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                        : "bg-white/[0.03] text-gray-400 ring-white/10 hover:text-white"
                    )}
                  >
                    {dt.label}
                  </button>
                ))}
              </div>
            </div>

            <DropZone onFiles={handleFiles} disabled={isUploading} />

            {/* Pending file list */}
            <AnimatePresence>
              {pendingFiles.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 space-y-1.5 overflow-hidden"
                >
                  {pendingFiles.map((f) => (
                    <div
                      key={f.name}
                      className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2"
                    >
                      {fileIcon(f.name)}
                      <span className="flex-1 truncate text-xs text-gray-300">{f.name}</span>
                      <span className="shrink-0 text-[10px] text-gray-500">{formatBytes(f.size)}</span>
                      {uploadProgress[f.name] === "uploading" && (
                        <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                      )}
                      {uploadProgress[f.name] === "done" && (
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                      )}
                      {uploadProgress[f.name] === "error" && (
                        <AlertCircle className="h-3 w-3 text-rose-400" />
                      )}
                      {!uploadProgress[f.name] && (
                        <button
                          onClick={() => removeFile(f.name)}
                          className="text-gray-500 hover:text-white transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}

                  <Button
                    className="mt-2 w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
                    onClick={handleUpload}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Processing…</>
                    ) : (
                      <><Upload className="mr-1.5 h-4 w-4" /> Ingest {pendingFiles.length} file{pendingFiles.length > 1 ? "s" : ""}</>
                    )}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>

          {/* Info card */}
          <GlassCard className="p-4">
            <div className="flex gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">Powered by Gemini AI</p>
                <p className="mt-1 text-[11px] text-gray-400 leading-relaxed">
                  Documents are extracted, chunked, and embedded using{" "}
                  <span className="text-emerald-300">text-embedding-004</span>. Stored as pgvector embeddings in
                  Supabase for instant semantic retrieval when generating ads.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
