import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";
import { SEMANTIC_CATALOG_VERSION, conceptId, examVersionId, semanticSlug, splitTopicLabel } from "@/lib/semantic-ids";
import { CORE_SCHEME_ID, curriculumGraph, type DerivationRule } from "@/lib/curriculum/graph";

export { SEMANTIC_CATALOG_VERSION, conceptId, examVersionId, semanticSlug };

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

export function questionFingerprint(question: string): string {
  const normalized = question
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(normalized).digest("hex");
}

interface ConceptRow {
  id: string;
  examId: string;
  examVersionId: string;
  parentId: string | null;
  name: string;
  slug: string;
  level: "SUBJECT" | "TOPIC" | "FAMILY";
  description: string | null;
}

interface EdgeRow {
  fromId: string;
  toId: string;
  relation: string;
  weight: number;
  confidence: number;
  sourceType: string;
}

interface Materialization {
  exams: Array<{ id: string; name: string; country: string; type: string }>;
  concepts: ConceptRow[];
  aliases: Array<{ conceptId: string; alias: string }>;
  edges: EdgeRow[];
}

const CHUNK = 400;
const SCHOOL_SCOPE = "__school_curriculum__";
const materializedScopes = new Set<string>();
const inflightScopes = new Map<string, Promise<void>>();

function chunks<T>(items: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
}

function topicAliases(conceptIdValue: string, label: string) {
  const { topic } = splitTopicLabel(label);
  return [...new Set([label, topic, semanticSlug(label)])].map((alias) => ({ conceptId: conceptIdValue, alias }));
}

function competitiveMaterialization(examId: string): Materialization {
  const exam = EXAM_CATALOG[examId];
  const versionId = examVersionId(examId);
  const concepts = new Map<string, ConceptRow>();
  const aliases: Materialization["aliases"] = [];
  const edges: EdgeRow[] = [];
  const labels = EXAM_SUBJECTS[examId] ?? ["General"];

  for (const label of labels) {
    const { subject } = splitTopicLabel(label);
    const parentId = subject ? conceptId(examId, subject) : null;
    if (subject && parentId && !concepts.has(parentId)) {
      concepts.set(parentId, { id: parentId, examId, examVersionId: versionId, parentId: null, name: subject, slug: semanticSlug(subject), level: "SUBJECT", description: null });
    }
    const id = conceptId(examId, label);
    concepts.set(id, { id, examId, examVersionId: versionId, parentId, name: label, slug: semanticSlug(label), level: "TOPIC", description: null });
    aliases.push(...topicAliases(id, label));
    if (parentId) edges.push({ fromId: parentId, toId: id, relation: "HAS_TOPIC", weight: 1, confidence: 1, sourceType: "CATALOG" });
  }

  const available = new Set(labels);
  for (const edge of CURATED_RELATIONS[examId] ?? []) {
    if (!available.has(edge.from) || !available.has(edge.to)) continue;
    edges.push({ fromId: conceptId(examId, edge.from), toId: conceptId(examId, edge.to), relation: edge.relation, weight: 1, confidence: 1, sourceType: "CURATED" });
  }

  return { exams: [{ id: examId, name: exam.name, country: exam.country, type: exam.type }], concepts: [...concepts.values()], aliases, edges };
}

const RULE_SOURCE: Record<DerivationRule, string> = {
  SYLLABUS: "CATALOG",
  ONTOLOGY: "ONTOLOGY",
  VERTICAL_PROGRESSION: "RULE:VERTICAL_PROGRESSION",
  FAMILY_PREREQUISITE: "RULE:FAMILY_PREREQUISITE",
  CROSS_BOARD_ALIGNMENT: "RULE:CROSS_BOARD_ALIGNMENT",
  KEYWORD_CLASSIFIER: "RULE:KEYWORD_CLASSIFIER",
};

