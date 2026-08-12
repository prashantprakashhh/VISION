/** Browser-side persona chat history backed by localStorage. */

export interface StoredChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface StoredChatSession {
  sessionId: string;
  personaId: string;
  personaName: string;
  personaImage: string | null;
  personaField: string | null;
  topic: string | null;
  messages: StoredChatMessage[];
  createdAt: string;
  updatedAt: string;
}

const KEY = "vision_chat_history";
const MAX = 120;

function isClient() {
  return typeof window !== "undefined";
}

export function getAllSessions(): StoredChatSession[] {
  if (!isClient()) return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const sessions: StoredChatSession[] = JSON.parse(raw);
    return sessions.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export function upsertSession(session: StoredChatSession): void {
  if (!isClient()) return;
  try {
    const sessions = getAllSessions();
    const idx = sessions.findIndex((s) => s.sessionId === session.sessionId);
    if (idx >= 0) {
      sessions[idx] = session;
    } else {
      sessions.unshift(session);
    }
    localStorage.setItem(KEY, JSON.stringify(sessions.slice(0, MAX)));
  } catch {}
}

export function removeSession(sessionId: string): void {
  if (!isClient()) return;
  try {
    const sessions = getAllSessions().filter((s) => s.sessionId !== sessionId);
    localStorage.setItem(KEY, JSON.stringify(sessions));
  } catch {}
}
