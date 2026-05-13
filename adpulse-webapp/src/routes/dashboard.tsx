import { useState } from "react";
import { Link, Outlet, useRouterState, createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth, useUser, useClerk, RedirectToSignIn } from "@clerk/tanstack-react-start";
} from "lucide-react";
import {
  Home, Megaphone, Sparkles, Package, BarChart3, Users, GitBranch, Settings, Search, Bell, ChevronDown, Menu, X, CreditCard, Image as ImageIcon, Twitter, Database, LayoutTemplate, Workflow, PenLine,
} from "lucide-react";
import { Logo } from "@/components/ap/logo";
import { ThemeToggle } from "@/components/ap/theme-toggle";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toimport { useState } from "react";
import { Link, Outlet, useRouterState, createFileRoute } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth, useUser, useClerk, RedirectToSignIn } from "@clerk/tanstack-react-start";
import {
  Home, Megaphone, Sparkles, Package, BarChart3, Users, GitBranch, Settings, Search, Bell, ChevronDown, Menu, X, CreditCard, Image as ImageIcon, Twitter,
} from "lucide-react";
import { Logo } from "@/components/ap/logo";
import { ThemeToggle } from "@/components/ap/theme-toggle";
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
  { to: "/dashboard/gallery", label: "Gallery", Icon: ImageIcon },
  { to: "/dashboard/products", label: "Products", Icon: Package },
  { to: "/dashboard/analytics", label: "Analytics", Icon: BarChart3 },
  { to: "/dashboard/twitter_analytics", label: "Twitter Analytics", Icon: Twitter },
  { to: "/dashboard/crm", label: "CRM / Leads", Icon: Users },
  { to: "/dashboard/pipeline", label: "Pipeline", Icon: GitBranch },
  { to: "/dashboard/billing", label: "Billing", Icon: CreditCard },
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
  const email = user?.primaryEmailAddress?.emailAddress || "";
  const avatarUrl = user?.imageUrl;

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/5 bg-background/80 px-4 backdrop-blur-xl md:px-6">
      <div className="md:hidden"><Logo /></div>
      <div className="relative ml-auto hidden w-full max-w-sm md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input placeholder="Search campaigns, leads, ads…" className="glass border-white/10 pl-9 text-sm h-9" />
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-3">
        <ThemeToggle />
        <button className="relative rounded-lg glass p-2 hover:bg-white/[0.06] transition-colors">
          <Bell className="h-4 w-4 text-gray-400" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 ring-2 ring-background" />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg glass px-2 py-1.5 hover:bg-white/[0.06] transition-colors">
            <Avatar className="h-7 w-7 ring-1 ring-white/10">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <AvatarFallback className="bg-emerald-gradient text-[11px] font-bold text-black">{initials}</AvatarFallback>
              )}
            </Avatar>
            <div className="hidden text-left md:block">
              <p className="text-[12px] font-medium leading-none text-foreground">{displayName}</p>
              <p className="mt-0.5 text-[10px] text-gray-500 leading-none">{email}</p>
            </div>
            <ChevronDown className="h-3 w-3 text-gray-500" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass-strong w-56 border-white/10">
            <DropdownMenuLabel className="text-xs font-normal text-gray-400">{email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/dashboard/settings">Profile & Settings</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/dashboard/settings">Billing</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-rose-400 focus:text-rose-400" onClick={() => signOut({ redirectUrl: "/" })}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <RedirectToSignIn redirectUrl="/dashboard" />;
  }

  return (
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
  );
}urGuide, TourTrigger, useTour } from "@/components/ap/tour-guide";
import { AiFloat } from "@/components/ap/ai-float";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

type NavItem = { to: string; label: string; Icon: typeof Home; exact?: boolean };
const navItems: NavItem[] = [
  { to: "/dashboard",              label: "Overview",      Icon: Home,          exact: true },
  { to: "/dashboard/workflow",     label: "Ad Workflow",   Icon: Workflow },
  { to: "/dashboard/ingestion",    label: "Knowledge Base",Icon: Database },
  { to: "/dashboard/templates",    label: "Templates",     Icon: LayoutTemplate },
  { to: "/dashboard/campaigns",    label: "Campaigns",     Icon: Megaphone },
  { to: "/dashboard/ads",          label: "Ad Studio",     Icon: Sparkles },
  { to: "/dashboard/gallery",      label: "Gallery",       Icon: ImageIcon },
  { to: "/dashboard/canvas",       label: "Canvas",        Icon: PenLine },
  { to: "/dashboard/products",     label: "Products",      Icon: Package },
  { to: "/dashboard/analytics",    label: "Analytics",     Icon: BarChart3 },
  { to: "/dashboard/twitter_analytics", label: "Twitter Analytics", Icon: Twitter },
  { to: "/dashboard/crm",          label: "CRM / Leads",   Icon: Users },
  { to: "/dashboard/pipeline",     label: "Pipeline",      Icon: GitBranch },
  { to: "/dashboard/billing",      label: "Billing",       Icon: CreditCard },
  { to: "/dashboard/settings",     label: "Settings",      Icon: Settings },
];

