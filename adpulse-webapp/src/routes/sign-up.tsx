import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { SignUp as ClerkSignUp } from "@clerk/tanstack-react-start";
import { GlassCard } from "@/components/ap/glass-card";
import { Logo } from "@/components/ap/logo";

export const Route = createFileRoute("/sign-up")({
  head: () => ({
    meta: [
      { title: "Create account — AdPulse" },
      { name: "description", content: "Create your AdPulse account and launch your first AI campaign." },
    ],
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-32 top-1/4 h-96 w-96 animate-pulse rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-amber-500/10 blur-3xl" />
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center"><Logo /></Link>
        {/* Progress */}
        <div className="mx-auto mb-5 flex max-w-xs items-center gap-2 text-xs text-gray-400">
          <div className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-gradient text-[10px] font-bold text-black">1</span> Account</div>
          <div className="h-px flex-1 bg-white/10" />
          <div className="flex items-center gap-2 opacity-50"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px]">2</span> Onboard</div>
        </div>
        <GlassCard hover={false} className="p-8">
          <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
          <p className="mt-1 text-sm text-gray-400">Step 1 of 2 — your command center awaits.</p>
          <div className="mt-6">
            {publishableKey ? (
              <ClerkSignUp
                path="/sign-up"
                routing="path"
                signInUrl="/sign-in"
                afterSignUpUrl="/dashboard"
                fallbackRedirectUrl="/dashboard"
              />
            ) : (
              <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                Set `VITE_CLERK_PUBLISHABLE_KEY` in `adpulse-webapp/.env` to enable authentication.
              </div>
            )}
          </div>

          <p className="mt-6 text-center text-sm text-gray-400">
            Already have an account? <Link to="/sign-in" className="text-emerald-400 hover:underline">Sign in</Link>
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
}
