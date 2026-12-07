import { BOARDS, type BoardId, type Grade, type TrackId, schoolExamId } from "./boards";
import { CONCEPT_FAMILIES, FAMILY_BY_ID, classifyTopic, type ConceptFamily } from "./families";
import { SYLLABUS } from "./syllabus";
import { conceptId, semanticSlug } from "@/lib/semantic-ids";

/** Exam id under which board-independent concept families are materialised. */
export const CORE_SCHEME_ID = "VISION_CORE";

export type CurriculumRelation = "HAS_TOPIC" | "PREREQUISITE_OF" | "ALIGNS_WITH" | "BROAD_MATCH";

/** Provenance of every derived edge; serialised to the graph as `sourceType` and to RDF as prov:wasGeneratedBy. */
export type DerivationRule = "SYLLABUS" | "VERTICAL_PROGRESSION" | "FAMILY_PREREQUISITE" | "CROSS_BOARD_ALIGNMENT" | "KEYWORD_CLASSIFIER" | "ONTOLOGY";

export interface CurriculumSubject {
  id: string;
  examId: string;
  board: BoardId;
  grade: Grade;
  name: string;
}

export interface CurriculumTopic {
  id: string;
  examId: string;
  board: BoardId;
  track: TrackId;
  grade: Grade;
  subject: string;
  subjectId: string;
  topic: string;
  /** Catalog label used by the semantic layer: "Subject — Topic". */
  label: string;
  familyId: string | null;
}

export interface CurriculumFamilyNode {
  id: string;
  family: ConceptFamily;
}

export interface CurriculumEdge {
  fromId: string;
  toId: string;
  relation: CurriculumRelation;
  confidence: number;
  weight: number;
  rule: DerivationRule;
}

export interface CurriculumGraph {
  subjects: CurriculumSubject[];
  topics: CurriculumTopic[];
  families: CurriculumFamilyNode[];
  edges: CurriculumEdge[];
}

const STOPWORDS = new Set(["and", "the", "of", "in", "a", "an", "its", "their", "to", "on", "with", "for", "some", "our", "introduction", "study"]);
const MAX_GRADE_GAP = 3;

function tokens(value: string): Set<string> {
  return new Set(semanticSlug(value).split("-").filter((token) => token.length > 2 && !STOPWORDS.has(token)));
}

function jaccard(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
}

const round = (value: number) => Math.round(value * 100) / 100;

export function familyNodeId(familyId: string): string {
  return conceptId(CORE_SCHEME_ID, familyId);
}

/**
 * Derive the full curriculum graph from the syllabus tables.
 * Deterministic: the same syllabus always yields the same nodes, edges and confidences.
 */
