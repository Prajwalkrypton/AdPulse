import { Instagram, Facebook, Twitter } from "lucide-react";
import { cn } from "@/lib/utils";

type Platform = "instagram" | "facebook" | "x" | "twitter";

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  const map = {
    instagram: { Icon: Instagram, color: "text-pink-400" },
    facebook: { Icon: Facebook, color: "text-blue-400" },
    x: { Icon: Twitter, color: "text-sky-300" },
    twitter: { Icon: Twitter, color: "text-sky-300" },
  } as const;
  const { Icon, color } = map[platform];
  return <Icon className={cn("h-4 w-4", color, className)} />;
}
