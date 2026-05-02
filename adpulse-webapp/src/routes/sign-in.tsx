import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { SignIn as ClerkSignIn } from "@clerk/tanstack-react-start";
import { GlassCard } from "@/components/ap/glass-card";
import { Logo } from "@/components/ap/logo";

export const Route = createFileRoute("/sign-in")({
  head: () => ({
    meta: [
      { title: "Sign in — AdPulse" },
      { name: "description", content: "Sign in to your AdPulse marketing command center." },
    ],
  }),
  component: SignInPage,
});

function AnimatedBg() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-32 top-1/4 h-96 w-96 animate-pulse rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-amber-500/10 blur-3xl" style={{ animation: "pulse 8s infinite" }} />
    </div>
  );
}

function SignInPage() {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AnimatedBg />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
        <Link to="/" className="mb-8 flex justify-center"><Logo /></Link>
        <GlassCard hover={false} className="p-8">
          {publishableKey ? (
            <ClerkSignIn
              path="/sign-in"
              routing="path"
              signUpUrl="/sign-up"
              afterSignInUrl="/dashboard"
              fallbackRedirectUrl="/dashboard"
            />
          ) : (
            <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              Set `VITE_CLERK_PUBLISHABLE_KEY` in `adpulse-webapp/.env` to enable authentication.
            </div>
          )}

          <p className="mt-6 text-center text-sm text-gray-400">
            New here? <Link to="/sign-up" className="text-emerald-400 hover:underline">Create account</Link>
          </p>
        </GlassCard>
      </motion.div>
    </div>
  );
}