export function buildCurriculumGraph(): CurriculumGraph {
  const subjects: CurriculumSubject[] = [];
  const topics: CurriculumTopic[] = [];

  for (const board of Object.values(BOARDS)) {
    for (const grade of board.grades) {
      const examId = schoolExamId(board.id, grade);
      for (const [subject, topicNames] of Object.entries(SYLLABUS[board.id][grade] ?? {})) {
        const subjectId = conceptId(examId, subject);
        subjects.push({ id: subjectId, examId, board: board.id, grade, name: subject });
        for (const topic of topicNames) {
          const label = `${subject} — ${topic}`;
          topics.push({
            id: conceptId(examId, label),
            examId,
            board: board.id,
            track: board.track,
            grade,
            subject,
            subjectId,
            topic,
            label,
            familyId: classifyTopic(subject, topic)?.id ?? null,
          });
        }
      }
    }
  }

  const edges: CurriculumEdge[] = [];
  const push = (edge: CurriculumEdge) => edges.push({ ...edge, confidence: round(edge.confidence), weight: round(edge.weight) });

  for (const topic of topics) {
    push({ fromId: topic.subjectId, toId: topic.id, relation: "HAS_TOPIC", confidence: 1, weight: 1, rule: "SYLLABUS" });
    if (topic.familyId) push({ fromId: topic.id, toId: familyNodeId(topic.familyId), relation: "BROAD_MATCH", confidence: 0.9, weight: 0.5, rule: "KEYWORD_CLASSIFIER" });
  }

  const byTrackFamily = new Map<string, CurriculumTopic[]>();
  for (const topic of topics) {
    if (!topic.familyId) continue;
    const key = `${topic.track}|${topic.familyId}`;
    byTrackFamily.set(key, [...(byTrackFamily.get(key) ?? []), topic]);
  }

  /** Prefer sources from the same subject, then by label similarity; cap the fan-in. */
  const rankSources = (target: CurriculumTopic, candidates: CurriculumTopic[], limit: number) =>
    [...candidates]
      .sort((left, right) => Number(right.subject === target.subject) - Number(left.subject === target.subject) || jaccard(right.topic, target.topic) - jaccard(left.topic, target.topic))
      .slice(0, limit);

  const nearestBelowOrAt = (pool: CurriculumTopic[], grade: Grade, inclusive: boolean) => {
    const eligible = pool.filter((item) => (inclusive ? item.grade <= grade : item.grade < grade) && grade - item.grade <= MAX_GRADE_GAP);
    if (!eligible.length) return { grade: null, items: [] as CurriculumTopic[] };
    const best = Math.max(...eligible.map((item) => item.grade));
    return { grade: best, items: eligible.filter((item) => item.grade === best) };
  };

  for (const target of topics) {
    if (!target.familyId) continue;
    const family = FAMILY_BY_ID.get(target.familyId)!;

    // Rule 1 — vertical progression: the same family studied in an earlier class is a prerequisite.
    const sameFamily = byTrackFamily.get(`${target.track}|${family.id}`) ?? [];
    const vertical = nearestBelowOrAt(sameFamily, target.grade, false);
    if (vertical.grade !== null) {
      const gap = target.grade - vertical.grade;
      for (const source of rankSources(target, vertical.items, 3)) {
        push({ fromId: source.id, toId: target.id, relation: "PREREQUISITE_OF", confidence: 0.9 - 0.05 * (gap - 1), weight: 1, rule: "VERTICAL_PROGRESSION" });
      }
    }

    // Rule 2 — horizontal prerequisites from the family DAG, in the same or a recent class.
    for (const requiredId of family.requires ?? []) {
      const pool = byTrackFamily.get(`${target.track}|${requiredId}`) ?? [];
      const found = nearestBelowOrAt(pool, target.grade, true);
      if (found.grade === null || target.grade - found.grade > 2) continue;
      for (const source of rankSources(target, found.items, 2)) {
        push({ fromId: source.id, toId: target.id, relation: "PREREQUISITE_OF", confidence: found.grade === target.grade ? 0.75 : 0.7, weight: 0.85, rule: "FAMILY_PREREQUISITE" });
      }
    }
  }

  // Rule 3 — cross-board alignment: CBSE and CISCE topics of the same family in the same class.
  const cisce = topics.filter((topic) => topic.track === "CISCE" && topic.familyId);
  for (const source of topics) {
    if (source.board !== "CBSE" || !source.familyId) continue;
    const candidates = cisce
      .filter((candidate) => candidate.grade === source.grade && candidate.familyId === source.familyId)
      .map((candidate) => ({ candidate, score: jaccard(source.topic, candidate.topic) }))
      .sort((left, right) => right.score - left.score);
    if (!candidates.length) continue;
    const top = candidates[0].score;
    for (const { candidate, score } of candidates.slice(0, 2)) {
      if (score < top && score < 0.34) continue;
      push({ fromId: source.id, toId: candidate.id, relation: "ALIGNS_WITH", confidence: 0.65 + 0.35 * score, weight: 0.8, rule: "CROSS_BOARD_ALIGNMENT" });
    }
  }

  const families = CONCEPT_FAMILIES.map((family) => ({ id: familyNodeId(family.id), family }));
  for (const node of families) {
    for (const requiredId of node.family.requires ?? []) {
      push({ fromId: familyNodeId(requiredId), toId: node.id, relation: "PREREQUISITE_OF", confidence: 1, weight: 1, rule: "ONTOLOGY" });
    }
  }

  return { subjects, topics, families, edges: dedupeEdges(edges) };
}

