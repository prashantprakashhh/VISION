export type PersonaType = "FAMOUS" | "CUSTOM";

export interface Persona {
  id: string;
  name: string;
  type: PersonaType;
  description: string;
  image_url: string | null;
  traits: string[];
  teaching_style: string;
  famous_field: string | null;
  session_count: number;
  last_active_at: string | null;
  created_at: string;
}

export interface PersonaMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: string | null;
}

export interface PersonaSession {
  id: string;
  persona_id: string;
  persona_name: string;
  persona_image: string | null;
  topic: string | null;
  messages: PersonaMessage[];
  created_at: string;
  updated_at: string;
}

export interface PersonaSessionSummary {
  id: string;
  title: string;
  preview: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; session: PersonaSession }
  | { type: "error"; message: string };

export async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return typeof data.error === "string" ? data.error : typeof data.detail === "string" ? data.detail : fallback;
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
