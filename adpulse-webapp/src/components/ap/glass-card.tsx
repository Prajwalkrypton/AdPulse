import * as React from "react";
import { cn } from "@/lib/utils";

export const GlassCard = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { hover?: boolean; strong?: boolean }
>(({ className, hover = true, strong = false, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      strong ? "glass-strong" : "glass",
      "rounded-2xl",
      hover && "glass-hover",
      className,
    )}
    {...props}
  />
));
GlassCard.displayName = "GlassCard";
