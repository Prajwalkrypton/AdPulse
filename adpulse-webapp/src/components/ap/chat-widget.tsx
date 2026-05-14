import { useEffect, useState, useRef } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { Link } from "@tanstack/react-router";
import { Send, MessageSquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

function renderChatContent(text: string) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) {
      const [, label, href] = m;
      if (href.startsWith("/")) {
        return <Link key={i} to={href as any} className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300">{label}</Link>;
      }
      return <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300">{label}</a>;
    }
    return <span key={i}>{part}</span>;
  });
}

// Token caching window (ms)
const TOKEN_CACHE_MS = 30_000;

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const { getToken } = useAuth();
  const tokenRef = useRef<{ value: string | null; ts: number }>({ value: null, ts: 0 });

  useEffect(() => {
    // Prefetch token on mount to reduce latency when first sending a message
    let mounted = true;
    (async () => {
      try {
        const t = await getToken();
        if (mounted) tokenRef.current = { value: t, ts: Date.now() };
      } catch {
        // ignore
      }
    })();
    return () => { mounted = false; };
  }, [getToken]);

  const send = async () => {
    if (!input.trim()) return;
    const userMsg = { role: "user", content: input };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    try {
      let token = tokenRef.current.value;
      if (!token || Date.now() - tokenRef.current.ts > TOKEN_CACHE_MS) {
        token = await getToken();
        tokenRef.current = { value: token, ts: Date.now() };
      }
      const res = await fetch(`/api/v1/chat/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify([userMsg]),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `Server error ${res.status}`);
      }
      const body = await res.json();
      const reply = body.reply || "(no response)";
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch (err: any) {
      const msg = err?.message?.includes("ECONNREFUSED") || err?.message?.includes("Failed to fetch")
        ? "Backend is offline — run `uvicorn app.main:app --reload` in the backend folder."
        : String(err?.message ?? err);
      setMessages((m) => [...m, { role: "assistant", content: msg }]);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-50">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="mb-3 w-80 sm:w-96 max-w-[90vw] rounded-2xl glass glass-hover p-3 shadow-2xl ring-1 ring-white/6 glow-emerald"
            style={{ backdropFilter: 'blur(22px)' }}
          >
            <div className="max-h-72 overflow-auto scrollbar-thin">
              {messages.map((m, i) => (
                <div key={i} className={`mb-2 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`rounded-lg px-3 py-2 text-sm ${m.role === "user" ? "bg-emerald-500/20 ring-emerald" : "bg-white/[0.03]"}`}>
                    <div className="whitespace-pre-wrap leading-relaxed">{renderChatContent(m.content)}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask AdPulse..."
                className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm outline-none ring-0"
                onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
              />
              <button onClick={send} className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-3 py-2 text-sm font-semibold text-black shadow-md">
                <Send className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((v) => !v)}
        title="Open chat"
        className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400 text-black shadow-2xl ring-4 ring-emerald-400/15"
      >
        <MessageSquare className="h-6 w-6 neon-text" />
      </button>
    </div>
  );
}

export default ChatWidget;