function dedupeEdges(edges: CurriculumEdge[]): CurriculumEdge[] {
  const best = new Map<string, CurriculumEdge>();
  for (const edge of edges) {
    const key = `${edge.fromId}|${edge.toId}|${edge.relation}`;
    const current = best.get(key);
    if (!current || edge.confidence > current.confidence) best.set(key, edge);
  }
  return [...best.values()];
}

let cachedGraph: CurriculumGraph | null = null;

/** Process-wide memoised graph; the syllabus is static so derivation runs once. */
export function curriculumGraph(): CurriculumGraph {
  cachedGraph ??= buildCurriculumGraph();
  return cachedGraph;
}

export interface ShapeViolation {
  shape: string;
  focusNode: string;
  message: string;
}

export interface ValidationReport {
  conforms: boolean;
  violations: ShapeViolation[];
  stats: {
    subjects: number;
    topics: number;
    families: number;
    edges: Record<CurriculumRelation, number>;
    familyCoverage: number;
    unclassified: string[];
  };
}

/**
 * SHACL-style integrity checks over the derived graph (mirrors public/ontology/vision-shapes.ttl).
 * Each check corresponds to a named shape so failures read like a SHACL validation report.
 */
export function validateCurriculumGraph(graph: CurriculumGraph): ValidationReport {
  const violations: ShapeViolation[] = [];
  const report = (shape: string, focusNode: string, message: string) => violations.push({ shape, focusNode, message });

  const nodeIds = new Set<string>();
  const gradeOf = new Map<string, number>();
  const trackOf = new Map<string, TrackId>();
  for (const subject of graph.subjects) {
    if (nodeIds.has(subject.id)) report("vis:SubjectShape", subject.id, "duplicate subject identifier");
    nodeIds.add(subject.id);
  }
  for (const topic of graph.topics) {
    if (nodeIds.has(topic.id)) report("vis:TopicShape", topic.id, "duplicate topic identifier (sh:maxCount 1 on identifier)");
    nodeIds.add(topic.id);
    gradeOf.set(topic.id, topic.grade);
    trackOf.set(topic.id, topic.track);
    if (!topic.topic.trim()) report("vis:TopicShape", topic.id, "skos:prefLabel must be non-empty");
    if (topic.topic.includes("—")) report("vis:TopicShape", topic.id, "label must not contain the subject separator '—'");
    if (!BOARDS[topic.board].grades.includes(topic.grade)) report("vis:TopicShape", topic.id, `vis:grade ${topic.grade} outside ${topic.board} range`);
  }
  for (const family of graph.families) nodeIds.add(family.id);

  const parentCount = new Map<string, number>();
  const prerequisiteAdjacency = new Map<string, string[]>();
  const counts: Record<CurriculumRelation, number> = { HAS_TOPIC: 0, PREREQUISITE_OF: 0, ALIGNS_WITH: 0, BROAD_MATCH: 0 };

  for (const edge of graph.edges) {
    counts[edge.relation] += 1;
    const focus = `${edge.fromId} -[${edge.relation}]-> ${edge.toId}`;
    if (!nodeIds.has(edge.fromId) || !nodeIds.has(edge.toId)) report("vis:EdgeShape", focus, "edge endpoint is not a known node (sh:class skos:Concept)");
    if (!(edge.confidence > 0 && edge.confidence <= 1)) report("vis:EdgeShape", focus, "vis:confidence must be in (0, 1]");
    if (edge.fromId === edge.toId) report("vis:EdgeShape", focus, "self-loops are not allowed");
    if (edge.relation === "HAS_TOPIC") parentCount.set(edge.toId, (parentCount.get(edge.toId) ?? 0) + 1);
    if (edge.relation === "PREREQUISITE_OF") {
      prerequisiteAdjacency.set(edge.fromId, [...(prerequisiteAdjacency.get(edge.fromId) ?? []), edge.toId]);
      const fromGrade = gradeOf.get(edge.fromId);
      const toGrade = gradeOf.get(edge.toId);
      if (fromGrade !== undefined && toGrade !== undefined && fromGrade > toGrade) report("vis:PrerequisiteShape", focus, "a prerequisite cannot be taught in a later class than its dependant");
    }
    if (edge.relation === "ALIGNS_WITH") {
      if (gradeOf.get(edge.fromId) !== gradeOf.get(edge.toId)) report("vis:AlignmentShape", focus, "aligned topics must belong to the same class");
      if (trackOf.get(edge.fromId) === trackOf.get(edge.toId)) report("vis:AlignmentShape", focus, "alignment must cross boards");
    }
  }

  for (const topic of graph.topics) {
    if ((parentCount.get(topic.id) ?? 0) !== 1) report("vis:TopicShape", topic.id, "every topic needs exactly one subject (sh:minCount 1, sh:maxCount 1 on skos:broader)");
  }

  for (const cycleNode of findCycleNodes(prerequisiteAdjacency)) {
    report("vis:PrerequisiteShape", cycleNode, "vis:prerequisiteOf must be acyclic");
  }

  const unclassified = graph.topics.filter((topic) => !topic.familyId).map((topic) => topic.label);
  return {
    conforms: violations.length === 0,
    violations,
    stats: {
      subjects: graph.subjects.length,
      topics: graph.topics.length,
      families: graph.families.length,
      edges: counts,
      familyCoverage: graph.topics.length ? 1 - unclassified.length / graph.topics.length : 1,
      unclassified,
    },
  };
}

