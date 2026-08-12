import { questionFingerprint } from "@/lib/semantic-layer";

function normalizeToken(token: string): string {
  const irregular: Record<string, string> = {
    spherical: "sphere",
    spheres: "sphere",
    charged: "charge",
    charges: "charge",
    using: "use",
    used: "use",
    applies: "apply",
    applied: "apply",
  };
  if (irregular[token]) return irregular[token];
  if (token.endsWith("ies") && token.length > 5) return `${token.slice(0, -3)}y`;
  if (token.endsWith("ed") && token.length > 5) return token.endsWith("eed") ? token.slice(0, -1) : token.endsWith("ged") ? token.slice(0, -1) : token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 4) return token.slice(0, -1);
  return token;
}

function tokens(value: string): Set<string> {
  return new Set(value.toLowerCase().replace(/<[^>]+>/g, " ").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((item) => item.length > 2).map(normalizeToken));
}

export function semanticOverlap(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const jaccard = intersection / (a.size + b.size - intersection);
  const containment = intersection / Math.min(a.size, b.size);
  return Math.max(jaccard, containment * 0.9);
}

export function filterDuplicateQuestions<T extends { question: string }>(questions: T[], existing: Array<{ questionText: string; fingerprint: string | null }>) {
  const accepted: Array<T & { fingerprint: string }> = [];
  const rejected: Array<{ question: string; reason: string }> = [];
  const exact = new Set(existing.map((item) => item.fingerprint ?? questionFingerprint(item.questionText)));
  const comparison = existing.map((item) => item.questionText);

  for (const candidate of questions) {
    const fingerprint = questionFingerprint(candidate.question);
    if (exact.has(fingerprint)) {
      rejected.push({ question: candidate.question, reason: "EXACT_DUPLICATE" });
      continue;
    }
    const nearDuplicate = [...comparison, ...accepted.map((item) => item.question)].some((text) => semanticOverlap(candidate.question, text) >= 0.72);
    if (nearDuplicate) {
      rejected.push({ question: candidate.question, reason: "NEAR_DUPLICATE" });
      continue;
    }
    exact.add(fingerprint);
    accepted.push({ ...candidate, fingerprint });
  }
  return { accepted, rejected };
}