function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <motion.aside
      animate={{ width: collapsed ? 64 : 240 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-white/5 bg-sidebar/60 backdrop-blur-xl md:flex overflow-hidden"
    >
      <div className="flex h-16 items-center justify-between px-3 shrink-0">
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.15 }}
            >
              <Logo />
            </motion.div>
          )}
        </AnimatePresence>
        <button
          onClick={onToggle}
          className="ml-auto rounded-xl p-2 text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2 scrollbar-thin">
        {navItems.map(({ to, label, Icon, exact }) => {
          const active = exact ? path === to : path.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
                active
                  ? "bg-white/[0.07] text-white ring-1 ring-emerald-400/25 shadow-[inset_2px_0_0_0] shadow-emerald-400"
                  : "text-gray-400 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-emerald-400" : "group-hover:text-gray-200")} />
              <AnimatePresence initial={false}>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.15 }}
                    className="truncate overflow-hidden whitespace-nowrap"
                  >
                    {label}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-white/5 p-2">
        <div className={cn("flex items-center gap-2.5 rounded-xl glass p-2", collapsed && "justify-center")}>
          <div className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-[11px] text-gray-400 truncate"
              >
                All systems operational
              </motion.span>
            )}
          </AnimatePresence>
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
          <Link
            key={to}
            to={to}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] transition-colors",
              active ? "text-emerald-300 bg-white/[0.05]" : "text-gray-400"
            )}
          >
            <Icon className="h-4 w-4" />
            {label.split(" ")[0]}
          </Link>
        );
      })}
    </nav>
  );
}

function TopBar({ onTourOpen }: { onTourOpen: () => void }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.trim() || "AP";
  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || "AdPulse User";
  const email = user?.primaryEmailAddress?.emailAddress || "";
  const avatarUrl = user?.imageUrl;

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-white/5 bg-background/80 px-4 backdrop-blur-xl md:px-6">
      <div className="md:hidden"><Logo /></div>
      <div className="relative ml-auto hidden w-full max-w-sm md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input placeholder="Search campaigns, leads, ads…" className="glass border-white/10 pl-9 text-sm h-9" />
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-3">
        <TourTrigger onClick={onTourOpen} />
        <ThemeToggle />
        <button className="relative rounded-lg glass p-2 hover:bg-white/[0.06] transition-colors">
          <Bell className="h-4 w-4 text-gray-400" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 ring-2 ring-background" />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg glass px-2 py-1.5 hover:bg-white/[0.06] transition-colors">
            <Avatar className="h-7 w-7 ring-1 ring-white/10">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <AvatarFallback className="bg-emerald-gradient text-[11px] font-bold text-black">{initials}</AvatarFallback>
              )}
            </Avatar>
            <div className="hidden text-left md:block">
              <p className="text-[12px] font-medium leading-none text-foreground">{displayName}</p>
              <p className="mt-0.5 text-[10px] text-gray-500 leading-none">{email}</p>
            </div>
            <ChevronDown className="h-3 w-3 text-gray-500" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass-strong w-56 border-white/10">
            <DropdownMenuLabel className="text-xs font-normal text-gray-400">{email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/dashboard/settings">Profile & Settings</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/dashboard/billing">Billing</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-rose-400 focus:text-rose-400" onClick={() => signOut({ redirectUrl: "/" })}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { isSignedIn, isLoaded } = useAuth();
  const { open: tourOpen, setOpen: setTourOpen, dismiss: dismissTour } = useTour();

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <RedirectToSignIn redirectUrl="/dashboard" />;
  }

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onTourOpen={() => setTourOpen(true)} />
        <AnimatePresence mode="wait">
          <motion.main
            key={path}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10"
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
      <MobileNav />

      {/* Global overlays */}
      <TourGuide open={tourOpen} onDismiss={dismissTour} />
      <AiFloat />
    </div>
  );
}