/** Kahn's algorithm: any node left with in-degree > 0 lies on (or behind) a cycle. */
function findCycleNodes(adjacency: Map<string, string[]>): string[] {
  const indegree = new Map<string, number>();
  for (const [from, targets] of adjacency) {
    indegree.set(from, indegree.get(from) ?? 0);
    for (const to of targets) indegree.set(to, (indegree.get(to) ?? 0) + 1);
  }
  const queue = [...indegree].filter(([, degree]) => degree === 0).map(([id]) => id);
  let visited = 0;
  while (queue.length) {
    const id = queue.shift()!;
    visited += 1;
    for (const to of adjacency.get(id) ?? []) {
      const next = (indegree.get(to) ?? 0) - 1;
      indegree.set(to, next);
      if (next === 0) queue.push(to);
    }
  }
  if (visited === indegree.size) return [];
  return [...indegree].filter(([, degree]) => degree > 0).map(([id]) => id);
}

export interface CurriculumPromptContext {
  /** Earlier-class topics the selected topics build on: safe to assume, not to re-test. */
  assumed: string[];
  /** Same-family topics taught in later classes: out of scope for this paper. */
  later: string[];
}

let topicIndex: Map<string, CurriculumTopic> | null = null;

/** Graph-derived scope guidance for generating a paper on `labels` ("Subject — Topic") in a school exam. */
export function curriculumPromptContext(examId: string, labels: string[], limit = 8): CurriculumPromptContext {
  const graph = curriculumGraph();
  topicIndex ??= new Map(graph.topics.map((topic) => [topic.id, topic]));
  const selected = labels.map((label) => topicIndex!.get(conceptId(examId, label))).filter((topic): topic is CurriculumTopic => Boolean(topic));
  if (!selected.length) return { assumed: [], later: [] };

  const selectedIds = new Set(selected.map((topic) => topic.id));
  const describe = (topic: CurriculumTopic) => `${topic.label} (${topic.board} Class ${topic.grade})`;
  const assumed = new Map<string, { topic: CurriculumTopic; confidence: number }>();
  const later = new Map<string, CurriculumTopic>();

  for (const edge of graph.edges) {
    if (edge.relation !== "PREREQUISITE_OF") continue;
    if (selectedIds.has(edge.toId) && !selectedIds.has(edge.fromId)) {
      const source = topicIndex.get(edge.fromId);
      if (source && (assumed.get(source.id)?.confidence ?? 0) < edge.confidence) assumed.set(source.id, { topic: source, confidence: edge.confidence });
    }
    if (selectedIds.has(edge.fromId) && edge.rule === "VERTICAL_PROGRESSION") {
      const target = topicIndex.get(edge.toId);
      if (target && !selectedIds.has(target.id)) later.set(target.id, target);
    }
  }

  return {
    assumed: [...assumed.values()].sort((left, right) => right.confidence - left.confidence).slice(0, limit).map(({ topic }) => describe(topic)),
    later: [...later.values()].sort((left, right) => left.grade - right.grade).slice(0, limit).map(describe),
  };
}
