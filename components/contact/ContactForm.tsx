"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function ContactForm() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send message");
      setSent(true);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message");
    } finally { setSending(false); }
  }

  if (sent) return <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-8 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" /><h3 className="mt-4 text-lg font-bold text-white">Message received</h3><p className="mt-2 text-sm text-white/40">The VISION team will reply to your email.</p><button className="btn-ghost mt-5" onClick={() => setSent(false)}>Send another</button></div>;

  return <form className="grid gap-5" onSubmit={submit}>
    <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
    <div className="grid gap-5 sm:grid-cols-2"><label className="grid gap-2 text-sm font-medium text-white/70">Name<input name="name" required minLength={2} maxLength={100} type="text" placeholder="Your name" className="input-field" /></label><label className="grid gap-2 text-sm font-medium text-white/70">Email<input name="email" required maxLength={200} type="email" placeholder="you@example.com" className="input-field" /></label></div>
    <label className="grid gap-2 text-sm font-medium text-white/70">Subject<input name="subject" required minLength={3} maxLength={160} type="text" placeholder="How can we help?" className="input-field" /></label>
    <label className="grid gap-2 text-sm font-medium text-white/70">Message<textarea name="message" required minLength={10} maxLength={4000} rows={5} placeholder="Tell us what you need..." className="input-field resize-none" /></label>
    {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-200">{error}</p>}
    <button type="submit" disabled={sending} className="btn-primary justify-center py-3">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{sending ? "Sending…" : "Send message"}</button>
  </form>;
}
