import { useState, useRef, useEffect, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Type, Download, Save, Sliders, Pencil, Eraser, Image as ImageIcon,
  Loader2, ChevronLeft, Check, Trash2, RefreshCw, Undo2,
  Square, Circle, Minus, MousePointer2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useGalleryItems, useSaveCanvasToGallery, useCanvasSuggest } from "@/hooks/useApiHooks";
import { Sparkles, Lightbulb } from "lucide-react";
import { AIChip } from "@/components/ap/three-scenes";

export const Route = createFileRoute("/dashboard/canvas")({
  validateSearch: (search: Record<string, unknown>) => ({
    img: (search.img as string) || "",
    headline: (search.headline as string) || "",
  }),
  head: () => ({ meta: [{ title: "Canvas â€” AdPulse" }] }),
  component: CanvasPage,
});

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type Tool = "select" | "text" | "draw" | "rect" | "ellipse" | "line" | "filter";

interface TextAnnotation {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  bold: boolean;
  family: string;
}

interface DrawPoint { x: number; y: number }
interface DrawPath  { points: DrawPoint[]; color: string; width: number }
interface ShapeItem {
  id: string;
  type: "rect" | "ellipse" | "line";
  x: number; y: number;
  w: number; h: number;
  color: string;
  width: number;
  fill: boolean;
}

interface Filters {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
}

const CANVAS_W = 1080;
const CANVAS_H = 1080;

const COLOR_PRESETS = [
  "#ffffff", "#000000", "#10b981", "#f59e0b",
  "#6366f1", "#ec4899", "#ef4444", "#3b82f6",
  "#8b5cf6", "#14b8a6", "#f97316", "#84cc16",
];

const FONT_FAMILIES = ["Inter, system-ui, sans-serif", "Georgia, serif", "Courier New, monospace", "Impact, fantasy"];
const FONT_LABELS   = ["Sans-serif", "Serif", "Monospace", "Impact"];

function buildFilter(f: Filters): string {
  return `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%) blur(${f.blur}px)`;
}

// â”€â”€â”€ Inline text input overlay â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function TextInputOverlay({
  position,
  onConfirm,
  onCancel,
}: {
  position: { x: number; y: number };
  onConfirm: (text: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const confirm = () => { if (value.trim()) onConfirm(value.trim()); else onCancel(); };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="absolute z-10 flex flex-col gap-2 rounded-xl bg-black/90 p-3 ring-1 ring-white/20 backdrop-blur-sm shadow-xl"
      style={{ left: Math.max(0, position.x - 8), top: Math.max(0, position.y - 40) }}
      onClick={(e) => e.stopPropagation()}
    >
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter")  confirm();
          if (e.key === "Escape") onCancel();
        }}
        placeholder="Type textâ€¦"
        className="h-9 w-56 border-white/20 bg-white/10 text-sm text-white placeholder:text-gray-500"
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={confirm} className="flex-1 bg-emerald-gradient text-black text-xs h-7">
          Place
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} className="glass border-white/20 text-gray-400 text-xs h-7">
          Cancel
        </Button>
      </div>
    </motion.div>
  );
}

// â”€â”€â”€ Color palette â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ColorPalette({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            style={{ background: c }}
            className={cn(
              "h-5 w-5 rounded-full border-2 transition-all hover:scale-110",
              value === c ? "border-white scale-110" : "border-transparent"
            )}
          />
        ))}
      </div>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-full cursor-pointer rounded border border-white/10 bg-transparent"
      />
    </div>
  );
}

