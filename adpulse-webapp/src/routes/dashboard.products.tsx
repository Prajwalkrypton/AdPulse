import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Plus, Package, Sparkles, Image as ImageIcon, BarChart3, Tag, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/ap/glass-card";
import { ProductCube } from "@/components/ap/three-scenes";
import { useProducts, useCreateProduct } from "@/hooks/useApiHooks";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/dashboard/products")({
  head: () => ({ meta: [{ title: "Products — AdPulse" }] }),
  component: ProductsPage,
});

const GRAD_MAP: Record<string, string> = {
  emerald: "from-emerald-500/25 via-emerald-500/5 to-transparent",
  amber:   "from-amber-500/25 via-amber-500/5 to-transparent",
  rose:    "from-rose-500/25 via-rose-500/5 to-transparent",
  violet:  "from-violet-500/25 via-violet-500/5 to-transparent",
};

function ProductCard({ p, i }: { p: any; i: number }) {
  const [hovered, setHovered] = useState(false);
  const stock = p.stock ?? p.inventory_count ?? 0;
  const name  = p.name ?? p.title;
  const grad  = GRAD_MAP[p.tone] ?? GRAD_MAP.emerald;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.06 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <GlassCard className="group overflow-hidden p-0 transition-all hover:ring-1 hover:ring-emerald-400/20">
        {/* Product visual */}
        <div className={`relative flex h-40 items-center justify-center bg-gradient-to-br ${grad}`}>
          <motion.div animate={{ scale: hovered ? 1.08 : 1, rotate: hovered ? 3 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}>
            <Package className="h-12 w-12 text-white/50" />
          </motion.div>

          {stock === 0 && (
            <span className="absolute right-3 top-3 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-300 ring-1 ring-rose-400/30">
              Out of stock
            </span>
          )}

          {/* AI action overlay */}
          <motion.div
            initial={false}
            animate={{ opacity: hovered ? 1 : 0 }}
            className="absolute inset-x-3 bottom-3 flex gap-1.5"
          >
            <Link
              to="/dashboard/ads"
              search={{ connected: "" }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-gradient py-1.5 text-[11px] font-semibold text-black hover:opacity-90 transition-opacity shadow-lg"
            >
              <Sparkles className="h-3 w-3" /> Generate Ad
            </Link>
            <Link
              to="/dashboard/gallery"
              className="flex items-center justify-center rounded-xl bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-white transition-colors shadow-lg"
            >
              <ImageIcon className="h-3.5 w-3.5" />
            </Link>
          </motion.div>
        </div>

        {/* Info */}
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">{p.category}</p>
          <p className="mt-1 font-semibold text-white leading-snug">{name}</p>
          <p className="mt-1 text-xs text-gray-500 line-clamp-2">{p.description || "Premium quality product ready for AI ad generation."}</p>

          <div className="mt-3 flex items-center justify-between">
            <span className="font-mono text-base font-semibold text-emerald-300">₹{p.price.toLocaleString("en-IN")}</span>
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Tag className="h-3 w-3" />
              <span>{stock > 0 ? `${stock} in stock` : "—"}</span>
            </div>
          </div>

          {/* Mini metrics */}
          {p.ctr !== undefined && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-white/[0.04] p-2 text-center">
                <p className="text-[9px] uppercase text-gray-600">CTR</p>
                <p className="text-sm font-semibold text-emerald-300">{p.ctr}%</p>
              </div>
              <div className="rounded-lg bg-white/[0.04] p-2 text-center">
                <p className="text-[9px] uppercase text-gray-600">Ad Spend</p>
                <p className="text-sm font-semibold">₹{((p.ad_spend ?? 0) / 1000).toFixed(1)}K</p>
              </div>
            </div>
          )}
        </div>
      </GlassCard>
    </motion.div>
  );
}

function ProductsPage() {
  const { data, isLoading } = useProducts();
  const { mutate: createProduct, isPending: isCreating } = useCreateProduct();
  const products = data?.items ?? [];

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    category: "",
    price: "",
    inventory_count: "100",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createProduct({
      ...formData,
      price: parseFloat(formData.price),
      inventory_count: parseInt(formData.inventory_count),
    }, {
      onSuccess: () => {
        setOpen(false);
        setFormData({ title: "", category: "", price: "", inventory_count: "100" });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard className="relative overflow-hidden p-6">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <ProductCube className="pointer-events-none absolute right-0 top-0 h-full w-48 opacity-80" />
        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Catalog</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Products</h1>
            <p className="mt-1 text-sm text-gray-400">
              Your catalog powers every AI-generated ad. Hover a product to generate creatives instantly.
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald shrink-0">
                <Plus className="mr-1.5 h-4 w-4" /> Add product
              </Button>
            </DialogTrigger>
            <DialogContent className="glass border-white/10 sm:max-w-[425px]">
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Add New Product</DialogTitle>
                  <DialogDescription className="text-gray-400 text-xs">
                    Manually add a product to your AdPulse catalog.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label>Product Name</Label>
                    <Input
                      required
                      className="glass border-white/10"
                      placeholder="e.g. Midnight Serum"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Input
                      required
                      className="glass border-white/10"
                      placeholder="e.g. Skincare"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Price (₹)</Label>
                      <Input
                        required
                        type="number"
                        className="glass border-white/10"
                        placeholder="1299"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Stock</Label>
                      <Input
                        required
                        type="number"
                        className="glass border-white/10"
                        placeholder="100"
                        value={formData.inventory_count}
                        onChange={(e) => setFormData({ ...formData, inventory_count: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    type="submit" 
                    className="w-full bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
                    disabled={isCreating}
                  >
                    {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Product"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </GlassCard>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
           Array.from({ length: 6 }).map((_, i) => (
             <div key={i} className="h-48 w-full rounded-2xl bg-white/[0.03] animate-pulse" />
           ))
        ) : products.map((p: any) => {
          const stock = p.stock ?? p.inventory_count ?? 0;
          const name = p.name ?? p.title;
          const grad = p.tone === "emerald" ? "from-emerald-500/30" : p.tone === "amber" ? "from-amber-500/30" : "from-rose-500/30";
          return (
            <GlassCard key={p.id} className="overflow-hidden p-0 group hover:border-emerald-500/30 transition-all duration-500">
              <div className={`relative flex h-36 items-center justify-center bg-gradient-to-br ${grad} via-white/[0.02] to-transparent group-hover:via-white/[0.05] transition-all`}>
                <Package className="h-10 w-10 text-white/60 group-hover:scale-110 transition-transform" />
                {stock === 0 && <span className="absolute right-3 top-3 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-300 ring-1 ring-rose-400/30">Out of stock</span>}
              </div>
              <div className="p-4">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">{p.category}</p>
                <p className="mt-1 font-semibold line-clamp-1">{name}</p>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="font-black text-emerald-400">₹{p.price.toLocaleString("en-IN")}</span>
                  <span className="text-[10px] text-gray-500 uppercase font-medium">{stock} units</span>
                </div>
              </div>
            </GlassCard>
          );
        })}
        {!isLoading && products.length === 0 && (
          <GlassCard className="p-10 sm:col-span-2 lg:col-span-3 flex flex-col items-center justify-center text-center">
            <Package className="h-10 w-10 text-white/10 mb-4" />
            <p className="text-sm text-gray-400">No products found. Add products to get started.</p>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
