import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/ap/glass-card";
import { useAuth } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/dashboard/ad_creator")({
  head: () => ({ meta: [{ title: "Ad Creator — AdPulse" }] }),
  component: AdCreatorPage,
});

function AdCreatorPage() {
  const [prompt, setPrompt] = useState("");
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const { getToken } = useAuth();
  const [isLoading, setLoading] = useState(false);

  const generate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/v1/images/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt }),
      });
      const body = await res.json();
      setImgUrl(body.url ?? null);
    } catch (err) {
      setImgUrl(null);
      alert("Image generation failed: " + String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Ad Creator — Image</h1>
        <p className="text-sm text-gray-400">Quick image generation (Gemini placeholder or Supplied image).</p>
      </div>

      <GlassCard className="p-6">
        <div className="grid gap-4">
          <Input placeholder="Describe the image to generate" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <div className="flex gap-2">
            <Button onClick={generate} disabled={isLoading} className="bg-emerald-gradient text-black">
              {isLoading ? "Generating…" : "Generate Image"}
            </Button>
          </div>
        </div>
      </GlassCard>

      {imgUrl && (
        <GlassCard className="p-4">
          <img src={imgUrl} alt="Generated" className="w-full rounded-lg object-cover" />
        </GlassCard>
      )}
    </div>
  );
}
