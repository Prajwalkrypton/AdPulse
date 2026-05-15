import { createFileRoute } from "@tanstack/react-router";
import { useUser, useAuth } from "@clerk/tanstack-react-start";
import { useEffect } from "react";
import {
  Check, Plus, Loader2, Zap, Activity, Database, Wind, Server, Cpu, AlertCircle,
  CheckCircle2, AlertTriangle, RefreshCw, Link2Off,
} from "lucide-react";
import { toast } from "sonner";
import { FloatingCrystal } from "@/components/ap/three-scenes";
import { useCreateSubscription, useSubscriptionStatus, useSystemHealth } from "@/hooks/useApiHooks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { GlassCard } from "@/components/ap/glass-card";
import { PlatformIcon } from "@/components/ap/platform-icon";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/settings")({
  head: () => ({ meta: [{ title: "Settings — AdPulse" }] }),
  component: SettingsPage,
});

const integrations = [
  { key: "instagram", name: "Instagram", connected: true, account: "@aurora.studios" },
  { key: "facebook", name: "Facebook", connected: true, account: "Aurora Studios Page" },
  { key: "hubspot", name: "HubSpot", connected: true, account: "aurora-crm" },
] as const;

function openRazorpayCheckout(
  subscriptionId: string,
  keyId: string,
  plan: string,
  userEmail: string,
  onSuccess: () => void,
) {
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => {
    const options = {
      key: keyId,
      subscription_id: subscriptionId,
      name: "AdPulse",
      description: `${plan === "pro_monthly" ? "Pro Plan" : "Enterprise Plan"} — Monthly`,
      image: "/favicon.ico",
      prefill: { email: userEmail },
      theme: { color: "#10b981" },
      handler: () => {
        onSuccess();
        alert("Payment successful! Your plan will be upgraded shortly.");
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    new (window as any).Razorpay(options).open();
  };
  document.body.appendChild(script);
}

function statusColor(s: string) {
  if (s === "ok" || s === "enabled") return { dot: "bg-emerald-400 animate-pulse", text: "text-emerald-400" };
  if (s === "mocked")               return { dot: "bg-amber-400",                  text: "text-amber-400"  };
  if (s === "down")                  return { dot: "bg-rose-400",                   text: "text-rose-400"  };
  return                                    { dot: "bg-amber-400 animate-pulse",    text: "text-amber-400" };
}

function StatusDot({ status }: { status: string }) {
  const { dot } = statusColor(status);
  return <span className={cn("inline-block h-2 w-2 rounded-full", dot)} />;
}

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
        <div className="flex items-center gap-1.5">
          {health?.mock_mode && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-300 ring-1 ring-amber-400/20">
              MOCK MODE ON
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
            return (
              <div key={key} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
                <div className="rounded-lg bg-white/[0.04] p-2">
                  <Icon className="h-3.5 w-3.5 text-gray-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-[10px] text-gray-500">{note}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusDot status={status} />
                  <span className={cn("text-[10px] font-medium capitalize", statusColor(status).text)}>
                    {status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
}

function ProfileTab() {
  const { user, isLoaded } = useUser();

  const firstName = user?.firstName ?? "";
  const lastName = user?.lastName ?? "";
  const fullName = user?.fullName || `${firstName} ${lastName}`.trim() || "AdPulse User";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const initials = (`${firstName[0] ?? ""}${lastName[0] ?? ""}`).toUpperCase() || "AP";
  const avatarUrl = user?.imageUrl;

  return (
    <GlassCard className="p-6">
      <div className="flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName}
              className="h-16 w-16 rounded-full object-cover ring-2 ring-emerald-400/25 ring-offset-2 ring-offset-background"
            />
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
        <div>
          <Label>First name</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue={firstName} key={`fn-${firstName}`} />
        </div>
        <div>
          <Label>Last name</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue={lastName} key={`ln-${lastName}`} />
        </div>
        <div>
          <Label>Email</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue={email} disabled key={`em-${email}`} />
        </div>
        <div>
          <Label>Store / Brand name</Label>
          <Input className="mt-1.5 glass border-white/10" defaultValue="AdPulse" />
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <Button className="bg-emerald-gradient text-black hover:opacity-90">Save changes</Button>
        <p className="text-xs text-gray-500">Profile data is managed via Clerk — avatar changes apply in your Clerk account.</p>
      </div>
    </GlassCard>
  );
}

function BillingTab() {
  const { user } = useUser();
  const userId = user?.id ?? "";
  const userEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const { data: subData } = useSubscriptionStatus(userId || undefined);
  const currentPlan = subData?.plan ?? "free";

  const { mutate: createSub, isPending } = useCreateSubscription();
  const qc = useQueryClient();
  const { getToken } = useAuth();

  const handleUpgrade = (plan: string) => {
    createSub(
      { plan, user_id: userId },
      {
        onSuccess: (data) => {
          if (data.razorpay_subscription_id.startsWith("sub_mock_")) {
            alert(
              `Mock mode: subscription created (${data.razorpay_subscription_id}).\n` +
              "Set USE_MOCK_DATA=false in backend/.env and create Razorpay plans to enable real payments.",
            );
            return;
          }
          openRazorpayCheckout(
            data.razorpay_subscription_id,
            data.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
            plan,
            userEmail,
            async () => {
              // Start light polling of subscription status until backend marks active
              const maxAttempts = 20;
              let attempts = 0;
              const token = await getToken();
              const poll = setInterval(async () => {
                attempts += 1;
                try {
                  // Invalidate and refetch the subscription query
                  qc.invalidateQueries({ queryKey: ["subscription", userId] });
                  // Also request directly to ensure up-to-date status
                  const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/v1/payments/status/${userId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  if (res.ok) {
                    const body = await res.json();
                    if (body.plan && body.plan !== "free" && body.status === "active") {
                      clearInterval(poll);
                      alert("Subscription active — thanks for upgrading!");
                    }
                  }
                } catch (e) {
                  // ignore and retry
                }
                if (attempts >= maxAttempts) {
                  clearInterval(poll);
                  alert("Subscription verification timed out — check Billing page later.");
                }
              }, 3000);
            },
          );
        },
        onError: (err) => alert(`Subscription error: ${err.message}`),
      },
    );
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-6 ring-1 ring-emerald-400/30 glow-emerald">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-300">Current plan</p>
            <p className="mt-1 text-3xl font-bold text-gradient-emerald capitalize">{currentPlan}</p>
            <p className="mt-1 text-sm text-gray-400">
              {currentPlan === "free" ? "Free tier — upgrade to unlock all features." : "₹2,999 / month"}
            </p>
          </div>
          <div className="flex gap-2">
            {currentPlan !== "pro_monthly" && (
              <Button
                className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald disabled:opacity-60"
                onClick={() => handleUpgrade("pro_monthly")}
                disabled={isPending}
              >
                {isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Zap className="mr-1.5 h-4 w-4" />}
                Upgrade to Pro
              </Button>
            )}
            {currentPlan !== "enterprise_monthly" && (
              <Button
                className="bg-amber-gradient text-black hover:opacity-90 disabled:opacity-40 cursor-not-allowed"
                disabled
                title="Enterprise plan coming soon"
              >
                Enterprise — Coming Soon
              </Button>
            )}
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Campaigns this month", value: "18 / ∞" },
            { label: "AI generations", value: "412 / 2K" },
            { label: "Connected platforms", value: "3 / 4" },
          ].map((u) => (
            <div key={u.label} className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
              <p className="text-xs text-gray-500">{u.label}</p>
              <p className="mt-1 font-mono font-semibold">{u.value}</p>
            </div>
          ))}
        </div>
      </GlassCard>
      <GlassCard hover={false} className="p-0">
        <div className="border-b border-white/5 px-5 py-3"><h3 className="text-sm font-semibold">Payment history</h3></div>
        {[
          { d: "Apr 28, 2026", a: "₹2,999", s: "Paid" },
          { d: "Mar 28, 2026", a: "₹2,999", s: "Paid" },
          { d: "Feb 28, 2026", a: "₹2,999", s: "Paid" },
        ].map((r, i) => (
          <div key={i} className="flex items-center justify-between border-b border-white/[0.04] px-5 py-3 text-sm last:border-0">
            <span className="text-gray-300">{r.d}</span>
            <span className="font-mono">{r.a}</span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-300"><Check className="h-3 w-3" /> {r.s}</span>
          </div>
        ))}
      </GlassCard>
    </div>
  );
}

function SettingsPage() {
  const { user } = useUser();
  const userId = user?.id ?? "";

  const firstName = user?.firstName ?? "";
  const lastName = user?.lastName ?? "";

  const qc = useQueryClient();
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const status = p.get("status");
    const platform = p.get("platform");
    const error = p.get("error");
    if (status === "success" && platform === "twitter") {
      toast.success("Twitter account connected successfully!");
      qc.invalidateQueries({ queryKey: ["linked-social-accounts"] });
      // Remove query params so the toast doesn't re-fire on refresh
      window.history.replaceState({}, "", window.location.pathname);
    } else if (status === "cancelled") {
      toast.error(`Twitter connection cancelled${error ? `: ${error}` : ""}.`);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const { data: linkedAccounts } = useQuery({
    queryKey: ["linked-social-accounts", userId],
    queryFn: async () => {
      if (!userId) return [] as Array<{ platform: string; platform_username: string | null; is_active: boolean }>;
      const response = await fetch(`/api/v1/auth/social-accounts/${userId}`);
      if (!response.ok) throw new Error("Failed to load linked accounts");
      const payload = await response.json();
      return payload.accounts ?? [];
    },
    enabled: Boolean(userId),
  });

  const twitterAccount = linkedAccounts?.find(
    (account: { platform: string; is_active: boolean; platform_username: string | null }) =>
      account.platform === "twitter" && account.is_active,
  ) as { id: string; platform: string; platform_username: string | null; is_active: boolean } | undefined;

  const twitterConnectUrl = userId
    ? `/api/v1/auth/twitter/authorize?store_id=00000000-0000-0000-0000-000000000000&user_id=${encodeURIComponent(userId)}`
    : null;

  // Twitter API capability flags — no auth needed, just env-var presence check
  const { data: twitterStatus } = useQuery({
    queryKey: ["twitter-status"],
    queryFn: async () => {
      const res = await fetch("/api/v1/twitter/status");
      if (!res.ok) return { can_read: false, can_post: false };
      return res.json() as Promise<{ can_read: boolean; can_post: boolean }>;
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  const disconnectTwitter = async () => {
    if (!twitterAccount?.id) return;
    try {
      await fetch(`/api/v1/auth/social-accounts/${twitterAccount.id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: ["linked-social-accounts"] });
      toast.success("Twitter account disconnected");
    } catch {
      toast.error("Failed to disconnect Twitter account");
    }
  };

  const startTwitterOAuth = () => {
    if (!twitterConnectUrl) {
      toast.error("Account not loaded yet — try again in a moment");
      return;
    }
    window.location.assign(twitterConnectUrl);
  };

  return (
    <div className="space-y-6">
      <GlassCard className="relative overflow-hidden p-5">
        <FloatingCrystal className="pointer-events-none absolute right-0 top-0 h-full w-44 opacity-60" />
        <div className="relative">
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-gray-400">Manage account, integrations, billing, and team.</p>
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

          {/* ── Twitter / X card ─────────────────────────────────────────── */}
          <GlassCard className="p-5 col-span-full md:col-span-1">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/5 shrink-0">
                  <PlatformIcon platform="twitter" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">X (Twitter)</p>
                  {/* Status line */}
                  {twitterStatus?.can_post && twitterAccount ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      @{twitterAccount.platform_username ?? "connected"} · API Keys active
                    </div>
                  ) : twitterStatus?.can_post ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      Connected via API Keys (read + post)
                    </div>
                  ) : twitterAccount ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      @{twitterAccount.platform_username ?? "connected"} · OAuth 2.0
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      Not connected
                    </div>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 shrink-0">
                {(twitterAccount || twitterStatus?.can_post) ? (
                  <>
                    {/* Reconnect — restarts PKCE OAuth flow via TWITTER_REDIRECT_URI */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="glass border-white/10 text-xs h-8 gap-1.5"
                      onClick={startTwitterOAuth}
                      disabled={!twitterConnectUrl}
                      title="Reconnect via OAuth 2.0"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reconnect
                    </Button>
                    {twitterAccount && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="glass border-rose-400/20 text-rose-400 hover:bg-rose-500/10 text-xs h-8 gap-1.5"
                        onClick={disconnectTwitter}
                        title="Unlink OAuth account from Supabase"
                      >
                        <Link2Off className="h-3 w-3" />
                        Disconnect
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="glass border-[#1d9bf0]/30 text-[#1d9bf0] hover:bg-[#1d9bf0]/10 text-xs h-8"
                    onClick={startTwitterOAuth}
                    disabled={!twitterConnectUrl}
                  >
                    {!twitterConnectUrl ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                    Connect
                  </Button>
                )}
              </div>
            </div>

            {/* Info strip */}
            {twitterStatus && !twitterStatus.can_post && !twitterAccount && (
              <p className="mt-3 text-[11px] text-gray-600 leading-relaxed border-t border-white/5 pt-3">
                Add <span className="font-mono text-gray-500">TWITTER_API_KEY</span>, <span className="font-mono text-gray-500">TWITTER_API_SECRET</span>, <span className="font-mono text-gray-500">TWITTER_ACCESS_TOKEN</span> &amp; <span className="font-mono text-gray-500">TWITTER_ACCESS_TOKEN_SECRET</span> to <span className="font-mono text-gray-500">backend/.env</span> for instant API access — no OAuth flow needed.
              </p>
            )}
            {twitterStatus?.can_post && !twitterAccount && (
              <p className="mt-3 text-[11px] text-gray-600 leading-relaxed border-t border-white/5 pt-3">
                Static API keys are active. Click <strong className="text-gray-400">Reconnect</strong> to also link an OAuth 2.0 account (needed for multi-user flows or if you want per-user token management).
              </p>
            )}
          </GlassCard>

          {/* ── Other integrations ────────────────────────────────────────── */}
          {integrations.map((i) => (
            <GlassCard key={i.key} className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/5">
                    {i.key === "hubspot" ? <span className="block h-4 w-4 rounded-full bg-amber-gradient" /> : <PlatformIcon platform={i.key as any} />}
                  </div>
                  <div>
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-xs text-gray-400">{i.connected ? i.account ?? "Connected" : "Not connected"}</p>
                  </div>
                </div>
                {i.connected ? (
                  <Switch checked={true} onCheckedChange={() => {}} />
                ) : (
                  <Button size="sm" variant="outline" className="glass border-white/10 text-xs h-8">
                    Connect
                  </Button>
                )}
              </div>
            </GlassCard>
          ))}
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
              { n: "Karan Mehta", e: "karan@team.adpulse.dev", r: "Admin" },
              { n: "Lina Park", e: "lina@team.adpulse.dev", r: "Editor" },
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