import { useState } from "react";
import { Link, Outlet, useRouterState, createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { SignedIn, SignedOut, RedirectToSignIn, useUser, useClerk } from "@clerk/clerk-react";
import {
  Home, Megaphone, Sparkles, Package, BarChart3, Users, GitBranch, Settings, Search, Bell, ChevronDown, Menu, X,
} from "lucide-react";
import { Logo } from "@/components/ap/logo";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

type NavItem = { to: string; label: string; Icon: typeof Home; exact?: boolean };
const navItems: NavItem[] = [
  { to: "/dashboard", label: "Overview", Icon: Home, exact: true },
  { to: "/dashboard/campaigns", label: "Campaigns", Icon: Megaphone },
  { to: "/dashboard/ads", label: "Ad Studio", Icon: Sparkles },
  { to: "/dashboard/products", label: "Products", Icon: Package },
  { to: "/dashboard/analytics", label: "Analytics", Icon: BarChart3 },
  { to: "/dashboard/crm", label: "CRM / Leads", Icon: Users },
  { to: "/dashboard/pipeline", label: "Pipeline", Icon: GitBranch },
  { to: "/dashboard/settings", label: "Settings", Icon: Settings },
];

function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 248 }}
      transition={{ duration: 0.25 }}
      className="sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-white/5 bg-sidebar/60 backdrop-blur-xl md:flex"
    >
      <div className="flex h-16 items-center justify-between px-4">
        {!collapsed && <Logo />}
        <button onClick={onToggle} className="ml-auto rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white">
          <Menu className="h-4 w-4" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2">
        {navItems.map(({ to, label, Icon, exact }) => {
          const active = exact ? path === to : path.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
                active
                  ? "bg-white/[0.06] text-white ring-1 ring-emerald-400/20 shadow-[inset_2px_0_0_0] shadow-emerald-400"
                  : "text-gray-400 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-emerald-400")} />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/5 p-3">
        <div className={cn("flex items-center gap-3 rounded-xl glass p-2", collapsed && "justify-center")}>
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          {!collapsed && <span className="text-xs text-gray-400">All systems operational</span>}
        </div>
      </div>
    </motion.aside>
  );
}

function MobileNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between rounded-2xl glass-strong p-2 md:hidden">
      {navItems.slice(0, 5).map(({ to, label, Icon, exact }) => {
        const active = exact ? path === to : path.startsWith(to);
        return (
          <Link key={to} to={to} className={cn("flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px]",
            active ? "text-emerald-300 bg-white/[0.05]" : "text-gray-400")}>
            <Icon className="h-4 w-4" /> {label.split(" ")[0]}
          </Link>
        );
      })}
    </nav>
  );
}

function TopBar() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.trim() || "AP";
  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || "AdPulse User";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/5 bg-background/60 px-4 backdrop-blur-xl md:px-6">
      <div className="md:hidden"><Logo /></div>
      <div className="relative ml-auto hidden w-full max-w-md md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input placeholder="Search campaigns, leads, ads…" className="glass border-white/10 pl-9" />
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-3">
        <button className="relative rounded-xl glass p-2.5 hover:bg-white/[0.06]">
          <Bell className="h-4 w-4 text-gray-300" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-background" />
        </button>
        <div className="hidden items-center gap-2 rounded-xl glass px-3 py-1.5 text-xs text-gray-300 md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          Aurora Studios
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-xl glass p-1.5 pr-2 hover:bg-white/[0.06]">
            <Avatar className="h-7 w-7"><AvatarFallback className="bg-emerald-gradient text-[11px] font-semibold text-black">{initials}</AvatarFallback></Avatar>
            <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass-strong w-52 border-white/10">
            <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/dashboard/settings">Profile</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/dashboard/settings">Billing</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut({ redirectUrl: "/" })}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <>
      <SignedOut>
        <RedirectToSignIn redirectUrl="/sign-in" />
      </SignedOut>
      <SignedIn>
        <div className="flex min-h-screen w-full">
          <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <AnimatePresence mode="wait">
              <motion.main
                key={path}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10"
              >
                <Outlet />
              </motion.main>
            </AnimatePresence>
          </div>
          <MobileNav />
        </div>
      </SignedIn>
    </>
  );
}