/** Every CBSE / ICSE / ISC class plus the board-independent concept families, as one connected graph. */
function schoolMaterialization(): Materialization {
  const graph = curriculumGraph();
  const coreVersion = examVersionId(CORE_SCHEME_ID);
  const exams: Materialization["exams"] = [{ id: CORE_SCHEME_ID, name: "VISION Core Concept Scheme", country: "Any", type: "Concept Scheme" }];
  for (const exam of Object.values(EXAM_CATALOG)) {
    if (exam.school) exams.push({ id: exam.id, name: exam.name, country: exam.country, type: exam.type });
  }

  const concepts: ConceptRow[] = [
    ...graph.families.map(({ id, family }) => ({ id, examId: CORE_SCHEME_ID, examVersionId: coreVersion, parentId: null, name: family.label, slug: semanticSlug(family.id), level: "FAMILY" as const, description: `${family.domain} · ${family.id}` })),
    ...graph.subjects.map((subject) => ({ id: subject.id, examId: subject.examId, examVersionId: examVersionId(subject.examId), parentId: null, name: subject.name, slug: semanticSlug(subject.name), level: "SUBJECT" as const, description: `${subject.board} Class ${subject.grade}` })),
    ...graph.topics.map((topic) => ({ id: topic.id, examId: topic.examId, examVersionId: examVersionId(topic.examId), parentId: topic.subjectId, name: topic.label, slug: semanticSlug(topic.label), level: "TOPIC" as const, description: `${topic.board} Class ${topic.grade} · ${topic.subject}` })),
  ];
  const aliases = graph.topics.flatMap((topic) => topicAliases(topic.id, topic.label));
  const edges = graph.edges.map((edge) => ({ fromId: edge.fromId, toId: edge.toId, relation: edge.relation, weight: edge.weight, confidence: edge.confidence, sourceType: RULE_SOURCE[edge.rule] }));
  return { exams, concepts, aliases, edges };
}

/**
 * Idempotent, set-based write of a materialisation: inserts what is missing, updates what drifted and
 * retracts derived edges that the current rules no longer produce. Curated and learned edges are never touched.
 */
async function writeMaterialization({ exams, concepts, aliases, edges }: Materialization) {
  for (const exam of exams) {
    const versionId = examVersionId(exam.id);
    await prisma.examDefinition.upsert({ where: { id: exam.id }, create: exam, update: { name: exam.name, country: exam.country, type: exam.type } });
    // BUILDING until every row is written, so an interrupted run is retried instead of trusted.
    await prisma.examVersion.upsert({
      where: { id: versionId },
      create: { id: versionId, examId: exam.id, label: SEMANTIC_CATALOG_VERSION, status: "BUILDING" },
      update: { label: SEMANTIC_CATALOG_VERSION, status: "BUILDING" },
    });
  }

  const ids = concepts.map((concept) => concept.id);
  const existing = new Map<string, { name: string; parentId: string | null; examVersionId: string | null; description: string | null; status: string }>();
  for (const batch of chunks(ids)) {
    for (const row of await prisma.learningConcept.findMany({ where: { id: { in: batch } }, select: { id: true, name: true, parentId: true, examVersionId: true, description: true, status: true } })) {
      existing.set(row.id, row);
    }
  }

  // Parents before children so the hierarchy foreign key is always satisfied.
  for (const level of ["FAMILY", "SUBJECT", "TOPIC"] as const) {
    const missing = concepts.filter((concept) => concept.level === level && !existing.has(concept.id));
    for (const batch of chunks(missing)) await prisma.learningConcept.createMany({ data: batch });
  }
  const drifted = concepts.filter((concept) => {
    const current = existing.get(concept.id);
    return current && (current.name !== concept.name || current.parentId !== concept.parentId || current.examVersionId !== concept.examVersionId || current.description !== concept.description || current.status !== "ACTIVE");
  });
  for (const batch of chunks(drifted, 100)) {
    await prisma.$transaction(batch.map((concept) => prisma.learningConcept.update({ where: { id: concept.id }, data: { name: concept.name, parentId: concept.parentId, examVersionId: concept.examVersionId, description: concept.description, status: "ACTIVE" } })));
  }

  const aliasKeys = new Set<string>();
  for (const batch of chunks(ids)) {
    for (const row of await prisma.conceptAlias.findMany({ where: { conceptId: { in: batch } }, select: { conceptId: true, alias: true } })) aliasKeys.add(`${row.conceptId}|${row.alias}`);
  }
  const newAliases = aliases.filter((alias) => !aliasKeys.has(`${alias.conceptId}|${alias.alias}`));
  for (const batch of chunks(newAliases)) await prisma.conceptAlias.createMany({ data: batch });

  const edgeKey = (edge: { fromId: string; toId: string; relation: string }) => `${edge.fromId}|${edge.toId}|${edge.relation}`;
  const desired = new Map(edges.map((edge) => [edgeKey(edge), edge]));
  const existingEdges = new Map<string, { id: string; weight: number; confidence: number; sourceType: string; reviewStatus: string }>();
  for (const batch of chunks(ids)) {
    for (const row of await prisma.conceptEdge.findMany({ where: { fromId: { in: batch } }, select: { id: true, fromId: true, toId: true, relation: true, weight: true, confidence: true, sourceType: true, reviewStatus: true } })) {
      existingEdges.set(edgeKey(row), row);
    }
  }

  const toCreate = [...desired.entries()].filter(([key]) => !existingEdges.has(key)).map(([, edge]) => ({ ...edge, reviewStatus: "APPROVED" }));
  for (const batch of chunks(toCreate)) await prisma.conceptEdge.createMany({ data: batch });

  const toUpdate = [...desired.entries()].flatMap(([key, edge]) => {
    const current = existingEdges.get(key);
    return current && (current.weight !== edge.weight || current.confidence !== edge.confidence || current.sourceType !== edge.sourceType || current.reviewStatus !== "APPROVED") ? [{ id: current.id, edge }] : [];
  });
  for (const batch of chunks(toUpdate, 100)) {
    await prisma.$transaction(batch.map(({ id, edge }) => prisma.conceptEdge.update({ where: { id }, data: { weight: edge.weight, confidence: edge.confidence, sourceType: edge.sourceType, reviewStatus: "APPROVED" } })));
  }

  const derivedSources = new Set(Object.values(RULE_SOURCE));
  const retracted = [...existingEdges.entries()].filter(([key, row]) => !desired.has(key) && derivedSources.has(row.sourceType) && row.sourceType !== "CATALOG").map(([, row]) => row.id);
  for (const batch of chunks(retracted)) await prisma.conceptEdge.deleteMany({ where: { id: { in: batch } } });

  for (const exam of exams) {
    const versionId = examVersionId(exam.id);
    await prisma.examVersion.updateMany({ where: { examId: exam.id, id: { not: versionId }, status: "ACTIVE" }, data: { status: "SUPERSEDED" } });
    await prisma.examVersion.update({ where: { id: versionId }, data: { status: "ACTIVE" } });
  }
}

