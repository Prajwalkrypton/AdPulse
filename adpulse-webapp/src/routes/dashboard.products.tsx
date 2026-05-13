import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Package, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/ap/glass-card";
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

const STORE_ID = "00000000-0000-0000-0000-000000000000";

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
      store_id: STORE_ID,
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
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="text-sm text-gray-400">Your catalog powers every AI-generated ad.</p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald">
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
