import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useUser } from "@clerk/tanstack-react-start";
import { Zap, Building2, CheckCircle2, Loader2, CreditCard, Clock, ShieldCheck } from "lucide-react";
import { useSubscriptionStatus, useCreateSubscription } from "@/hooks/useApiHooks";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { FloatingCrystal } from "@/components/ap/three-scenes";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/billing")({
  head: () => ({ meta: [{ title: "Billing — AdPulse" }] }),
  component: BillingPage,
});

const PLANS = [
  {
    key: "free",
    name: "Free",
    price: "₹0",
    period: "forever",
    color: "border-white/10",
    features: ["3 campaigns / month", "50 AI ad generations", "1 connected platform", "Basic analytics"],
    cta: "Current plan",
    disabled: true,
  },
  {
    key: "pro_monthly",
    name: "Pro",
    price: "₹100",
    period: "per month",
    color: "border-emerald-400/40 ring-1 ring-emerald-400/20",
    highlight: true,
    features: ["Unlimited campaigns", "2,000 AI ad generations", "All platforms", "Advanced analytics", "Kafka event pipeline", "Priority support"],
    cta: "Upgrade to Pro",
    disabled: false,
  },
  {
    key: "enterprise_monthly",
    name: "Enterprise",
    price: "Custom",
    period: "",
    color: "border-amber-400/30",
    features: ["Everything in Pro", "Dedicated Airflow instance", "Custom ML models", "SLA guarantee", "Dedicated account manager"],
    cta: "Contact sales",
    disabled: true,
  },
] satisfies PlanDef[];

function openRazorpay(
  subscriptionId: string,
  keyId: string,
  userEmail: string,
  planName: string,
  onSuccess: () => void,
) {
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => {
    const rzp = new (window as any).Razorpay({
      key: keyId,
      subscription_id: subscriptionId,
      name: "AdPulse",
      description: `${planName} — Monthly Subscription`,
      image: "/favicon.ico",
      prefill: { email: userEmail },
      theme: { color: "#10b981" },
      modal: { backdropclose: false },
      handler: () => {
        onSuccess();
      },
    });
    rzp.open();
  };
  document.body.appendChild(script);
}

type PlanDef = {
  key: string;
  name: string;
  price: string;
  period: string;
  color: string;
  features: readonly string[];
  cta: string;
  disabled: boolean;
  highlight?: boolean;
};

function PlanCard({
  plan,
  currentPlan,
  onUpgrade,
  isLoading,
}: {
  plan: PlanDef;
  currentPlan: string;
  onUpgrade: (key: string) => void;
  isLoading: boolean;
}) {
  const isCurrent = currentPlan === plan.key;

  return (
    <GlassCard
      className={cn(
        "relative flex flex-col gap-5 p-6 transition-all",
        plan.color,
        plan.highlight && "shadow-[0_0_40px_-10px] shadow-emerald-400/20",
      )}
    >
      {/* 3D crystal for Pro plan */}
      {plan.highlight && (
        <>
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-gradient px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black z-10">
            Most popular
          </span>
          <FloatingCrystal className="pointer-events-none absolute right-0 top-0 h-40 w-40 opacity-80" />
        </>
      )}

      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-gray-400">{plan.name}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">
          {plan.price}
          {plan.period && <span className="ml-1 text-sm font-normal text-gray-400">/ {plan.period}</span>}
        </p>
      </div>

      <ul className="flex-1 space-y-2">
        {plan.features.map((f) => (
          <li key={f} className="flex items-center gap-2 text-sm text-gray-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            {f}
          </li>
        ))}
      </ul>

      <Button
        className={cn(
          "w-full",
          isCurrent
            ? "glass border-white/10 text-gray-400 cursor-default"
            : plan.highlight
            ? "bg-emerald-gradient text-black hover:opacity-90 glow-emerald"
            : "glass border-white/10 hover:bg-white/[0.08]",
        )}
        disabled={plan.disabled || isCurrent || isLoading}
        onClick={() => !isCurrent && !plan.disabled && onUpgrade(plan.key)}
      >
        {isLoading && plan.key === "pro_monthly" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : isCurrent ? (
          <CheckCircle2 className="mr-2 h-4 w-4" />
        ) : plan.key === "pro_monthly" ? (
          <Zap className="mr-2 h-4 w-4" />
        ) : (
          <Building2 className="mr-2 h-4 w-4" />
        )}
        {isCurrent ? "Current plan" : plan.cta}
      </Button>
    </GlassCard>
  );
}

