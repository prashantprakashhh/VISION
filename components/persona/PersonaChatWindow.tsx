"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, Check, Copy, Loader2, Menu, MessageSquarePlus, RotateCcw, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Markdown } from "@/components/ui/Markdown";
import { PersonaAvatar } from "@/components/persona/PersonaAvatar";
import {
  errorMessage,
  timeAgo,
  type ChatStreamEvent,
  type Persona,
  type PersonaMessage,
  type PersonaSession,
  type PersonaSessionSummary,
} from "@/components/persona/types";
import { cn } from "@/lib/utils";

const MAX_MESSAGE = 2000;

function starters(persona: Persona): string[] {
  const subject = persona.famous_field ?? "this subject";
  return [
    `What's the one idea in ${subject} you wish every student understood?`,
    "Explain a concept I'm stuck on, step by step",
    "Quiz me with three quick questions",
    "Where do students usually go wrong in exams?",
  ];
}

/** Read an NDJSON response, invoking `onEvent` per line. */
async function readStream(res: Response, onEvent: (event: ChatStreamEvent) => void) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line) as ChatStreamEvent);
      newline = buffer.indexOf("\n");
    }
    if (done) break;
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer) as ChatStreamEvent);
}

export function PersonaChatWindow({ persona, onBack }: { persona: Persona; onBack: () => void }) {
  const [sessions, setSessions] = useState<PersonaSessionSummary[] | null>(null);
  const [session, setSession] = useState<PersonaSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [starting, setStarting] = useState(false);
  const [topic, setTopic] = useState("");
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [streamText, setStreamText] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ message: string; text: string } | null>(null);
  const [drawer, setDrawer] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busy = pending !== null;

  const loadSessions = useCallback(async () => {
    const res = await fetch(`/api/persona/${persona.id}/session`, { cache: "no-store" });
    setSessions(res.ok ? await res.json() : []);
  }, [persona.id]);

  useEffect(() => {
    void loadSessions();
    return () => abortRef.current?.abort();
  }, [loadSessions]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [session?.messages.length, pending, streamText, failure]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const resizeInput = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const openSession = async (id: string) => {
    if (busy || id === session?.id) return setDrawer(false);
    setLoadingSession(true);
    setFailure(null);
    setDrawer(false);
    try {
      const res = await fetch(`/api/persona/${persona.id}/session/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await errorMessage(res, "Couldn't open that conversation."));
      stickRef.current = true;
      setSession(await res.json());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't open that conversation.");
    } finally {
      setLoadingSession(false);
    }
  };

  const newConversation = () => {
    if (busy) return;
    setSession(null);
    setTopic("");
    setFailure(null);
    setDrawer(false);
  };

  const deleteSession = async (id: string) => {
    const res = await fetch(`/api/persona/${persona.id}/session/${id}`, { method: "DELETE" });
    if (!res.ok) return toast.error(await errorMessage(res, "Couldn't delete that conversation."));
    setSessions((current) => current?.filter((item) => item.id !== id) ?? null);
    if (session?.id === id) newConversation();
  };

  const createSession = async (sessionTopic?: string): Promise<PersonaSession | null> => {
    setStarting(true);
    try {
      const res = await fetch(`/api/persona/${persona.id}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: sessionTopic?.trim() || undefined }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "Couldn't start a conversation."));
      const created: PersonaSession = await res.json();
      stickRef.current = true;
      setSession(created);
      void loadSessions();
      return created;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't start a conversation.");
      return null;
    } finally {
      setStarting(false);
    }
  };

  const send = async (text: string, target: PersonaSession | null = session) => {
    const message = text.trim().slice(0, MAX_MESSAGE);
    if (!message || busy || !target) return;
    const controller = new AbortController();
    abortRef.current = controller;
    stickRef.current = true;
    setFailure(null);
    setPending(message);
    setStreamText("");
    setInput("");
    requestAnimationFrame(() => resizeInput(inputRef.current));

    let completed = false;
    try {
      const res = await fetch(`/api/persona/${persona.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: target.id, message }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(await errorMessage(res, "The tutor couldn't respond."));
      await readStream(res, (event) => {
        if (event.type === "delta") setStreamText((current) => (current ?? "") + event.text);
        else if (event.type === "done") {
          completed = true;
          setSession(event.session);
        } else throw new Error(event.message);
      });
      if (!completed) throw new Error("The connection dropped before the reply finished.");
      void loadSessions();
    } catch (error) {
      if (controller.signal.aborted) setInput(message);
      else setFailure({ message: error instanceof Error ? error.message : "The tutor couldn't respond.", text: message });
    } finally {
      abortRef.current = null;
      setPending(null);
      setStreamText(null);
      requestAnimationFrame(() => {
        resizeInput(inputRef.current);
        inputRef.current?.focus();
      });
    }
  };

  const startWith = async (text?: string) => {
    const created = await createSession(topic);
    if (created && text) await send(text, created);
  };

  const messages: PersonaMessage[] = session?.messages ?? [];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <button type="button" onClick={onBack} className="group flex items-center gap-1.5 text-xs text-neutral-500 transition-colors hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" /> All tutors
        </button>
        <button type="button" onClick={() => setDrawer(false)} className="rounded-md p-1 text-neutral-500 md:hidden" aria-label="Close conversations"><X className="h-4 w-4" /></button>
      </div>

      <div className="border-b border-line p-4">
        <div className="flex items-center gap-3">
          <PersonaAvatar name={persona.name} src={persona.image_url} size={48} className="rounded-2xl" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{persona.name}</p>
            <p className="truncate text-[11px] text-neutral-500">{[persona.famous_field, persona.teaching_style].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        {persona.traits.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {persona.traits.slice(0, 4).map((trait) => (
              <span key={trait} className="rounded border border-line-strong px-1.5 py-0.5 text-[10px] text-neutral-400">{trait}</span>
            ))}
          </div>
        )}
        <button type="button" onClick={newConversation} disabled={busy} className="btn-ghost mt-4 w-full justify-center gap-1.5 py-2 text-xs">
          <MessageSquarePlus className="h-3.5 w-3.5" /> New conversation
        </button>
      </div>

      <p className="eyebrow px-4 pb-1 pt-4">History</p>
      <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3 scrollbar-hide">
        {sessions === null ? (
          Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton mx-2 my-2 h-10 rounded-lg" />)
        ) : sessions.length === 0 ? (
          <p className="px-3 py-6 text-center text-[11px] text-neutral-600">Your conversations will appear here.</p>
        ) : (
          sessions.map((item) => {
            const active = item.id === session?.id;
            return (
              <div key={item.id} className={cn("group relative rounded-lg transition-colors", active ? "bg-surface-3 shadow-[inset_2px_0_0_var(--red)]" : "hover:bg-surface-2")}>
                <button type="button" onClick={() => openSession(item.id)} className="w-full px-3 py-2.5 pr-8 text-left">
                  <span className={cn("block truncate text-[12.5px] font-medium", active ? "text-white" : "text-neutral-300")}>{item.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-neutral-600">
                    {timeAgo(item.updated_at)}{item.message_count > 0 ? ` · ${item.message_count} question${item.message_count === 1 ? "" : "s"}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSession(item.id)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-600 opacity-0 transition hover:text-brand-ink focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={`Delete conversation ${item.title}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-9rem)] overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-lg)] md:h-[calc(100vh-7.5rem)]">
      {drawer && <button type="button" className="absolute inset-0 z-10 bg-black/70 animate-fade-in md:hidden" onClick={() => setDrawer(false)} aria-label="Close conversations" />}
      <aside className={cn("absolute inset-y-0 left-0 z-20 w-[85%] max-w-72 border-r border-line bg-canvas-raised transition-transform duration-300 ease-out-expo md:relative md:z-auto md:w-72 md:translate-x-0", drawer ? "translate-x-0" : "-translate-x-full")}>
        {sidebar}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setDrawer(true)} className="rounded-lg border border-line-strong p-2 text-neutral-400 md:hidden" aria-label="Open conversations"><Menu className="h-4 w-4" /></button>
            <PersonaAvatar name={persona.name} src={persona.image_url} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{persona.name}</p>
              <p className="truncate text-[11px] text-neutral-500">{session?.topic ? `Focus: ${session.topic}` : session ? "Open conversation" : "New conversation"}</p>
            </div>
          </div>
          {busy && <span className="flex items-center gap-2 text-[11px] text-neutral-500"><span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" />Responding</span>}
        </header>

        {!session ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6">
            {loadingSession ? (
              <Loader2 className="h-6 w-6 animate-spin text-neutral-600" />
            ) : (
              <div className="w-full max-w-lg animate-fade-up text-center">
                <PersonaAvatar name={persona.name} src={persona.image_url} size={72} className="mx-auto rounded-2xl" />
                <h2 className="mt-4 text-xl font-semibold tracking-tight text-white">Learn with {persona.name}</h2>
                <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-neutral-500">Set a focus for this conversation, or jump straight in with a starter.</p>
                <div className="mt-6 flex gap-2 text-left">
                  <input
                    className="input-field"
                    placeholder="Focus (optional), e.g. Electrostatics, Class 12"
                    value={topic}
                    maxLength={160}
                    onChange={(event) => setTopic(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && startWith()}
                    disabled={starting}
                  />
                  <button type="button" onClick={() => startWith()} disabled={starting} className="btn-primary shrink-0 px-4 text-sm">
                    {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Start"}
                  </button>
                </div>
                <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
                  {starters(persona).map((starter) => (
                    <button key={starter} type="button" onClick={() => startWith(starter)} disabled={starting} className="rounded-lg border border-line px-3 py-2.5 text-[12.5px] leading-snug text-neutral-400 transition-colors hover:border-brand/50 hover:bg-brand/5 hover:text-white disabled:opacity-50">
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-3xl space-y-6">
                {messages.map((message, index) => (
                  <ChatMessage key={`${index}-${message.timestamp ?? ""}`} message={message} persona={persona} />
                ))}
                {pending !== null && (
                  <>
                    <ChatMessage message={{ role: "user", content: pending }} persona={persona} />
                    <div className="flex gap-3 animate-fade-in">
                      <PersonaAvatar name={persona.name} src={persona.image_url} size={28} className="mt-0.5 rounded-lg" />
                      <div className="min-w-0 flex-1 pt-0.5">
                        {streamText ? (
                          <Markdown streaming>{streamText}</Markdown>
                        ) : (
                          <span className="flex h-6 items-center gap-1" aria-label={`${persona.name} is thinking`}>
                            {[0, 1, 2].map((dot) => <span key={dot} className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-500" style={{ animationDelay: `${dot * 160}ms` }} />)}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                )}
                {failure && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-brand/40 bg-brand/5 px-4 py-3 text-[13px] animate-fade-in">
                    <span className="text-neutral-300">{failure.message}</span>
                    <button type="button" onClick={() => send(failure.text)} className="btn-ghost shrink-0 gap-1.5 px-3 py-1.5 text-xs"><RotateCcw className="h-3.5 w-3.5" />Retry</button>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-line px-4 pb-4 pt-3 sm:px-8">
              <div className="mx-auto max-w-3xl">
                <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-canvas-raised p-2 transition-colors focus-within:border-brand/60">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={input}
                    maxLength={MAX_MESSAGE}
                    placeholder={`Ask ${persona.name.split(" ")[0]} anything…`}
                    onChange={(event) => {
                      setInput(event.target.value);
                      resizeInput(event.target);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        void send(input);
                      }
                    }}
                    disabled={busy}
                    className="max-h-[180px] min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed text-white outline-none placeholder:text-neutral-600 disabled:opacity-60"
                  />
                  {busy ? (
                    <button type="button" onClick={() => abortRef.current?.abort()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand/50 bg-brand/10 text-brand-ink transition hover:bg-brand/20" aria-label="Stop response">
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  ) : (
                    <button type="button" onClick={() => send(input)} disabled={!input.trim()} className="btn-primary h-9 w-9 shrink-0 justify-center p-0 disabled:opacity-30" aria-label="Send message">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="mt-2 text-center text-[10.5px] text-neutral-600">
                  Enter to send · Shift + Enter for a new line · AI tutors can make mistakes, so check important facts.
                </p>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function ChatMessage({ message, persona }: { message: PersonaMessage; persona: Persona }) {
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-line-strong bg-surface-3 px-4 py-2.5 text-sm leading-relaxed text-white">
          {message.content}
        </div>
      </div>
    );
  }

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="group flex gap-3 animate-fade-in">
      <PersonaAvatar name={persona.name} src={persona.image_url} size={28} className="mt-0.5 rounded-lg" />
      <div className="min-w-0 flex-1">
        <Markdown>{message.content}</Markdown>
        <div className="mt-1.5 flex items-center gap-3 text-[10.5px] text-neutral-600 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          {message.timestamp && <span>{timeAgo(message.timestamp)}</span>}
          <button type="button" onClick={copy} className="flex items-center gap-1 hover:text-white" aria-label="Copy reply">
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
