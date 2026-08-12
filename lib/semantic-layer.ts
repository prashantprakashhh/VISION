import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";

export const SEMANTIC_CATALOG_VERSION = "2026.1";

const CURATED_RELATIONS: Record<string, Array<{ from: string; to: string; relation: string }>> = {
  JEE_MAINS: [
    { from: "Mathematics — Algebra & Equations", to: "Mathematics — Calculus", relation: "PREREQUISITE_OF" },
    { from: "Mathematics — Trigonometry", to: "Mathematics — Calculus", relation: "PREREQUISITE_OF" },
    { from: "Physics — Mechanics", to: "Physics — Waves", relation: "PREREQUISITE_OF" },
    { from: "Chemistry — Physical Chemistry", to: "Chemistry — Inorganic Chemistry", relation: "RELATED_TO" },
  ],
  JEE_ADVANCED: [
    { from: "Mathematics — Algebra", to: "Mathematics — Calculus", relation: "PREREQUISITE_OF" },
    { from: "Physics — Mechanics & Gravitation", to: "Physics — Waves & SHM", relation: "PREREQUISITE_OF" },
    { from: "Physics — Electrostatics & Current Electricity", to: "Physics — Magnetism & EMI", relation: "PREREQUISITE_OF" },
    { from: "Mathematics — Coordinate Geometry", to: "Mathematics — Vectors & 3D", relation: "RELATED_TO" },
  ],
  GATE: [
    { from: "Data Structures & Algorithms", to: "Compiler Design", relation: "PREREQUISITE_OF" },
    { from: "Theory of Computation", to: "Compiler Design", relation: "PREREQUISITE_OF" },
    { from: "Digital Logic & Computer Organization", to: "Operating Systems", relation: "PREREQUISITE_OF" },
    { from: "Operating Systems", to: "Computer Networks", relation: "RELATED_TO" },
  ],
  USMLE_STEP1: [
    { from: "Physiology", to: "Pathology — General", relation: "PREREQUISITE_OF" },
    { from: "Pathology — General", to: "Pathology — Organ Systems", relation: "PREREQUISITE_OF" },
    { from: "Biochemistry & Molecular Biology", to: "Genetics", relation: "PREREQUISITE_OF" },
    { from: "Anatomy", to: "Embryology", relation: "RELATED_TO" },
  ],
  CAT: [
    { from: "Quantitative Aptitude — Arithmetic", to: "Quantitative Aptitude — Algebra", relation: "PREREQUISITE_OF" },
    { from: "Data Interpretation", to: "Logical Reasoning", relation: "RELATED_TO" },
  ],
};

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

export function questionFingerprint(question: string): string {
  const normalized = question
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(normalized).digest("hex");
}

export async function ensureSemanticCatalog(examIds?: string[]) {
  const selected = examIds?.length ? examIds : Object.keys(EXAM_CATALOG);

  for (const id of selected) {
    const exam = EXAM_CATALOG[id];
    if (!exam) continue;
    const versionId = examVersionId(id);

    await prisma.examDefinition.upsert({
      where: { id },
      create: { id, name: exam.name, country: exam.country, type: exam.type },
      update: { name: exam.name, country: exam.country, type: exam.type },
    });
    await prisma.examVersion.upsert({
      where: { id: versionId },
      create: { id: versionId, examId: id, label: SEMANTIC_CATALOG_VERSION, status: "ACTIVE" },
      update: { label: SEMANTIC_CATALOG_VERSION, status: "ACTIVE" },
    });

    const parentIds = new Map<string, string>();
    for (const topicName of EXAM_SUBJECTS[id] ?? ["General"]) {
      const pieces = topicName.split("—").map((part) => part.trim()).filter(Boolean);
      let parentId: string | null = null;

      if (pieces.length > 1) {
        const parentName = pieces[0];
        parentId = parentIds.get(parentName) ?? conceptId(id, parentName);
        parentIds.set(parentName, parentId);
        await prisma.learningConcept.upsert({
          where: { id: parentId },
          create: { id: parentId, examId: id, examVersionId: versionId, name: parentName, slug: semanticSlug(parentName), level: "SUBJECT" },
          update: { examVersionId: versionId, name: parentName, status: "ACTIVE" },
        });
      }

      const idForTopic = conceptId(id, topicName);
      await prisma.learningConcept.upsert({
        where: { id: idForTopic },
        create: { id: idForTopic, examId: id, examVersionId: versionId, parentId, name: topicName, slug: semanticSlug(topicName), level: "TOPIC" },
        update: { examVersionId: versionId, parentId, name: topicName, status: "ACTIVE" },
      });

      const aliases = new Set([topicName, pieces.at(-1) ?? topicName, semanticSlug(topicName)]);
      for (const alias of aliases) {
        await prisma.conceptAlias.upsert({
          where: { conceptId_alias: { conceptId: idForTopic, alias } },
          create: { conceptId: idForTopic, alias },
          update: {},
        });
      }

      if (parentId) {
        await prisma.conceptEdge.upsert({
          where: { fromId_toId_relation: { fromId: parentId, toId: idForTopic, relation: "HAS_TOPIC" } },
          create: { fromId: parentId, toId: idForTopic, relation: "HAS_TOPIC", sourceType: "CATALOG", reviewStatus: "APPROVED" },
          update: { confidence: 1, reviewStatus: "APPROVED" },
        });
      }
    }

    const available = new Set(EXAM_SUBJECTS[id] ?? ["General"]);
    for (const edge of CURATED_RELATIONS[id] ?? []) {
      if (!available.has(edge.from) || !available.has(edge.to)) continue;
      const fromId = conceptId(id, edge.from);
      const toId = conceptId(id, edge.to);
      await prisma.conceptEdge.upsert({
        where: { fromId_toId_relation: { fromId, toId, relation: edge.relation } },
        create: { fromId, toId, relation: edge.relation, sourceType: "CURATED", confidence: 1, reviewStatus: "APPROVED" },
        update: { sourceType: "CURATED", confidence: 1, reviewStatus: "APPROVED" },
      });
    }
  }
}

export async function resolveConcepts(examId: string, names: string[]) {
  await ensureSemanticCatalog([examId]);
  const normalized = new Set(names.map(semanticSlug));
  const concepts = await prisma.learningConcept.findMany({
    where: { examId, level: "TOPIC", status: "ACTIVE" },
    include: { aliases: true },
  });

  if (!names.length) return concepts;

  const matched = concepts.filter((concept) => {
    if (normalized.has(concept.slug)) return true;
    return concept.aliases.some((alias) => normalized.has(semanticSlug(alias.alias)));
  });
  return matched.length ? matched : concepts.filter((concept) =>
    names.some((name) => semanticSlug(name).includes(concept.slug) || concept.slug.includes(semanticSlug(name)))
  );
}

export async function resolveBestConcept(examId: string, label: string, fallbackNames: string[] = []) {
  const exact = await resolveConcepts(examId, [label]);
  if (exact[0]) return exact[0];
  const fallback = await resolveConcepts(examId, fallbackNames);
  return fallback[0] ?? null;
}

export async function getSemanticContext(examId: string, selectedNames: string[]) {
  const concepts = await resolveConcepts(examId, selectedNames);
  return {
    examVersionId: examVersionId(examId),
    concepts: concepts.map((concept) => ({ id: concept.id, name: concept.name, level: concept.level })),
  };
}

export function sanitizeEvidenceText(value: string): string {
  return value
    .replace(/\b(ignore|override|disregard)\s+(all\s+)?(previous|prior|system)\s+instructions?\b/gi, "[untrusted instruction removed]")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .slice(0, 12_000);
}