async function materializeOnce(scope: string, versionProbe: string, build: () => Materialization) {
  if (materializedScopes.has(scope)) return;
  const pending = inflightScopes.get(scope);
  if (pending) return pending;

  const task = (async () => {
    const version = await prisma.examVersion.findUnique({ where: { id: versionProbe }, select: { status: true } });
    if (version?.status !== "ACTIVE") await writeMaterialization(build());
    materializedScopes.add(scope);
  })().finally(() => inflightScopes.delete(scope));
  inflightScopes.set(scope, task);
  return task;
}

/**
 * Materialise the concept scheme for the requested exams. Cheap after the first call per process:
 * a version probe skips the write entirely when the catalog version is already active in the database.
 * Requesting any school exam materialises the whole CBSE / ICSE / ISC graph so cross-board edges resolve.
 */
export async function ensureSemanticCatalog(examIds?: string[], options: { force?: boolean } = {}) {
  const selected = (examIds?.length ? examIds : Object.keys(EXAM_CATALOG)).filter((id) => EXAM_CATALOG[id]);
  if (options.force) {
    materializedScopes.clear();
    for (const id of selected.filter((value) => !EXAM_CATALOG[value].school)) await writeMaterialization(competitiveMaterialization(id));
    if (selected.some((id) => EXAM_CATALOG[id].school)) await writeMaterialization(schoolMaterialization());
    return;
  }
  for (const id of selected.filter((value) => !EXAM_CATALOG[value].school)) {
    await materializeOnce(id, examVersionId(id), () => competitiveMaterialization(id));
  }
  if (selected.some((id) => EXAM_CATALOG[id].school)) {
    // The core scheme flips to ACTIVE only after the whole school graph is written, so it doubles as the probe.
    await materializeOnce(SCHOOL_SCOPE, examVersionId(CORE_SCHEME_ID), schoolMaterialization);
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
