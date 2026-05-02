import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className={cn(
        "relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
        "glass border-white/10 hover:bg-white/[0.06] text-gray-400 hover:text-white",
        "light:border-black/10 light:hover:bg-black/[0.04] light:text-gray-500",
        className,
      )}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
