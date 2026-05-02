import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useUser } from "@clerk/tanstack-react-start";
import { Check, Plus, Loader2, Zap } from "lucide-react";
import { useCreateSubscription, useSubscriptionStatus } from "@/hooks/useApiHooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { GlassCard } from "@/components/ap/glass-card";
import { PlatformIcon } from "@/components/ap/platform-icon";

export const Route = createFileRoute("/dashboard/settings")({
  head: () => ({ meta: [{ title: "Settings — AdPulse" }] }),
  component: SettingsPage,
});

const integrations = [
  { key: "instagram", name: "Instagram", connected: true, account: "@aurora.studios" },
  { key: "facebook", name: "Facebook", connected: true, account: "Aurora Studios Page" },
  { key: "x", name: "X", connected: false, account: null },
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

function BillingTab() {
  const { user } = useUser();
  const userId = user?.id ?? "";
  const userEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const { data: subData } = useSubscriptionStatus(userId || undefined);
  const currentPlan = subData?.plan ?? "free";

  const { mutate: createSub, isPending } = useCreateSubscription();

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
            () => {},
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
  const [conn, setConn] = useState(integrations.map((i) => i.connected));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-gray-400">Manage account, integrations, billing, and team.</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-5">
        <TabsList className="glass border border-white/10">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <GlassCard className="p-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16"><AvatarFallback className="bg-emerald-gradient text-lg font-bold text-black">PR</AvatarFallback></Avatar>
              <div>
                <p className="font-semibold">Priya Rao</p>
                <p className="text-sm text-gray-400">priya@aurora.studios</p>
                <Button size="sm" variant="outline" className="mt-2 glass border-white/10">Change avatar</Button>
              </div>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div><Label>Full name</Label><Input className="mt-1.5 glass border-white/10" defaultValue="Priya Rao" /></div>
              <div><Label>Email</Label><Input className="mt-1.5 glass border-white/10" defaultValue="priya@aurora.studios" /></div>
              <div><Label>Store name</Label><Input className="mt-1.5 glass border-white/10" defaultValue="Aurora Studios" /></div>
              <div><Label>Website</Label><Input className="mt-1.5 glass border-white/10" defaultValue="aurora.studios" /></div>
            </div>
            <Button className="mt-6 bg-emerald-gradient text-black hover:opacity-90">Save changes</Button>
          </GlassCard>
        </TabsContent>

        <TabsContent value="integrations" className="grid gap-4 md:grid-cols-2">
          {integrations.map((i, idx) => (
            <GlassCard key={i.key} className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/5">
                    {i.key === "hubspot" ? <span className="block h-4 w-4 rounded-full bg-amber-gradient" /> : <PlatformIcon platform={i.key as any} />}
                  </div>
                  <div>
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-xs text-gray-500">{conn[idx] ? i.account ?? "Connected" : "Not connected"}</p>
                  </div>
                </div>
                <Switch checked={conn[idx]} onCheckedChange={(v) => setConn((arr) => arr.map((x, k) => (k === idx ? v : x)))} />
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
              { n: "Priya Rao", e: "priya@aurora.studios", r: "Owner" },
              { n: "Karan Mehta", e: "karan@aurora.studios", r: "Admin" },
              { n: "Lina Park", e: "lina@aurora.studios", r: "Editor" },
            ].map((m, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-white/[0.04] px-5 py-3 last:border-0">
                <Avatar className="h-9 w-9"><AvatarFallback className="bg-white/10 text-xs">{m.n.split(" ").map((p) => p[0]).join("")}</AvatarFallback></Avatar>
                <div className="flex-1"><p className="text-sm font-medium">{m.n}</p><p className="text-xs text-gray-500">{m.e}</p></div>
                <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-xs text-gray-300 ring-1 ring-white/10">{m.r}</span>
              </div>
            ))}
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
