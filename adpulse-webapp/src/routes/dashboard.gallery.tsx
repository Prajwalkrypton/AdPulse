import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Image as ImageIcon, Twitter, ExternalLink, Loader2 } from "lucide-react";
import { GlassCard } from "@/components/ap/glass-card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@clerk/tanstack-react-start";

import { useGalleryAds } from "@/hooks/useApiHooks";

export const Route = createFileRoute("/dashboard/gallery")({
  head: () => ({ meta: [{ title: "Gallery — AdPulse" }] }),
  component: GalleryPage,
});

function GalleryPage() {
  const { data, isLoading } = useGalleryAds();
  const { getToken } = useAuth();
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const ads = data?.items ?? [];

  const handlePostToTwitter = async (adId: string) => {
    setPublishingId(adId);
    try {
      const res = await api.publishAd(adId, await getToken());
      if (res.success) {
        alert(`Success! [DRY-RUN]\n\nAccount: @${res.platform_username}\nAd: ${res.ad_title}\n\nCheck your backend terminal for full details.`);
      } else {
        alert("Publishing failed. Check console.");
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setPublishingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gallery</h1>
          <p className="text-sm text-gray-400">View and manage your AI-generated ad creatives.</p>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {ads.map((ad: any, i: number) => (
          <motion.div
            key={ad.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <GlassCard className="group flex h-full flex-col overflow-hidden p-0">
              {/* Image Container */}
              <div className="relative aspect-video w-full overflow-hidden bg-white/5">
                <img
                  src={ad.image_url}
                  alt={ad.product_name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              </div>

              {/* Content */}
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    {ad.product_name}
                  </span>
                  <span className="text-[10px] text-gray-500">
                    {new Date(ad.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="mb-4 flex-1 text-sm text-gray-300 line-clamp-3">
                  {ad.caption}
                </p>

                <div className="flex gap-2">
                  <Button
                    onClick={() => handlePostToTwitter(ad.id)}
                    disabled={publishingId !== null}
                    className="flex-1 bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
                    size="sm"
                  >
                    {publishingId === ad.id ? (
                      <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> Posting...</>
                    ) : (
                      <><Twitter className="mr-2 h-3 w-3" /> Post to Twitter</>
                    )}
                  </Button>
                  <Button size="sm" variant="outline" className="glass border-white/10 px-2">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {ads.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/5">
            <ImageIcon className="h-10 w-10 text-gray-600" />
          </div>
          <h2 className="text-xl font-semibold">No generated ads yet</h2>
          <p className="mt-2 text-sm text-gray-400 max-w-xs mx-auto">
            Go to the Ad Studio to generate your first set of AI ads.
          </p>
          <Button className="mt-6 bg-emerald-gradient text-black" asChild>
            <a href="/dashboard/ads">Go to Ad Studio</a>
          </Button>
        </div>
      )}
    </div>
  );
}
