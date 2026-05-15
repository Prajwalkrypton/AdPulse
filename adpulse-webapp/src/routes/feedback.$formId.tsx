import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/feedback/$formId")({
  head: () => ({ meta: [{ title: "Feedback – AdPulse" }] }),
  component: FeedbackFormPage,
});

const API = (import.meta.env.VITE_API_URL ?? "") + "/api/v1";

const PLATFORM_OPTIONS = ["Instagram", "Twitter / X", "Facebook", "LinkedIn", "Other"];

function FeedbackFormPage() {
  const { formId } = Route.useParams();
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", social_platform: "" });
  const [submitted, setSubmitted] = useState(false);

  const { data: schema, isLoading } = useQuery({
    queryKey: ["feedback-form", formId],
    queryFn: async () => {
      const r = await fetch(`${API}/crm/feedback/${formId}`);
      if (!r.ok) throw new Error("Form not found");
      return r.json();
    },
  });

  const submit = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${API}/crm/feedback/${formId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error("Submission failed");
      return r.json();
    },
    onSuccess: () => setSubmitted(true),
  });

  const fields: string[] = schema?.fields ?? ["name", "email", "phone", "message", "social_platform"];
  const has = (f: string) => fields.includes(f);

  return (
    <div className="min-h-screen bg-[#0B0F14] flex items-center justify-center p-4">
      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md"
      >
        {/* Logo */}
        <div className="mb-6 text-center">
          <span className="text-2xl font-bold tracking-tight text-white">Ad<span className="text-emerald-400">Pulse</span></span>
        </div>

        <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-6 backdrop-blur-xl">
          {isLoading ? (
            <div className="space-y-3 py-8">
              {[70, 50, 90, 60].map((w, i) => (
                <div key={i} className="h-4 animate-pulse rounded-full bg-white/8" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {submitted ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center py-10 text-center gap-4"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
                    <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white">Thank you!</h2>
                  <p className="text-sm text-gray-400">We've received your details and will be in touch shortly.</p>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}
                  className="space-y-4"
                >
                  <div className="mb-5">
                    <h1 className="text-xl font-bold text-white">{schema?.title ?? "Get in Touch"}</h1>
                    {schema?.description && (
                      <p className="mt-1 text-sm text-gray-400">{schema.description}</p>
                    )}
                  </div>

                  {has("name") && (
                    <Field label="Full Name" required>
                      <input
                        type="text" required placeholder="Priya Sharma"
                        value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        className={inputCls}
                      />
                    </Field>
                  )}

                  {has("email") && (
                    <Field label="Email" required>
                      <input
                        type="email" required placeholder="you@example.com"
                        value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                        className={inputCls}
                      />
                    </Field>
                  )}

                  {has("phone") && (
                    <Field label="Phone">
                      <input
                        type="tel" placeholder="+91 98765 43210"
                        value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                        className={inputCls}
                      />
                    </Field>
                  )}

                  {has("social_platform") && (
                    <Field label="Where did you find us?">
                      <select
                        value={form.social_platform}
                        onChange={e => setForm(f => ({ ...f, social_platform: e.target.value }))}
                        className={cn(inputCls, "appearance-none")}
                      >
                        <option value="">Select platform…</option>
                        {PLATFORM_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </Field>
                  )}

                  {has("message") && (
                    <Field label="Message">
                      <textarea
                        rows={3} placeholder="Tell us what you're looking for…"
                        value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                        className={cn(inputCls, "resize-none")}
                      />
                    </Field>
                  )}

                  {submit.isError && (
                    <p className="text-xs text-rose-400">Submission failed — please try again.</p>
                  )}

                  <button
                    type="submit"
                    disabled={submit.isPending}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 transition-colors disabled:opacity-60"
                  >
                    {submit.isPending
                      ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</>
                      : <><Send className="h-4 w-4" /> Submit</>
                    }
                  </button>

                  <p className="text-center text-[10px] text-gray-600">
                    Powered by <span className="text-emerald-500">AdPulse</span>
                  </p>
                </motion.form>
              )}
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-gray-400">
        {label}{required && <span className="ml-0.5 text-rose-400">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-white/8 bg-white/5 px-3 py-2.5 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30 transition-colors";