function BillingPage() {
  const { user } = useUser();
  const userId = user?.id ?? "";
  const userEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const { data: subData, refetch } = useSubscriptionStatus(userId || undefined);
  const currentPlan = subData?.plan ?? "free";

  const { mutate: createSub, isPending } = useCreateSubscription();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleUpgrade = (plan: string) => {
    setSuccessMsg(null);
    createSub(
      { plan, user_id: userId },
      {
        onSuccess: (data) => {
          if (data.razorpay_subscription_id.startsWith("sub_mock_")) {
            setSuccessMsg(
              `Mock mode active — subscription ID: ${data.razorpay_subscription_id}. ` +
              "Set USE_MOCK_DATA=false in backend/.env to process real payments.",
            );
            refetch();
            return;
          }
          openRazorpay(
            data.razorpay_subscription_id,
            data.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
            userEmail,
            "Pro",
            () => {
              setSuccessMsg("Payment successful! Your plan has been upgraded.");
              refetch();
            },
          );
        },
        onError: (err) => setSuccessMsg(`Error: ${err.message}`),
      },
    );
  };

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing & Plans</h1>
        <p className="mt-1 text-sm text-gray-400">
          Manage your subscription. Current plan:{" "}
          <span className="font-semibold text-emerald-300 capitalize">{currentPlan.replace("_", " ")}</span>
        </p>
      </div>

      {/* Success / error message */}
      {successMsg && (
        <div className={cn(
          "rounded-xl border px-4 py-3 text-sm",
          successMsg.startsWith("Error")
            ? "border-rose-400/30 bg-rose-500/10 text-rose-300"
            : "border-emerald-400/30 bg-emerald-500/10 text-emerald-300",
        )}>
          {successMsg}
        </div>
      )}

      {/* Plans */}
      <div className="grid gap-5 md:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.key}
            plan={plan}
            currentPlan={currentPlan}
            onUpgrade={handleUpgrade}
            isLoading={isPending}
          />
        ))}
      </div>

      {/* Payment info */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { Icon: ShieldCheck, label: "Secure payments", desc: "Razorpay PCI DSS Level 1 certified" },
          { Icon: CreditCard, label: "All cards accepted", desc: "Visa, Mastercard, Rupay, UPI, Netbanking" },
          { Icon: Clock, label: "Cancel anytime", desc: "No lock-in — cancel with one click" },
        ].map(({ Icon, label, desc }) => (
          <div key={label} className="flex items-start gap-3 rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/5">
            <Icon className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-gray-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Payment history */}
      <GlassCard hover={false} className="p-0">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-3">
          <h3 className="text-sm font-semibold">Payment history</h3>
          <span className="text-[10px] uppercase tracking-wider text-gray-500">Last 3 invoices</span>
        </div>
        {[
          { date: "Apr 28, 2026", amount: "₹100", status: "Paid", id: "INV-2026-004" },
          { date: "Mar 28, 2026", amount: "₹100", status: "Paid", id: "INV-2026-003" },
          { date: "Feb 28, 2026", amount: "₹100", status: "Paid", id: "INV-2026-002" },
        ].map((r) => (
          <div key={r.id} className="flex items-center gap-4 border-b border-white/[0.04] px-5 py-3.5 text-sm last:border-0">
            <span className="flex-1 font-mono text-[11px] text-gray-500">{r.id}</span>
            <span className="text-gray-300">{r.date}</span>
            <span className="font-mono font-semibold">{r.amount}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> {r.status}
            </span>
          </div>
        ))}
      </GlassCard>
    </div>
  );
}
