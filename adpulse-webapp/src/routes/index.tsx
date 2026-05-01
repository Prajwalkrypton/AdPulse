import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Check, Play, Sparkles, Zap, Share2, BrainCircuit, Instagram, Facebook, Twitter, Github, Linkedin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Logo } from "@/components/ap/logo";
import { NeuralHero } from "@/components/ap/neural-hero";
import { trustedBrands } from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AdPulse — AI Marketing Command Center for Small Businesses" },
      { name: "description", content: "Generate, publish, and optimize ads across Instagram, Facebook, and X with AI that learns from every campaign." },
      { property: "og:title", content: "AdPulse — AI Marketing Command Center" },
      { property: "og:description", content: "AI-powered ad generation, cross-platform publishing, and self-learning analytics for small businesses." },
    ],
  }),
  component: Landing,
});

function Nav() {
  return (
    <header className="fixed top-0 z-50 w-full">
      <div className="mx-auto mt-4 flex max-w-6xl items-center justify-between rounded-full glass px-5 py-2.5">
        <Logo />
        <nav className="hidden gap-7 text-sm text-gray-300 md:flex">
          <a href="#features" className="hover:text-white">Features</a>
          <a href="#how" className="hover:text-white">How it works</a>
          <a href="#pricing" className="hover:text-white">Pricing</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/sign-in">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald">
            <Link to="/sign-up">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden pt-24">
      <NeuralHero />
      {/* gradient overlays */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background" />
      <div className="relative z-10 mx-auto max-w-4xl px-6 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs text-gray-300">
          <Sparkles className="h-3 w-3 text-emerald-400" />
          Now with self-learning ad optimization
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
          className="text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
          <span className="text-gradient">Your AI Marketing</span>
          <br />
          <span className="text-gradient-emerald">Command Center</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25 }}
          className="mx-auto mt-6 max-w-2xl text-lg text-gray-400">
          Generate, publish, and optimize ads across Instagram, Facebook, and X — powered by AI that learns from every campaign.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.4 }}
          className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald">
            <Link to="/sign-up">Start Free <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
          </Button>
          <Button size="lg" variant="outline" className="glass border-white/10 hover:bg-white/5">
            <Play className="mr-1.5 h-4 w-4" /> Watch Demo
          </Button>
        </motion.div>

        {/* orbiting platform pills */}
        <div className="mt-14 flex flex-wrap items-center justify-center gap-3 text-xs text-gray-400">
          {[
            { name: "Instagram", Icon: Instagram, c: "text-pink-400" },
            { name: "Facebook", Icon: Facebook, c: "text-blue-400" },
            { name: "X", Icon: Twitter, c: "text-sky-300" },
            { name: "HubSpot", Icon: Share2, c: "text-amber-400" },
            { name: "Google", Icon: Zap, c: "text-emerald-400" },
          ].map(({ name, Icon, c }) => (
            <div key={name} className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5">
              <Icon className={`h-3.5 w-3.5 ${c}`} /> {name}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TrustedBy() {
  const items = [...trustedBrands, ...trustedBrands];
  return (
    <section className="relative py-16">
      <div className="mx-auto max-w-6xl px-6">
        <p className="mb-8 text-center text-xs uppercase tracking-[0.2em] text-gray-500">Trusted by ambitious teams</p>
        <div className="relative overflow-hidden rounded-2xl glass py-6">
          <div className="flex marquee gap-14 whitespace-nowrap">
            {items.map((b, i) => (
              <div key={i} className="flex items-center gap-2 text-lg font-semibold text-gray-400">
                <span className="h-2 w-2 rounded-full bg-emerald-gradient" />
                {b}
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-background to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-background to-transparent" />
        </div>
      </div>
    </section>
  );
}

function MockMini({ tone }: { tone: "emerald" | "amber" | "rose" }) {
  const colors = {
    emerald: ["from-emerald-500/40", "bg-emerald-400"],
    amber: ["from-amber-500/40", "bg-amber-400"],
    rose: ["from-rose-500/40", "bg-rose-400"],
  }[tone];
  return (
    <div className="mt-5 rounded-xl glass-strong p-3">
      <div className="mb-3 flex items-center justify-between">
        <div className="h-2 w-20 rounded-full bg-white/10" />
        <div className="flex gap-1">
          <div className="h-2 w-2 rounded-full bg-white/15" />
          <div className="h-2 w-2 rounded-full bg-white/15" />
        </div>
      </div>
      <div className={`h-20 w-full rounded-lg bg-gradient-to-tr ${colors[0]} to-transparent`} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-md bg-white/[0.04] p-2">
            <div className={`mb-1.5 h-1 w-6 rounded-full ${colors[1]}`} />
            <div className="h-2 w-full rounded-full bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Features() {
  const items = [
    { Icon: Sparkles, name: "AI Ad Generation", desc: "Generate scroll-stopping copy, visuals, and voiceovers tuned to each platform in seconds.", tone: "emerald" as const },
    { Icon: Share2, name: "Cross-Platform Publishing", desc: "Schedule and ship to Instagram, Facebook, and X from a single command center.", tone: "amber" as const },
    { Icon: BrainCircuit, name: "Self-Learning Analytics", desc: "Models retrain on your real performance data — every campaign makes the next one better.", tone: "emerald" as const },
  ];
  return (
    <section id="features" className="relative py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Built for the way<br /><span className="text-gradient-emerald">small teams ship</span></h2>
          <p className="mt-4 text-gray-400">Three pillars. Zero busywork. One unfair advantage.</p>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {items.map(({ Icon, name, desc, tone }, i) => (
            <motion.div key={name} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.1 }}>
              <GlassCard className="h-full p-6">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${tone === "emerald" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"} ring-1 ring-white/10`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-xl font-semibold">{name}</h3>
                <p className="mt-2 text-sm text-gray-400">{desc}</p>
                <MockMini tone={tone} />
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pipeline() {
  const steps = [
    { done: true, title: "Connect your social accounts", desc: "OAuth into IG, FB, and X in two clicks." },
    { done: true, title: "Upload product catalog", desc: "CSV, Shopify, or HubSpot — we ingest it all." },
    { done: true, title: "AI generates ad variants", desc: "Copy, visuals, and voiceovers across formats." },
    { done: false, title: "Review & publish campaigns", desc: "Approve, schedule, and ship — one click." },
    { done: false, title: "Track real-time performance", desc: "Live KPIs streamed from every platform." },
    { done: false, title: "AI optimizes next campaign", desc: "Models retrain nightly on your wins." },
  ];
  return (
    <section id="how" className="relative py-24">
      <div className="mx-auto max-w-3xl px-6">
        <div className="text-center">
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">A pipeline that <span className="text-gradient-emerald">runs itself</span></h2>
          <p className="mt-4 text-gray-400">From product to performance, automated end to end.</p>
        </div>
        <ol className="mt-12 space-y-1">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className={`flex h-7 w-7 items-center justify-center rounded-md ring-1 ${s.done ? "bg-emerald-500/20 ring-emerald-400/40 text-emerald-300 glow-emerald" : "bg-white/[0.03] ring-white/10 text-gray-500"}`}>
                  {s.done ? <Check className="h-3.5 w-3.5" /> : <span className="block h-2 w-2 rounded-sm bg-current opacity-50" />}
                </div>
                {i < steps.length - 1 && <div className={`my-1 w-px flex-1 ${s.done && steps[i + 1].done ? "bg-gradient-to-b from-emerald-400/60 to-emerald-400/10" : "bg-white/10"}`} />}
              </div>
              <div className="pb-8">
                <p className={`font-medium ${s.done ? "text-white" : "text-gray-400"}`}>{s.title}</p>
                <p className="text-sm text-gray-500">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pricing() {
  const tiers = [
    { name: "Free", price: "$0", period: "forever", features: ["5 campaigns / month", "1 platform", "Basic analytics", "Email support"], cta: "Start Free", highlight: false },
    { name: "Pro", price: "₹2,999", period: "per month", features: ["Unlimited campaigns", "All platforms", "AI recommendations", "A/B testing", "Priority support"], cta: "Upgrade to Pro", highlight: true },
    { name: "Enterprise", price: "₹9,999", period: "per month", features: ["Everything in Pro", "HubSpot CRM sync", "Dedicated support", "Custom AI models", "SSO & audit log"], cta: "Contact sales", highlight: false },
  ];
  return (
    <section id="pricing" className="relative py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Pricing that <span className="text-gradient-amber">scales with you</span></h2>
          <p className="mt-4 text-gray-400">Start free. Upgrade when you outgrow it.</p>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {tiers.map((t) => (
            <GlassCard key={t.name} strong={t.highlight}
              className={`relative flex flex-col p-7 ${t.highlight ? "ring-1 ring-emerald-400/40 glow-emerald" : ""}`}>
              {t.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-gradient px-3 py-0.5 text-[11px] font-semibold text-black">
                  MOST POPULAR
                </span>
              )}
              <h3 className="text-lg font-semibold">{t.name}</h3>
              <div className="mt-3 flex items-baseline gap-1">
                <span className={`text-5xl font-bold tabular-nums ${t.highlight ? "text-gradient-emerald" : "text-gradient"}`}>{t.price}</span>
                <span className="text-sm text-gray-500">/ {t.period}</span>
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-gray-300">
                    <Check className="h-4 w-4 text-emerald-400" /> {f}
                  </li>
                ))}
              </ul>
              <Button className={`mt-8 w-full ${t.highlight ? "bg-emerald-gradient text-black hover:opacity-90" : "bg-white/[0.06] hover:bg-white/[0.1]"}`}>
                {t.cta}
              </Button>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="relative mt-12 border-t border-white/5 py-12">
      <div className="mx-auto max-w-6xl px-6">
        <div className="rounded-3xl glass p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <Logo />
              <p className="mt-3 max-w-sm text-sm text-gray-400">Built with AI for small businesses. Generate, publish, and grow — on autopilot.</p>
              <div className="mt-5 flex gap-3 text-gray-500">
                <a href="#" className="hover:text-white"><Twitter className="h-4 w-4" /></a>
                <a href="#" className="hover:text-white"><Github className="h-4 w-4" /></a>
                <a href="#" className="hover:text-white"><Linkedin className="h-4 w-4" /></a>
              </div>
            </div>
            <div>
              <p className="mb-3 text-xs uppercase tracking-wider text-gray-500">Product</p>
              <ul className="space-y-2 text-sm text-gray-300">
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#pricing" className="hover:text-white">Pricing</a></li>
                <li><Link to="/dashboard" className="hover:text-white">Dashboard</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-3 text-xs uppercase tracking-wider text-gray-500">Company</p>
              <ul className="space-y-2 text-sm text-gray-300">
                <li><a href="#" className="hover:text-white">About</a></li>
                <li><a href="#" className="hover:text-white">Careers</a></li>
                <li><a href="#" className="hover:text-white">Privacy</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/5 pt-6 text-xs text-gray-500 md:flex-row">
            <p>© {new Date().getFullYear()} AdPulse. All rights reserved.</p>
            <p>Built with AI for small businesses.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function Landing() {
  return (
    <div className="relative min-h-screen">
      <Nav />
      <Hero />
      <TrustedBy />
      <Features />
      <Pipeline />
      <Pricing />
      <Footer />
    </div>
  );
}
