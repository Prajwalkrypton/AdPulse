import { createFileRoute } from "@tanstack/react-router";
import { useUser, useAuth } from "@clerk/tanstack-react-start";
import { FloatingCrystal } from "@/components/ap/three-scenes";
import {
  Check, Plus, Loader2, Zap, Activity, Database, Wind, Server, Cpu, AlertCircle,
  ExternalLink, Unlink, CheckCircle2, Twitter, Instagram, Facebook, Shield,
} from "lucide-react";
import {
  useCreateSubscription, useSubscriptionStatus, useSystemHealth,
} from "@/hooks/useApiHooks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { GlassCard } from "@/components/ap/glass-card";
import { cn } from "@/lib/utils";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/dashboard/settings")({
  head: () => ({ meta: [{ title: "Settings — AdPulse" }] }),
  component: SettingsPage,
});

const STORE_ID = "00000000-0000-0000-0000-000000000000";

const integrations = [
  { key: "instagram", name: "Instagram", connected: true, account: "@aurora.studios" },
  { key: "facebook", name: "Facebook", connected: true, account: "Aurora Studios Page" },
  { key: "twitter", name: "X (Twitter)", connected: false, account: null },
  { key: "hubspot", name: "HubSpot", connected: true, account: "aurora-crm" },
] as const;

// ── Razorpay helper ───────────────────────────────────────────────────────────

function openRazorpayCheckout(
  subscriptionId: string, keyId: string, plan: string, userEmail: string, onSuccess: () => void,
) {
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => {
    new (window as any).Razorpay({
      key: keyId,
      subscription_id: subscriptionId,
      name: "AdPulse",
      description: `${plan === "pro_monthly" ? "Pro Plan" : "Enterprise Plan"} — Monthly`,
      image: "/favicon.ico",
      prefill: { email: userEmail },
      theme: { color: "#10b981" },
      handler: () => onSuccess(),
    }).open();
  };
  document.body.appendChild(script);
}

// ── Status helpers ────────────────────────────────────────────────────────────

function statusColor(s: string) {
  if (s === "ok" || s === "enabled") return { dot: "bg-emerald-400 animate-pulse", text: "text-emerald-400" };
  if (s === "mocked")                return { dot: "bg-amber-400", text: "text-amber-400" };
  if (s === "down")                  return { dot: "bg-rose-400", text: "text-rose-400" };
  return                                    { dot: "bg-amber-400 animate-pulse", text: "text-amber-400" };
}

// ── Infrastructure status ─────────────────────────────────────────────────────

