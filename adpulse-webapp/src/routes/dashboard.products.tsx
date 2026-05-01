import { createFileRoute } from "@tanstack/react-router";
import { Plus, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { useProducts } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/products")({
  head: () => ({ meta: [{ title: "Products — AdPulse" }] }),
  component: ProductsPage,
});

function ProductsPage() {
  const { data } = useProducts();
  const products = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="text-sm text-gray-400">Your catalog powers every AI-generated ad.</p>
        </div>
        <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald"><Plus className="mr-1.5 h-4 w-4" /> Add product</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const stock = p.stock ?? p.inventory_count ?? 0;
          const name = p.name ?? p.title;
          const grad = p.tone === "emerald" ? "from-emerald-500/30" : p.tone === "amber" ? "from-amber-500/30" : "from-rose-500/30";
          return (
            <GlassCard key={p.id} className="overflow-hidden p-0">
              <div className={`relative flex h-36 items-center justify-center bg-gradient-to-br ${grad} via-white/[0.02] to-transparent`}>
                <Package className="h-10 w-10 text-white/60" />
                {stock === 0 && <span className="absolute right-3 top-3 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-300 ring-1 ring-rose-400/30">Out of stock</span>}
              </div>
              <div className="p-4">
                <p className="text-xs uppercase tracking-wider text-gray-500">{p.category}</p>
                <p className="mt-1 font-semibold">{name}</p>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="font-mono text-emerald-300">₹{p.price.toLocaleString("en-IN")}</span>
                  <span className="text-xs text-gray-400">{stock} in stock</span>
                </div>
              </div>
            </GlassCard>
          );
        })}
        {products.length === 0 && (
          <GlassCard className="p-5 sm:col-span-2 lg:col-span-3">
            <p className="text-sm text-gray-300">No products found. Add products or connect your catalog source.</p>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