// â”€â”€â”€ Canvas Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CanvasPage() {
  const { img: initImg, headline: initHeadline } = Route.useSearch();

  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const wrapperRef   = useRef<HTMLDivElement>(null);
  const [tool, setTool]         = useState<Tool>("select");
  const [texts, setTexts]       = useState<TextAnnotation[]>([]);
  const [paths, setPaths]       = useState<DrawPath[]>([]);
  const [shapes, setShapes]     = useState<ShapeItem[]>([]);
  const [filters, setFilters]   = useState<Filters>({ brightness: 100, contrast: 100, saturation: 100, blur: 0 });
  const [imageUrl, setImageUrl] = useState(initImg || "");
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [isDrawing, setIsDrawing]     = useState(false);
  const [shapeStart, setShapeStart]   = useState<DrawPoint | null>(null);
  const [pendingText, setPendingText] = useState<{ canvasX: number; canvasY: number; screenX: number; screenY: number } | null>(null);
  const currentPath = useRef<DrawPoint[]>([]);

  // Text config
  const [textColor,  setTextColor]  = useState("#ffffff");
  const [textSize,   setTextSize]   = useState(56);
  const [textBold,   setTextBold]   = useState(false);
  const [textFamily, setTextFamily] = useState(FONT_FAMILIES[0]);

  // Draw config
  const [drawColor, setDrawColor] = useState("#10b981");
  const [drawWidth, setDrawWidth] = useState(4);

  // Shape config
  const [shapeColor, setShapeColor]   = useState("#10b981");
  const [shapeWidth, setShapeWidth]   = useState(3);
  const [shapeFill,  setShapeFill]    = useState(false);

  const [saving, setSaving]           = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const { data: galleryData }     = useGalleryItems();
  const galleryItems              = galleryData?.items ?? [];
  const { mutateAsync: saveCanvas } = useSaveCanvasToGallery();

  useEffect(() => {
    if (!imageUrl) { setLoadedImage(null); return; }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload  = () => setLoadedImage(img);
    img.onerror = () => setLoadedImage(null);
    img.src = imageUrl;
  }, [imageUrl]);

  const redraw = useCallback((previewShape?: { type: Tool; start: DrawPoint; end: DrawPoint }) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (loadedImage) {
      ctx.filter = buildFilter(filters);
      ctx.drawImage(loadedImage, 0, 0, CANVAS_W, CANVAS_H);
      ctx.filter = "none";
    } else {
      ctx.fillStyle = "#0B0F14";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = "#374151";
      ctx.font = "bold 28px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("â† Select an image from the gallery", CANVAS_W / 2, CANVAS_H / 2);
      ctx.textAlign = "left";
    }

    // Paths
    paths.forEach((path) => {
      if (path.points.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = path.color;
      ctx.lineWidth   = path.width;
      ctx.lineCap     = "round";
      ctx.lineJoin    = "round";
      ctx.moveTo(path.points[0].x, path.points[0].y);
      for (let i = 1; i < path.points.length; i++) ctx.lineTo(path.points[i].x, path.points[i].y);
      ctx.stroke();
    });

    // Shapes
    const drawShape = (s: ShapeItem | { type: Tool; start: DrawPoint; end: DrawPoint; color: string; width: number; fill: boolean }) => {
      if ("id" in s) {
        const { type, x, y, w, h, color, width, fill } = s;
        ctx.strokeStyle = color;
        ctx.fillStyle   = color + "33";
        ctx.lineWidth   = width;
        if (type === "rect") {
          ctx.strokeRect(x, y, w, h);
          if (fill) ctx.fillRect(x, y, w, h);
        } else if (type === "ellipse") {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
          ctx.stroke();
          if (fill) ctx.fill();
        } else if (type === "line") {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y + h);
          ctx.stroke();
        }
      } else {
        const { type, start, end } = s as any;
        const x = start.x, y = start.y;
        const w = end.x - start.x, h = end.y - start.y;
        ctx.strokeStyle = shapeColor;
        ctx.fillStyle   = shapeColor + "22";
        ctx.lineWidth   = shapeWidth;
        ctx.setLineDash([6, 4]);
        if (type === "rect") {
          ctx.strokeRect(x, y, w, h);
          if (shapeFill) ctx.fillRect(x, y, w, h);
        } else if (type === "ellipse") {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
          ctx.stroke();
          if (shapeFill) ctx.fill();
        } else if (type === "line") {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(end.x, end.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
    };

    shapes.forEach(drawShape);
    if (previewShape && shapeStart) {
      drawShape({ ...previewShape, color: shapeColor, width: shapeWidth, fill: shapeFill });
    }

    // Texts
    texts.forEach((t) => {
      ctx.font        = `${t.bold ? "bold " : ""}${t.size}px ${t.family}`;
      ctx.fillStyle   = t.color;
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur  = 8;
      ctx.fillText(t.text, t.x, t.y);
    });
    ctx.shadowBlur = 0;
  }, [loadedImage, filters, texts, paths, shapes, shapeColor, shapeWidth, shapeFill, shapeStart]);

  useEffect(() => { redraw(); }, [redraw]);

  const toCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>): DrawPoint => {
    const canvas = canvasRef.current!;
    const rect   = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width)  * CANVAS_W,
      y: ((e.clientY - rect.top)  / rect.height) * CANVAS_H,
    };
  };

  const toScreenCoords = (e: React.MouseEvent<HTMLCanvasElement>) => ({
    screenX: e.clientX,
    screenY: e.clientY,
  });

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool !== "text") return;
    const { x, y }             = toCanvasCoords(e);
    const { screenX, screenY } = toScreenCoords(e);
    const canvas  = canvasRef.current!;
    const rect    = canvas.getBoundingClientRect();
    setPendingText({
      canvasX: x, canvasY: y,
      screenX: e.clientX - rect.left,
      screenY: e.clientY - rect.top,
    });
  };

  const handleTextConfirm = (text: string) => {
    if (!pendingText) return;
    setTexts((prev) => [...prev, {
      id: crypto.randomUUID(),
      text,
      x: pendingText.canvasX,
      y: pendingText.canvasY,
      color: textColor,
      size: textSize,
      bold: textBold,
      family: textFamily,
    }]);
    setPendingText(null);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e);
    if (tool === "draw") {
      setIsDrawing(true);
      currentPath.current = [pt];
    } else if (tool === "rect" || tool === "ellipse" || tool === "line") {
      setShapeStart(pt);
      setIsDrawing(true);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const pt = toCanvasCoords(e);

    if (tool === "draw") {
      currentPath.current.push(pt);
      const canvas = canvasRef.current;
      if (!canvas || currentPath.current.length < 2) return;
      const ctx  = canvas.getContext("2d")!;
      const prev = currentPath.current[currentPath.current.length - 2];
      ctx.beginPath();
      ctx.strokeStyle = drawColor;
      ctx.lineWidth   = drawWidth;
      ctx.lineCap     = "round";
      ctx.lineJoin    = "round";
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else if ((tool === "rect" || tool === "ellipse" || tool === "line") && shapeStart) {
      redraw({ type: tool, start: shapeStart, end: pt });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const pt = toCanvasCoords(e);

    if (tool === "draw") {
      if (currentPath.current.length > 1) {
        setPaths((prev) => [...prev, { points: [...currentPath.current], color: drawColor, width: drawWidth }]);
      }
      currentPath.current = [];
    } else if ((tool === "rect" || tool === "ellipse" || tool === "line") && shapeStart) {
      const w = pt.x - shapeStart.x;
      const h = pt.y - shapeStart.y;
      if (Math.abs(w) > 4 || Math.abs(h) > 4) {
        setShapes((prev) => [...prev, {
          id: crypto.randomUUID(),
          type: tool as "rect" | "ellipse" | "line",
          x: shapeStart.x, y: shapeStart.y,
          w, h,
          color: shapeColor,
          width: shapeWidth,
          fill: shapeFill,
        }]);
      }
      setShapeStart(null);
    }
  };

  const handleUndo = () => {
    if (texts.length > 0)       setTexts((p)  => p.slice(0, -1));
    else if (shapes.length > 0) setShapes((p) => p.slice(0, -1));
    else if (paths.length > 0)  setPaths((p)  => p.slice(0, -1));
  };

  const handleClear = () => { setTexts([]); setPaths([]); setShapes([]); };

  const handleDownload = () => {
    redraw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link   = document.createElement("a");
    link.download = `adpulse-canvas-${Date.now()}.png`;
    link.href    = canvas.toDataURL("image/png");
    link.click();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      redraw();
      const canvas  = canvasRef.current;
      if (!canvas) return;
      const base64  = canvas.toDataURL("image/png");
      await saveCanvas({
        market_id:    "00000000-0000-0000-0000-000000000000",
        base64_image: base64,
        headline:     initHeadline || "Canvas Creation",
        label:        "canvas",
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const mainTools: { id: Tool; label: string; Icon: typeof Type }[] = [
    { id: "select",  label: "Select", Icon: MousePointer2 },
    { id: "text",    label: "Text",   Icon: Type },
    { id: "draw",    label: "Draw",   Icon: Pencil },
    { id: "rect",    label: "Rect",   Icon: Square },
    { id: "ellipse", label: "Oval",   Icon: Circle },
    { id: "line",    label: "Line",   Icon: Minus },
    { id: "filter",  label: "Filter", Icon: Sliders },
  ];

  const isShapeTool = tool === "rect" || tool === "ellipse" || tool === "line";

  const { mutate: getAiSuggest, isPending: aiLoading, data: aiSuggestions } = useCanvasSuggest();

  const handleAiSuggest = () => {
    getAiSuggest({ headline: initHeadline, brief: initHeadline });
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] gap-4">
      {/* â”€â”€ Left panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto">
        {/* Tool selector */}
        <GlassCard className="relative overflow-hidden p-3">
          <AIChip className="pointer-events-none absolute right-0 top-0 h-full w-20 opacity-50" />
          <div className="relative mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-300">Tools</span>
            <Link
              to="/dashboard/gallery"
              className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
            >
              <ChevronLeft className="h-3 w-3" /> Gallery
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {mainTools.map(({ id, label, Icon }) => (
              <button
                key={id}
                title={label}
                onClick={() => setTool(id)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] transition-all",
                  tool === id
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                    : "text-gray-500 hover:bg-white/5 hover:text-gray-300"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Text options */}
        {tool === "text" && (
          <GlassCard className="p-3 space-y-3">
            <span className="text-[11px] font-semibold text-gray-300">Text Options</span>
            <div>
              <Label className="text-[10px] text-gray-500 mb-1 block">Color</Label>
              <ColorPalette value={textColor} onChange={setTextColor} />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <Label className="text-[10px] text-gray-500">Size</Label>
                <span className="text-[10px] text-gray-600">{textSize}px</span>
              </div>
              <Slider value={[textSize]} onValueChange={([v]) => setTextSize(v)} min={12} max={140} step={4} />
            </div>
            <div>
              <Label className="text-[10px] text-gray-500 mb-1 block">Font</Label>
              <div className="grid grid-cols-2 gap-1">
                {FONT_FAMILIES.map((f, i) => (
                  <button
                    key={f}
                    onClick={() => setTextFamily(f)}
                    style={{ fontFamily: f }}
                    className={cn(
                      "rounded-lg border py-1 text-[10px] transition-colors",
                      textFamily === f
                        ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                        : "border-white/10 text-gray-400 hover:text-gray-200"
                    )}
                  >
                    {FONT_LABELS[i]}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setTextBold((b) => !b)}
              className={cn(
                "w-full rounded-lg border py-1 text-[10px] font-medium transition-colors",
                textBold
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 text-gray-400 hover:text-gray-200"
              )}
            >
              Bold
            </button>
            <p className="text-[10px] text-gray-600 text-center">Click canvas to place text</p>
          </GlassCard>
        )}

        {/* Draw options */}
        {tool === "draw" && (
          <GlassCard className="p-3 space-y-3">
            <span className="text-[11px] font-semibold text-gray-300">Draw Options</span>
            <div>
              <Label className="text-[10px] text-gray-500 mb-1 block">Color</Label>
              <ColorPalette value={drawColor} onChange={setDrawColor} />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <Label className="text-[10px] text-gray-500">Stroke width</Label>
                <span className="text-[10px] text-gray-600">{drawWidth}px</span>
              </div>
              <Slider value={[drawWidth]} onValueChange={([v]) => setDrawWidth(v)} min={1} max={24} step={1} />
            </div>
          </GlassCard>
        )}

        {/* Shape options */}
        {isShapeTool && (
          <GlassCard className="p-3 space-y-3">
            <span className="text-[11px] font-semibold text-gray-300">Shape Options</span>
            <div>
              <Label className="text-[10px] text-gray-500 mb-1 block">Color</Label>
              <ColorPalette value={shapeColor} onChange={setShapeColor} />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <Label className="text-[10px] text-gray-500">Stroke width</Label>
                <span className="text-[10px] text-gray-600">{shapeWidth}px</span>
              </div>
              <Slider value={[shapeWidth]} onValueChange={([v]) => setShapeWidth(v)} min={1} max={20} step={1} />
            </div>
            {tool !== "line" && (
              <button
                onClick={() => setShapeFill((f) => !f)}
                className={cn(
                  "w-full rounded-lg border py-1 text-[10px] font-medium transition-colors",
                  shapeFill
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                    : "border-white/10 text-gray-400 hover:text-gray-200"
                )}
              >
                {shapeFill ? "Filled" : "Outline only"}
              </button>
            )}
            <p className="text-[10px] text-gray-600 text-center">Drag to draw shape</p>
          </GlassCard>
        )}

        {/* Filter options */}
        {tool === "filter" && (
          <GlassCard className="p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-gray-300">Filters</span>
              <button
                onClick={() => setFilters({ brightness: 100, contrast: 100, saturation: 100, blur: 0 })}
                className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300"
              >
                <RefreshCw className="h-3 w-3" /> Reset
              </button>
            </div>
            {([
              { key: "brightness", label: "Brightness", min: 0, max: 200, step: 1 },
              { key: "contrast",   label: "Contrast",   min: 0, max: 200, step: 1 },
              { key: "saturation", label: "Saturation", min: 0, max: 200, step: 1 },
              { key: "blur",       label: "Blur",       min: 0, max: 20,  step: 0.5 },
            ] as const).map(({ key, label, min, max, step }) => (
              <div key={key}>
                <div className="flex justify-between mb-1">
                  <Label className="text-[10px] text-gray-500">{label}</Label>
                  <span className="text-[10px] text-gray-600">{filters[key]}</span>
                </div>
                <Slider
                  value={[filters[key]]}
                  onValueChange={([v]) => setFilters((f) => ({ ...f, [key]: v }))}
                  min={min} max={max} step={step}
                />
              </div>
            ))}
          </GlassCard>
        )}

        {/* Gallery image picker */}
        <GlassCard className="flex-1 p-3">
          <p className="mb-2 text-[11px] font-semibold text-gray-300">Gallery Images</p>
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {galleryItems.length === 0 ? (
              <p className="py-4 text-center text-[10px] text-gray-600">
                No images yet â€” generate some in Gallery
              </p>
            ) : (
              galleryItems.map((item: any) => (
                <button
                  key={item.id}
                  onClick={() => setImageUrl(item.image_url)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl p-1.5 text-left transition-all",
                    imageUrl === item.image_url
                      ? "bg-emerald-500/10 ring-1 ring-emerald-400/25"
                      : "hover:bg-white/5"
                  )}
                >
                  <img
                    src={item.image_url}
                    alt=""
                    crossOrigin="anonymous"
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                  />
                  <span className="truncate text-[10px] text-gray-300 leading-tight">
                    {item.headline}
                  </span>
                </button>
              ))
            )}
          </div>
        </GlassCard>
      </div>

      {/* â”€â”€ Right: AI Recommendations â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="flex w-52 shrink-0 flex-col gap-3 overflow-y-auto">
        <GlassCard className="p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" /> AI Suggestions
            </span>
          </div>
          <button
            onClick={handleAiSuggest}
            disabled={aiLoading}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/20 py-2 text-[11px] text-emerald-300 hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
          >
            {aiLoading ? <><Loader2 className="h-3 w-3 animate-spin" />Analysingâ€¦</> : <><Lightbulb className="h-3 w-3" />Get Recommendations</>}
          </button>
          {aiSuggestions && (
            <div className="space-y-3">
              {/* Colour palette */}
              <div>
                <p className="text-[10px] text-gray-500 mb-1.5">Suggested Palette</p>
                <div className="flex gap-1.5">
                  {(aiSuggestions.palette ?? []).map((hex: string) => (
                    <button
                      key={hex}
                      title={hex}
                      onClick={() => setTextColor(hex)}
                      className="h-6 w-6 rounded-md border border-white/10 hover:scale-110 transition-transform"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              {/* Highlight colour */}
              <div>
                <p className="text-[10px] text-gray-500 mb-1">Highlight</p>
                <button
                  onClick={() => { setShapeColor(aiSuggestions.highlight_color); setDrawColor(aiSuggestions.highlight_color); }}
                  className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-white hover:bg-white/5 transition-colors w-full"
                >
                  <span className="h-3 w-3 rounded-sm inline-block" style={{ backgroundColor: aiSuggestions.highlight_color }} />
                  {aiSuggestions.highlight_color}
                </button>
              </div>
              {/* Overlay opacity */}
              <div>
                <div className="flex justify-between mb-1">
                  <p className="text-[10px] text-gray-500">Overlay Opacity</p>
                  <span className="text-[10px] text-gray-600">{Math.round((aiSuggestions.overlay_opacity ?? 0.45) * 100)}%</span>
                </div>
                <Slider
                  value={[Math.round((aiSuggestions.overlay_opacity ?? 0.45) * 100)]}
                  onValueChange={([v]) => setFilters(f => ({ ...f, brightness: Math.round(100 - v * 0.3) }))}
                  min={0} max={100} step={5}
                />
              </div>
              {/* Font suggestion */}
              {aiSuggestions.font_suggestion && (
                <div>
                  <p className="text-[10px] text-gray-500 mb-1">Font</p>
                  <p className="text-[11px] text-white rounded-lg border border-white/10 px-2 py-1">{aiSuggestions.font_suggestion}</p>
                </div>
              )}
              {/* CTA */}
              {aiSuggestions.cta_text && (
                <div>
                  <p className="text-[10px] text-gray-500 mb-1">CTA Suggestion</p>
                  <button
                    onClick={() => { setTool("text"); }}
                    className="w-full rounded-lg bg-emerald-500/10 border border-emerald-400/20 px-2 py-1 text-[11px] text-emerald-300 text-left"
                  >
                    "{aiSuggestions.cta_text}"
                  </button>
                </div>
              )}
              {/* Layout tip */}
              {aiSuggestions.layout_tip && (
                <div className="rounded-lg bg-white/[0.03] px-2 py-2 border border-white/5">
                  <p className="text-[10px] text-gray-500 mb-0.5">Layout Tip</p>
                  <p className="text-[10px] text-gray-300 leading-relaxed">{aiSuggestions.layout_tip}</p>
                </div>
              )}
            </div>
          )}
          {!aiSuggestions && !aiLoading && (
            <p className="text-center text-[10px] text-gray-600 py-2">Click above to get AI colour & layout recommendations for your creative.</p>
          )}
        </GlassCard>
      </div>

      {/* â”€â”€ Center: Canvas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* Action bar */}
        <div className="flex shrink-0 items-center gap-2">
          <h1 className="flex-1 truncate text-sm font-semibold text-white">
            {initHeadline || "Canvas Editor"}
          </h1>
          <button
            onClick={handleUndo}
            className="flex items-center gap-1.5 rounded-lg glass border border-white/10 px-3 py-1.5 text-xs text-gray-400 hover:text-white transition-colors"
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 rounded-lg glass border border-white/10 px-3 py-1.5 text-xs text-gray-400 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
          <Button size="sm" variant="outline" className="glass border-white/10" onClick={handleDownload}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Download
          </Button>
          <Button
            size="sm"
            className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : saveSuccess ? (
              <Check className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <Save className="mr-1.5 h-3.5 w-3.5" />
            )}
            {saving ? "Savingâ€¦" : saveSuccess ? "Saved!" : "Save to Gallery"}
          </Button>
        </div>

        {/* Canvas */}
        <motion.div
          ref={wrapperRef}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative flex-1 overflow-hidden rounded-2xl border border-white/5 bg-black/20"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className={cn(
              "h-full w-full object-contain",
              (tool === "text")                              && "cursor-crosshair",
              (tool === "draw" || isShapeTool)              && "cursor-crosshair",
              (tool === "select" || tool === "filter")       && "cursor-default",
            )}
            onClick={handleCanvasClick}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          />

          {/* Inline text input */}
          <AnimatePresence>
            {pendingText && (
              <TextInputOverlay
                position={{ x: pendingText.screenX, y: pendingText.screenY }}
                onConfirm={handleTextConfirm}
                onCancel={() => setPendingText(null)}
              />
            )}
          </AnimatePresence>

          {/* Empty state */}
          {!loadedImage && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-2xl bg-black/40 px-6 py-4 text-center backdrop-blur-sm">
                <ImageIcon className="mx-auto mb-2 h-8 w-8 text-gray-600" />
                <p className="text-sm font-medium text-gray-400">Select an image from the gallery panel</p>
                <p className="mt-1 text-xs text-gray-600">Or generate new images in the Gallery page</p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Status bar */}
        <div className="flex shrink-0 items-center gap-4 text-[10px] text-gray-600">
          <span className="font-mono">{CANVAS_W}Ã—{CANVAS_H}</span>
          <span>Â·</span>
          <span>{texts.length} text{texts.length !== 1 ? "s" : ""}</span>
          <span>Â·</span>
          <span>{shapes.length} shape{shapes.length !== 1 ? "s" : ""}</span>
          <span>Â·</span>
          <span>{paths.length} path{paths.length !== 1 ? "s" : ""}</span>
          {tool === "text"    && <span className="text-emerald-500">Â· click to place text</span>}
          {tool === "draw"    && <span className="text-emerald-500">Â· drag to draw</span>}
          {isShapeTool        && <span className="text-emerald-500">Â· drag to draw {tool}</span>}
          {tool === "filter"  && <span className="text-amber-500">Â· adjust sliders above</span>}
        </div>
      </div>
    </div>
  );
}