function InfraStatusCard() {
  const { data: health, isLoading } = useSystemHealth();
  const services = [
    { key: "redis",   label: "Redis",   Icon: Database, note: "cache & queue broker" },
    { key: "kafka",   label: "Kafka",   Icon: Activity, note: "event streaming" },
    { key: "airflow", label: "Airflow", Icon: Wind,     note: "pipeline orchestration" },
    { key: "celery",  label: "Celery",  Icon: Cpu,      note: "async task worker" },
  ];

  return (
    <GlassCard className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-emerald-500/15 p-1.5"><Server className="h-3.5 w-3.5 text-emerald-300" /></div>
          <h3 className="text-sm font-semibold">Infrastructure Status</h3>
        </div>
        <div className="flex items-center gap-2">
          {health?.mock_mode && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-300 ring-1 ring-amber-400/20">
              MOCK MODE
            </span>
          )}
          <span className="text-[10px] text-gray-500 uppercase tracking-wider">{health?.env ?? "—"}</span>
        </div>
      </div>
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking services…
        </div>
      ) : !health ? (
        <div className="flex items-center gap-2 text-sm text-rose-400">
          <AlertCircle className="h-3.5 w-3.5" /> Backend unreachable — start the FastAPI server.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map(({ key, label, Icon, note }) => {
            const status: string = health.services?.[key] ?? "down";
            const { dot, text } = statusColor(status);
            return (
              <div key={key} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
                <div className="rounded-lg bg-white/[0.04] p-2"><Icon className="h-3.5 w-3.5 text-gray-400" /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-[10px] text-gray-500">{note}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={cn("h-2 w-2 rounded-full", dot)} />
                  <span className={cn("text-[10px] font-medium capitalize", text)}>{status}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
}

// ── Profile tab ───────────────────────────────────────────────────────────────

function ProfileTab() {
  const { user, isLoaded } = useUser();
  const firstName = user?.firstName ?? "";
  const lastName  = user?.lastName  ?? "";
  const fullName  = user?.fullName  || `${firstName} ${lastName}`.trim() || "AdPulse User";
  const email     = user?.primaryEmailAddress?.emailAddress ?? "";
  const initials  = (`${firstName[0] ?? ""}${lastName[0] ?? ""}`).toUpperCase() || "AP";
  const avatarUrl = user?.imageUrl;

  return (
    <GlassCard className="p-6">
      <div className="flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0">
          {avatarUrl ? (
            <img src={avatarUrl} alt={fullName} className="h-16 w-16 rounded-full object-cover ring-2 ring-emerald-400/25 ring-offset-2 ring-offset-background" />
          ) : (
            <Avatar className="h-16 w-16 ring-2 ring-emerald-400/25 ring-offset-2 ring-offset-background">
              <AvatarFallback className="bg-emerald-gradient text-lg font-bold text-black">{initials}</AvatarFallback>
            </Avatar>
          )}
          <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-background" />
        </div>
        <div>
          <p className="font-semibold">{isLoaded ? fullName : "Loading…"}</p>
          <p className="text-sm text-gray-400">{email}</p>
          <p className="mt-0.5 text-[10px] text-gray-600 uppercase tracking-wider">Clerk ID: {user?.id?.slice(0, 16) ?? "—"}…</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {[
          { label: "First name", value: firstName, key: `fn-${firstName}` },
          { label: "Last name",  value: lastName,  key: `ln-${lastName}` },
        ].map(({ label, value, key }) => (
          <div key={key}>
            <Label>{label}</Label>
            <Input className="mt-1.5 glass border-white/10" defaultValue={value} />
          </div>
        ))}
        <div>
          <Label>Email</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue={email} disabled />
        </div>
        <div>
          <Label>Store / Brand name</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue="AdPulse" />
        </div>
      </div>
      <div className="mt-6 flex items-center gap-3">
        <Button className="bg-emerald-gradient text-black hover:opacity-90">Save changes</Button>
        <p className="text-xs text-gray-500">Avatar changes apply in your Clerk account.</p>
      </div>
    </GlassCard>
  );
}

// ── Integrations tab ──────────────────────────────────────────────────────────

function IntegrationsTab() {
  const { user } = useUser();
  const userId = user?.id ?? "";

  const { data: socialData, isLoading: socialLoading } = useSocialAccounts(userId || undefined);
  const accounts: any[] = socialData?.accounts ?? [];
  const twitterAccount  = accounts.find((a) => a.platform === "twitter");
  const igAccount       = accounts.find((a) => a.platform === "instagram");
  const fbAccount       = accounts.find((a) => a.platform === "facebook");

  const { mutate: getAuthUrl, isPending: connectingTw } = useTwitterAuthUrl();
  const { mutate: unlink, isPending: unlinking } = useUnlinkSocialAccount();

  const handleTwitterConnect = () => {
    getAuthUrl(
      { storeId: STORE_ID, userId, returnTo: "/dashboard/settings" },
      { onSuccess: (data) => { window.location.href = data.auth_url; } },
    );
  };

  const platforms = [
    {
      key: "twitter", name: "X (Twitter)", icon: Twitter,
      account: twitterAccount, color: "bg-slate-800", ring: "ring-slate-700",
      onConnect: handleTwitterConnect, connecting: connectingTw, supported: true,
      desc: "Post ads, analyze engagement and sentiment from X/Twitter.",
    },
    {
      key: "instagram", name: "Instagram", icon: Instagram,
      account: igAccount, color: "bg-pink-500/10", ring: "ring-pink-400/20",
      onConnect: () => {}, connecting: false, supported: false,
      desc: "Connect Instagram Business to publish ads and track performance.",
    },
    {
      key: "facebook", name: "Facebook", icon: Facebook,
      account: fbAccount, color: "bg-blue-500/10", ring: "ring-blue-400/20",
      onConnect: () => {}, connecting: false, supported: false,
      desc: "Connect Facebook Pages and Ad Accounts for cross-platform campaigns.",
    },
  ];

  return (
    <div className="space-y-4">
      <GlassCard className="p-4 flex items-start gap-3 ring-1 ring-amber-400/15 bg-amber-500/5">
        <Shield className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-200">
          OAuth tokens are encrypted with AES-256 before storage in Supabase.
          Access tokens are never exposed in API responses.
        </p>
      </GlassCard>

      {socialLoading && (
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading connected accounts…
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {platforms.map(({ key, name, icon: Icon, account, color, ring, onConnect, connecting, supported, desc }) => (
          <GlassCard key={key} className="p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className={cn("rounded-xl p-2.5 ring-1", color, ring)}>
                <Icon className="h-4 w-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">{name}</p>
                <p className="text-[11px] text-gray-500 truncate">
                  {account ? `@${account.platform_username || "connected"}` : "Not connected"}
                </p>
              </div>
              {account ? (
                <span className="flex items-center gap-1 text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              ) : (
                <span className="text-[10px] text-gray-600">Disconnected</span>
              )}
            </div>

            <p className="text-xs text-gray-500 leading-relaxed mb-4">{desc}</p>

            {account ? (
              <button
                onClick={() => unlink(account.id)}
                disabled={unlinking}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors ring-1 ring-rose-400/20 disabled:opacity-60"
              >
                {unlinking ? <Loader2 className="h-3 w-3 animate-spin" /> : <Unlink className="h-3 w-3" />}
                Disconnect
              </button>
            ) : supported ? (
              <button
                onClick={onConnect}
                disabled={connecting}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors ring-1 ring-emerald-400/20 disabled:opacity-60"
              >
                {connecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <ExternalLink className="h-3 w-3" />}
                Connect with OAuth
              </button>
            ) : (
              <div className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/5 py-2 text-xs text-gray-500 ring-1 ring-white/10 cursor-not-allowed">
                Coming soon
              </div>
            )}
          </GlassCard>
        ))}
      </div>

      {/* HubSpot */}
      <GlassCard className="p-5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-black font-bold text-sm ring-1 ring-amber-400/30">
            H
          </div>
          <div className="flex-1">
            <p className="font-semibold text-sm">HubSpot CRM</p>
            <p className="text-[11px] text-gray-500">aurora-crm · Connected via API key</p>
          </div>
          <span className="flex items-center gap-1 text-[11px] text-emerald-300 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" /> Active
          </span>
        </div>
      </GlassCard>
    </div>
  );
}

// ── Billing tab ───────────────────────────────────────────────────────────────

function BillingTab() {
  const { user } = useUser();
  const userId   = user?.id ?? "";
  const userEmail = user?.primaryEmailAddress?.emailAddress ?? "";
  const { data: subData } = useSubscriptionStatus(userId || undefined);
  const currentPlan = subData?.plan ?? "free";
  const { mutate: createSub, isPending } = useCreateSubscription();
  const qc = useQueryClient();
  const { getToken } = useAuth();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const handleUpgrade = (plan: string) => {
    setMsg(null);
    createSub({ plan, user_id: userId }, {
      onSuccess: (data) => {
        if (data.razorpay_subscription_id.startsWith("sub_mock_")) {
          setMsg({ text: `Mock mode active — ID: ${data.razorpay_subscription_id}. Set USE_MOCK_DATA=false to process real payments.`, ok: true });
          return;
        }
        openRazorpayCheckout(
          data.razorpay_subscription_id,
          data.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
          plan, userEmail,
          async () => {
            const token = await getToken();
            const maxAttempts = 20;
            let attempts = 0;
            const poll = setInterval(async () => {
              attempts += 1;
              try {
                qc.invalidateQueries({ queryKey: ["subscription", userId] });
                const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/v1/payments/status/${userId}`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                  const body = await res.json();
                  if (body.plan && body.plan !== "free" && body.status === "active") {
                    clearInterval(poll);
                    setMsg({ text: "Subscription active — thanks for upgrading!", ok: true });
                  }
                }
              } catch { /* ignore */ }
              if (attempts >= maxAttempts) { clearInterval(poll); setMsg({ text: "Verification timed out — check Billing later.", ok: false }); }
            }, 3000);
          },
        );
      },
      onError: (err) => setMsg({ text: `Error: ${err.message}`, ok: false }),
    });
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className={cn("rounded-xl px-4 py-3 text-sm ring-1", msg.ok ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20" : "bg-rose-500/10 text-rose-300 ring-rose-400/20")}>
          {msg.text}
        </div>
      )}
      <GlassCard className="p-6 ring-1 ring-emerald-400/25">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-300">Current plan</p>
            <p className="mt-1 text-3xl font-bold text-gradient-emerald capitalize">{currentPlan.replace("_", " ")}</p>
            <p className="mt-1 text-sm text-gray-400">{currentPlan === "free" ? "Free tier — upgrade to unlock all features." : "₹100 / month · renews automatically"}</p>
          </div>
          {currentPlan !== "pro_monthly" && (
            <Button className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60" onClick={() => handleUpgrade("pro_monthly")} disabled={isPending}>
              {isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Zap className="mr-1.5 h-4 w-4" />} Upgrade to Pro
            </Button>
          )}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[{ label: "Campaigns this month", value: "18 / ∞" }, { label: "AI generations", value: "412 / 2K" }, { label: "Connected platforms", value: "1 / 4" }].map((u) => (
            <div key={u.label} className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
              <p className="text-xs text-gray-500">{u.label}</p>
              <p className="mt-1 font-mono font-semibold">{u.value}</p>
            </div>
          ))}
        </div>
      </GlassCard>
      <GlassCard hover={false} className="p-0">
        <div className="border-b border-white/5 px-5 py-3"><h3 className="text-sm font-semibold">Payment history</h3></div>
        {[{ d: "Apr 28, 2026", a: "₹100", id: "INV-2026-004" }, { d: "Mar 28, 2026", a: "₹100", id: "INV-2026-003" }, { d: "Feb 28, 2026", a: "₹100", id: "INV-2026-002" }].map((r) => (
          <div key={r.id} className="flex items-center gap-4 border-b border-white/[0.04] px-5 py-3.5 text-sm last:border-0">
            <span className="flex-1 font-mono text-[11px] text-gray-500">{r.id}</span>
            <span className="text-gray-300">{r.d}</span>
            <span className="font-mono font-semibold">{r.a}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300"><Check className="h-3 w-3" /> Paid</span>
          </div>
        ))}
      </GlassCard>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function SettingsPage() {
  const { user } = useUser();
  const userId = user?.id ?? "";
  const firstName = user?.firstName ?? "";
  const lastName  = user?.lastName  ?? "";

  const { data: linkedAccounts } = useQuery({
    queryKey: ["linked-social-accounts", userId],
    queryFn: async () => {
      if (!userId) return [] as Array<{ platform: string; platform_username: string | null; is_active: boolean }>;
      const response = await fetch(`http://localhost:8000/api/v1/auth/social-accounts/${userId}`);
      if (!response.ok) {
        throw new Error("Failed to load linked accounts");
      }
      const payload = await response.json();
      return payload.accounts ?? [];
    },
    enabled: Boolean(userId),
  });

  const twitterAccount = linkedAccounts?.find(
    (account: { platform: string; is_active: boolean; platform_username: string | null }) =>
      account.platform === "twitter" && account.is_active,
  );
  const twitterConnectUrl = userId
    ? `http://localhost:8000/api/v1/auth/twitter/authorize?store_id=00000000-0000-0000-0000-000000000000&user_id=${encodeURIComponent(userId)}`
    : null;

  return (
    <div className="space-y-6">
      <GlassCard className="relative overflow-hidden p-6">
        <FloatingCrystal className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-75" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/80 to-transparent" />
        <div className="relative">
          <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-medium">Configuration</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-gray-400">Manage account, integrations, billing, and team.</p>
        </div>
      </GlassCard>

      <Tabs defaultValue="profile" className="space-y-5">
        <TabsList className="glass border border-white/10">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="system">System</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <ProfileTab />
        </TabsContent>

        <TabsContent value="integrations" className="grid gap-4 md:grid-cols-2">
          {integrations.map((i) => {
            const isConnected = i.key === "twitter" ? Boolean(twitterAccount) : i.connected;
            const accountLabel = i.key === "twitter"
              ? twitterAccount?.platform_username
                ? `@${twitterAccount.platform_username}`
                : "Connected"
              : i.account;

            const handleConnect = () => {
              if (i.key !== "twitter") {
                return;
              }

              if (!twitterConnectUrl) {
                alert("Waiting for your account to finish loading.");
                return;
              }

              window.location.assign(twitterConnectUrl);
            };

            return (
              <GlassCard key={i.key} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/5">
                      {i.key === "hubspot" ? <span className="block h-4 w-4 rounded-full bg-amber-gradient" /> : <PlatformIcon platform={i.key as any} />}
                    </div>
                    <div>
                      <p className="font-semibold">{i.name}</p>
                      <p className="text-xs text-gray-400">{isConnected ? accountLabel ?? "Connected" : "Not connected"}</p>
                    </div>
                  </div>
                  {isConnected ? (
                    <Switch checked={true} onCheckedChange={() => {}} />
                  ) : (
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="glass border-white/10 text-xs h-8"
                      onClick={handleConnect}
                      disabled={i.key === "twitter" && !twitterConnectUrl}
                    >
                      {i.key === "twitter" && twitterConnectUrl ? "Connect" : "Loading..."}
                    </Button>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </TabsContent>

        <TabsContent value="billing">
          <BillingTab />
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <GlassCard className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="font-semibold">Invite team members</h3>
                <p className="text-xs text-gray-400">They'll get full access to campaigns and analytics.</p>
              </div>
              <div className="flex gap-2">
                <Input placeholder="teammate@email.com" className="glass border-white/10 w-64" />
                <Button className="bg-emerald-gradient text-black hover:opacity-90"><Plus className="mr-1 h-4 w-4" /> Invite</Button>
              </div>
            </div>
          </GlassCard>
          <GlassCard hover={false} className="p-0">
            {[
              { n: `${firstName} ${lastName}`.trim() || "You", e: user?.primaryEmailAddress?.emailAddress || "—", r: "Owner" },
              { n: "Karan Mehta",  e: "karan@team.adpulse.dev", r: "Admin" },
              { n: "Lina Park",    e: "lina@team.adpulse.dev",  r: "Editor" },
            ].map((m, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-white/[0.04] px-5 py-3 last:border-0">
                <Avatar className="h-9 w-9">
                  {i === 0 && user?.imageUrl ? (
                    <img src={user.imageUrl} alt={m.n} className="h-9 w-9 rounded-full object-cover" />
                  ) : (
                    <AvatarFallback className="bg-white/10 text-xs">{m.n.split(" ").map((p) => p[0]).join("")}</AvatarFallback>
                  )}
                </Avatar>
                <div className="flex-1"><p className="text-sm font-medium">{m.n}</p><p className="text-xs text-gray-500">{m.e}</p></div>
                <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-xs text-gray-300 ring-1 ring-white/10">{m.r}</span>
              </div>
            ))}
          </GlassCard>
        </TabsContent>

        <TabsContent value="system" className="space-y-4">
          <InfraStatusCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
