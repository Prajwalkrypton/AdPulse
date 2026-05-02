import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5 group select-none", className)}>
      <svg viewBox="0 0 40 40" fill="none" className="h-8 w-8 shrink-0" aria-hidden>
        {/* Outer hexagon ring */}
        <path
          d="M20 3L36 12V28L20 37L4 28V12L20 3Z"
          stroke="url(#logo-ring)"
          strokeWidth="1.2"
          fill="none"
          opacity="0.5"
        />
        {/* Inner filled hex */}
        <path
          d="M20 9L31 15.5V24.5L20 31L9 24.5V15.5L20 9Z"
          fill="url(#logo-fill)"
          opacity="0.12"
        />
        {/* Pulse waveform */}
        <path
          d="M8 20h5l2.5-6 5 12 2.5-6H32"
          stroke="url(#logo-pulse)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Dot at the end */}
        <circle cx="33" cy="20" r="2.2" fill="#34d399" />
        {/* Small circuit nodes */}
        <circle cx="8" cy="20" r="1.5" fill="#10b981" opacity="0.6" />
        <defs>
          <linearGradient id="logo-ring" x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34d399" />
            <stop offset="1" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="logo-fill" x1="9" y1="9" x2="31" y2="31" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34d399" />
            <stop offset="1" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id="logo-pulse" x1="8" y1="20" x2="33" y2="20" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34d399" />
            <stop offset="1" stopColor="#10b981" />
          </linearGradient>
        </defs>
      </svg>
      <span className="text-[17px] font-bold tracking-tight leading-none">
        <span className="text-foreground">Ad</span>
        <span className="text-gradient-emerald">Pulse</span>
      </span>
    </Link>
  );
}
