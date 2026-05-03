import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useInView, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight, Check, Sparkles, Zap, Share2, BrainCircuit,
  Instagram, Facebook, Twitter, Github, Linkedin, TrendingUp,
  BarChart3, Cpu, Globe, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ap/glass-card";
import { Logo } from "@/components/ap/logo";
import { NeuralHero } from "@/components/ap/neural-hero";
import { trustedBrands } from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AdPulse — AI Marketing Command Center" },
      { name: "description", content: "Generate, publish, and optimize ads across Instagram, Facebook, and X with AI that learns from every campaign." },
    ],
  }),
  component: Landing,
});

/* ─── Utility ──────────────────────────────────────────────────── */
function useCountUp(target: number, inView: boolean, duration = 1800) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const step = target / (duration / 16);
    const id = setInterval(() => {
      start += step;
      if (start >= target) { setVal(target); clearInterval(id); }
      else setVal(Math.floor(start));
    }, 16);
    return () => clearInterval(id);
  }, [inView, target, duration]);
  return val;
}

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } }),
};

/* ─── Nav ───────────────────────────────────────────────────────── */
function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 32);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header className="fixed top-0 z-50 w-full px-4 py-4">
      <motion.div
        initial={false}
        animate={{ backgroundColor: scrolled ? "rgba(10,10,20,0.8)" : "transparent", backdropFilter: scrolled ? "blur(20px)" : "blur(0px)" }}
        transition={{ duration: 0.3 }}
        className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-white/[0.06] px-5 py-2.5"
      >
        <Logo />
        <nav className="hidden gap-7 text-sm text-gray-300 md:flex">
          {["features", "how", "pricing"].map((s) => (
            <a key={s} href={`#${s}`} className="capitalize hover:text-white transition-colors">{s === "how" ? "How it works" : s}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex text-gray-300 hover:text-white">
            <Link to="/sign-in">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald font-semibold">
            <Link to="/sign-up">Get started <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
          </Button>
        </div>
      </motion.div>
    </header>
  );
}

/* ─── Hero ──────────────────────────────────────────────────────── */
function Hero() {
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 0.4], [0, 80]);
  const opacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);

  const platforms = [
    { name: "Instagram", Icon: Instagram, c: "text-pink-400" },
    { name: "Facebook",  Icon: Facebook,  c: "text-blue-400" },
    { name: "X (Twitter)", Icon: Twitter, c: "text-sky-300" },
    { name: "HubSpot",   Icon: Share2,    c: "text-amber-400" },
    { name: "Google",    Icon: Globe,     c: "text-emerald-400" },
  ];

  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden pt-24">
      <NeuralHero />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background" />

      <motion.div style={{ y, opacity }} className="relative z-10 mx-auto max-w-4xl px-6 text-center">
        <motion.div variants={fadeUp} initial="hidden" animate="visible"
          className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
          <Sparkles className="h-3 w-3" />
          Now with self-learning ad optimization
        </motion.div>

        <motion.h1 variants={fadeUp} custom={1} initial="hidden" animate="visible"
          className="text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl lg:text-8xl">
          <span className="text-gradient">Your AI Marketing</span>
          <br />
          <span className="text-gradient-emerald">Command Center</span>
        </motion.h1>

        <motion.p variants={fadeUp} custom={2} initial="hidden" animate="visible"
          className="mx-auto mt-6 max-w-2xl text-lg text-gray-400 leading-relaxed">
          Generate, publish, and optimize ads across Instagram, Facebook, and X —
          powered by AI that learns from every campaign.
        </motion.p>

        <motion.div variants={fadeUp} custom={3} initial="hidden" animate="visible"
          className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald font-semibold px-8">
            <Link to="/sign-up">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="glass border-white/10 hover:bg-white/5 px-8">
            <Link to="/sign-in">Sign in to dashboard <ChevronRight className="ml-1.5 h-4 w-4" /></Link>
          </Button>
        </motion.div>

        <motion.div variants={fadeUp} custom={4} initial="hidden" animate="visible"
          className="mt-12 flex flex-wrap items-center justify-center gap-2.5">
          {platforms.map(({ name, Icon, c }) => (
            <div key={name} className="flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-xs text-gray-300">
              <Icon className={`h-3.5 w-3.5 ${c}`} /> {name}
            </div>
          ))}
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ─── Stats counter ─────────────────────────────────────────────── */
function StatItem({ value, suffix, label }: { value: number; suffix: string; label: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const count = useCountUp(value, inView);
  return (
    <div ref={ref} className="text-center">
      <p className="text-5xl font-bold tabular-nums text-gradient-emerald">
        {count.toLocaleString()}{suffix}
      </p>
      <p className="mt-2 text-sm text-gray-400">{label}</p>
    </div>
  );
}

function Stats() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const stats = [
    { value: 12400, suffix: "+", label: "Campaigns launched" },
    { value: 4,     suffix: ".2%",label: "Avg CTR improvement" },
    { value: 3,     suffix: ".8×", label: "Average ROAS" },
    { value: 99,    suffix: "%",  label: "Uptime SLA" },
  ];
  return (
    <section ref={ref} className="relative py-16">
      <motion.div variants={fadeUp} initial="hidden" animate={inView ? "visible" : "hidden"}
        className="mx-auto max-w-5xl px-6">
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-10">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => <StatItem key={s.label} {...s} />)}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

/* ─── Trusted by ────────────────────────────────────────────────── */
function TrustedBy() {
  const items = [...trustedBrands, ...trustedBrands];
  return (
    <section className="relative py-12">
      <div className="mx-auto max-w-6xl px-6">
        <p className="mb-7 text-center text-xs uppercase tracking-[0.25em] text-gray-600">Trusted by ambitious teams</p>
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.05] bg-white/[0.015] py-5">
          <div className="flex marquee gap-14 whitespace-nowrap">
            {items.map((b, i) => (
              <div key={i} className="flex items-center gap-2 text-sm font-semibold text-gray-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-gradient" /> {b}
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

/* ─── Features ──────────────────────────────────────────────────── */
function FeatureMockUI({ tone }: { tone: "emerald" | "amber" }) {
  const color = tone === "emerald" ? "bg-emerald-400" : "bg-amber-400";
  const bars = [40, 65, 50, 80, 55, 90, 70];
  return (
    <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
      <div className="mb-3 flex items-center gap-1.5">
        <div className="h-1.5 w-1.5 rounded-full bg-rose-400/60" />
        <div className="h-1.5 w-1.5 rounded-full bg-amber-400/60" />
        <div className="h-1.5 w-1.5 rounded-full bg-emerald-400/60" />
        <div className="ml-2 h-1 w-16 rounded-full bg-white/10" />
      </div>
      <div className="flex h-16 items-end gap-1 pb-1">
        {bars.map((h, i) => (
          <motion.div key={i} className={`flex-1 rounded-t-sm ${color}`}
            initial={{ height: 0 }} whileInView={{ height: `${h}%` }}
            transition={{ duration: 0.5, delay: i * 0.06, ease: "easeOut" }}
            viewport={{ once: true }} />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded bg-white/[0.04] px-2 py-1.5">
            <div className={`mb-1 h-0.5 w-5 rounded-full ${color}`} />
            <div className="h-1 w-full rounded-full bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Features() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const items = [
    { Icon: Sparkles, name: "AI Ad Generation", desc: "Generate scroll-stopping copy, visuals, and voiceovers tuned to each platform in seconds.", tone: "emerald" as const },
    { Icon: Share2, name: "Cross-Platform Publishing", desc: "Schedule and ship to Instagram, Facebook, and X from a single command center.", tone: "amber" as const },
    { Icon: BrainCircuit, name: "Self-Learning Analytics", desc: "Models retrain on your real performance data — every campaign makes the next one better.", tone: "emerald" as const },
  ];
  return (
    <section id="features" ref={ref} className="relative py-24">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div variants={fadeUp} initial="hidden" animate={inView ? "visible" : "hidden"}
          className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-emerald-400">What AdPulse does</p>
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">
            Built for the way<br /><span className="text-gradient-emerald">small teams ship</span>
          </h2>
          <p className="mt-4 text-gray-400">Three pillars. Zero busywork. One unfair advantage.</p>
        </motion.div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {items.map(({ Icon, name, desc, tone }, i) => (
            <motion.div key={name} variants={fadeUp} custom={i} initial="hidden" animate={inView ? "visible" : "hidden"}>
              <GlassCard className="group h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/15 hover:shadow-[0_12px_48px_-12px]"
                style={{ '--tw-shadow-color': tone === 'emerald' ? 'rgba(16,185,129,0.15)' : 'rgba(251,191,36,0.12)' } as any}>
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ring-1 ${
                  tone === "emerald" ? "bg-emerald-500/12 text-emerald-300 ring-emerald-400/20" : "bg-amber-500/12 text-amber-300 ring-amber-400/20"
                }`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-400">{desc}</p>
                <FeatureMockUI tone={tone} />
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Pipeline / How it works ───────────────────────────────────── */
function Pipeline() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });
  const steps = [
    { Icon: Globe,      title: "Connect accounts",          desc: "OAuth into IG, FB, and X in two clicks." },
    { Icon: Cpu,        title: "Upload product catalog",    desc: "CSV, Shopify, or HubSpot — we ingest it all." },
    { Icon: Sparkles,   title: "AI generates ad variants",  desc: "Copy, visuals, and voiceovers across formats." },
    { Icon: Share2,     title: "Review & publish",          desc: "Approve, schedule, and ship — one click." },
    { Icon: BarChart3,  title: "Track live performance",    desc: "KPIs streamed from every platform in real time." },
    { Icon: BrainCircuit, title: "AI optimizes next run",   desc: "Models retrain nightly on your wins." },
  ];
  return (
    <section id="how" ref={ref} className="relative py-24">
      <div className="mx-auto max-w-4xl px-6">
        <motion.div variants={fadeUp} initial="hidden" animate={inView ? "visible" : "hidden"} className="text-center">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-amber-400">The pipeline</p>
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">
            A pipeline that <span className="text-gradient-amber">runs itself</span>
          </h2>
          <p className="mt-4 text-gray-400">From product to performance, automated end to end.</p>
        </motion.div>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map(({ Icon, title, desc }, i) => (
            <motion.div key={title} variants={fadeUp} custom={i * 0.5} initial="hidden" animate={inView ? "visible" : "hidden"}>
              <div className="group relative rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 transition-all hover:border-white/10 hover:bg-white/[0.04]">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04] ring-1 ring-white/10">
                    <Icon className="h-4 w-4 text-emerald-300" />
                  </div>
                  <span className="font-mono text-xs text-gray-600">0{i + 1}</span>
                </div>
                <p className="font-semibold text-sm">{title}</p>
                <p className="mt-1 text-xs text-gray-500 leading-relaxed">{desc}</p>
                <div className="absolute inset-x-0 bottom-0 h-px rounded-full bg-gradient-to-r from-transparent via-emerald-400/20 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Pricing ───────────────────────────────────────────────────── */
function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const tiers = [
    {
      name: "Free", price: "₹0", period: "forever",
      features: ["3 campaigns / month", "50 AI ad generations", "1 connected platform", "Basic analytics"],
      cta: "Start Free", highlight: false,
    },
    {
      name: "Pro", price: "₹2,999", period: "per month",
      features: ["Unlimited campaigns", "All platforms", "2,000 AI generations", "A/B testing", "Kafka event pipeline", "Priority support"],
      cta: "Upgrade to Pro", highlight: true,
    },
    {
      name: "Enterprise", price: "₹9,999", period: "per month",
      features: ["Everything in Pro", "Dedicated Airflow", "Custom ML models", "SLA guarantee", "Dedicated manager"],
      cta: "Contact sales", highlight: false,
    },
  ];
  return (
    <section id="pricing" ref={ref} className="relative py-24">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div variants={fadeUp} initial="hidden" animate={inView ? "visible" : "hidden"}
          className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-emerald-400">Pricing</p>
          <h2 className="text-4xl font-bold tracking-tight md:text-5xl">
            Scales with you
          </h2>
          <p className="mt-4 text-gray-400">Start free. Upgrade when you outgrow it.</p>
        </motion.div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {tiers.map((t, i) => (
            <motion.div key={t.name} variants={fadeUp} custom={i} initial="hidden" animate={inView ? "visible" : "hidden"}>
              <div className={`relative flex h-full flex-col rounded-2xl border p-7 transition-all duration-300 hover:-translate-y-1 ${
                t.highlight
                  ? "border-emerald-400/40 bg-emerald-500/[0.04] shadow-[0_0_50px_-15px] shadow-emerald-400/25"
                  : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.12]"
              }`}>
                {t.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-gradient px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black">
                    Most popular
                  </span>
                )}
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wider text-gray-400">{t.name}</p>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className={`text-4xl font-bold tabular-nums ${t.highlight ? "text-gradient-emerald" : ""}`}>{t.price}</span>
                    <span className="text-sm text-gray-500">/ {t.period}</span>
                  </div>
                </div>
                <ul className="mt-6 flex-1 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-sm text-gray-300">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> {f}
                    </li>
                  ))}
                </ul>
                <Button asChild className={`mt-8 w-full font-semibold ${t.highlight ? "bg-emerald-gradient text-black hover:opacity-90 glow-emerald" : "border border-white/10 bg-white/[0.04] hover:bg-white/[0.08]"}`}>
                  <Link to="/sign-up">{t.cta}</Link>
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── CTA banner ────────────────────────────────────────────────── */
function CTA() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <section ref={ref} className="relative py-20">
      <div className="mx-auto max-w-4xl px-6">
        <motion.div variants={fadeUp} initial="hidden" animate={inView ? "visible" : "hidden"}>
          <div className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/10 via-transparent to-amber-500/5 p-12 text-center">
            <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full bg-amber-500/15 blur-3xl" />
            <div className="relative">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-400">Get started today</p>
              <h2 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">
                Your next campaign,<br /><span className="text-gradient-emerald">built in minutes.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-gray-400">
                Join 12,000+ small businesses already running AI-powered campaigns.
                No credit card required.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="bg-emerald-gradient text-black hover:opacity-90 glow-emerald font-semibold px-10">
                  <Link to="/sign-up">Start for free <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-white/10 bg-white/[0.03] hover:bg-white/[0.07] px-8">
                  <Link to="/sign-in">Sign in <TrendingUp className="ml-2 h-4 w-4" /></Link>
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ─── Footer ────────────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="border-t border-white/[0.05] py-12">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-gray-500 leading-relaxed">
              AI-powered marketing command center for small businesses. Generate, publish, and grow — on autopilot.
            </p>
            <div className="mt-5 flex gap-3 text-gray-600">
              {[Twitter, Github, Linkedin].map((Icon, i) => (
                <a key={i} href="#" className="hover:text-white transition-colors"><Icon className="h-4 w-4" /></a>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Product</p>
            <ul className="space-y-2 text-sm text-gray-400">
              {[["#features", "Features"], ["#pricing", "Pricing"], ["/dashboard", "Dashboard"]].map(([href, label]) => (
                <li key={label}><a href={href} className="hover:text-white transition-colors">{label}</a></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Company</p>
            <ul className="space-y-2 text-sm text-gray-400">
              {["About", "Careers", "Privacy", "Terms"].map((l) => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/[0.05] pt-6 text-xs text-gray-600 md:flex-row">
          <p>© {new Date().getFullYear()} AdPulse. All rights reserved.</p>
          <p>Built with AI · Powered by FastAPI · Secured by Clerk</p>
        </div>
      </div>
    </footer>
  );
}

/* ─── Page ──────────────────────────────────────────────────────── */
function Landing() {
  return (
    <div className="relative min-h-screen">
      <Nav />
      <Hero />
      <TrustedBy />
      <Stats />
      <Features />
      <Pipeline />
      <Pricing />
      <CTA />
      <Footer />
    </div>
  );
}
