/** Pure identifier helpers shared by the semantic layer, the curriculum graph and RDF export. */
export const SEMANTIC_CATALOG_VERSION = "2026.2";

export function semanticSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function examVersionId(examId: string): string {
  return `exam-version:${semanticSlug(examId)}:${SEMANTIC_CATALOG_VERSION}`;
}

export function conceptId(examId: string, canonicalName: string): string {
  return `concept:${semanticSlug(examId)}:${semanticSlug(canonicalName)}`;
}

/** "Physics — Laws of Motion" → { subject: "Physics", topic: "Laws of Motion" } */
export function splitTopicLabel(label: string): { subject: string | null; topic: string } {
  const pieces = label.split("—").map((part) => part.trim()).filter(Boolean);
  return pieces.length > 1 ? { subject: pieces[0], topic: pieces.slice(1).join(" ") } : { subject: null, topic: label.trim() };
}

/** Topic lists persist in a single column; syllabus labels contain commas, so use a middle dot. */
const TOPIC_DELIMITER = " · ";

export function joinTopics(topics: string[]): string {
  return topics.map((topic) => topic.replaceAll("·", "-").trim()).filter(Boolean).join(TOPIC_DELIMITER);
}

/** Inverse of joinTopics; rows written before the delimiter change are comma-separated. */
export function splitTopics(value: string | null | undefined): string[] {
  if (!value) return [];
  return (value.includes("·") ? value.split("·") : value.split(",")).map((topic) => topic.trim()).filter(Boolean);
}
