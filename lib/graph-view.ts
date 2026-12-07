import { prisma } from "@/lib/prisma";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { EXAM_SUBJECTS } from "@/lib/exam-subjects";
import { parseSchoolExamId } from "@/lib/curriculum/boards";
import { ensureSemanticCatalog } from "@/lib/semantic-layer";
import { splitTopicLabel } from "@/lib/semantic-ids";

/** Relations drawn in the explorer. HAS_TOPIC is implied by grouping; BROAD_MATCH becomes a node attribute. */
const VIEW_RELATIONS = ["PREREQUISITE_OF", "ALIGNS_WITH", "RELATED_TO"] as const;
type ViewRelation = (typeof VIEW_RELATIONS)[number];

export type MasteryAudience = "SELF" | "CLASS" | "NONE";

export interface GraphNode {
  id: string;
  label: string;
  topic: string;
  subject: string | null;
  examId: string;
  examName: string;
  board: string | null;
  grade: number | null;
  family: string | null;
  /** 0–1, null when there is no evidence for this audience. */
  mastery: number | null;
  evidence: number;
  learners: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  relation: ViewRelation;
  confidence: number;
  source: string;
}

export interface GraphView {
  exam: { id: string; name: string; board: string | null; grade: number | null };
  audience: MasteryAudience;
  subjects: string[];
  /** Topics of the selected exam, in syllabus order. */
  nodes: GraphNode[];
  /** Endpoints in other classes, boards or schemes that connect to this exam's topics. */
  external: GraphNode[];
  edges: GraphEdge[];
  stats: { topics: number; prerequisites: number; alignments: number; assessed: number; families: number };
}

type ConceptRow = { id: string; name: string; examId: string; parent: { name: string } | null };

async function masteryFor(conceptIds: string[], userId: string, audience: MasteryAudience) {
  const result = new Map<string, { mastery: number; evidence: number; learners: number }>();
  if (audience === "NONE" || !conceptIds.length) return result;

  const userIds = audience === "SELF" ? [userId] : (await prisma.enrollment.findMany({ where: { teacherId: userId }, select: { studentId: true } })).map((row) => row.studentId);
  if (!userIds.length) return result;

  const states = await prisma.learnerConceptState.findMany({
    where: { userId: { in: userIds }, conceptId: { in: conceptIds }, evidenceCount: { gt: 0 } },
    select: { conceptId: true, mastery: true, evidenceCount: true },
  });
  // Class view: evidence-weighted mean so one lucky answer doesn't dominate a well-practised cohort.
  const totals = new Map<string, { weighted: number; evidence: number; learners: number }>();
  for (const state of states) {
    const current = totals.get(state.conceptId) ?? { weighted: 0, evidence: 0, learners: 0 };
    current.weighted += state.mastery * state.evidenceCount;
    current.evidence += state.evidenceCount;
    current.learners += 1;
    totals.set(state.conceptId, current);
  }
  for (const [id, total] of totals) result.set(id, { mastery: total.weighted / total.evidence, evidence: total.evidence, learners: total.learners });
  return result;
}

export async function buildGraphView(examId: string, viewer: { userId: string; role: string }): Promise<GraphView | null> {
  const exam = EXAM_CATALOG[examId];
  if (!exam) return null;
  await ensureSemanticCatalog([examId]);

  const audience: MasteryAudience = viewer.role === "STUDENT" ? "SELF" : viewer.role === "TEACHER" ? "CLASS" : "NONE";
  const select = { id: true, name: true, examId: true, parent: { select: { name: true } } } as const;

  const topics: ConceptRow[] = await prisma.learningConcept.findMany({ where: { examId, level: "TOPIC", status: "ACTIVE" }, select });
  const topicIds = topics.map((topic) => topic.id);
  const internal = new Set(topicIds);

  const [edges, familyLinks] = await Promise.all([
    prisma.conceptEdge.findMany({
      where: { relation: { in: [...VIEW_RELATIONS] }, reviewStatus: "APPROVED", OR: [{ fromId: { in: topicIds } }, { toId: { in: topicIds } }] },
      select: { fromId: true, toId: true, relation: true, confidence: true, sourceType: true },
    }),
    prisma.conceptEdge.findMany({ where: { relation: "BROAD_MATCH", fromId: { in: topicIds } }, select: { fromId: true, to: { select: { name: true } } } }),
  ]);

  const externalIds = [...new Set(edges.flatMap((edge) => [edge.fromId, edge.toId]).filter((id) => !internal.has(id)))];
  const externalRows: ConceptRow[] = externalIds.length ? await prisma.learningConcept.findMany({ where: { id: { in: externalIds } }, select }) : [];
  const family = new Map(familyLinks.map((link) => [link.fromId, link.to.name]));
  const mastery = await masteryFor([...topicIds, ...externalIds], viewer.userId, audience);

  const toNode = (row: ConceptRow): GraphNode => {
    const school = parseSchoolExamId(row.examId);
    const split = splitTopicLabel(row.name);
    const state = mastery.get(row.id);
    return {
      id: row.id,
      label: row.name,
      topic: split.topic,
      subject: split.subject ?? row.parent?.name ?? null,
      examId: row.examId,
      examName: EXAM_CATALOG[row.examId]?.name ?? row.examId,
      board: school?.board ?? null,
      grade: school?.grade ?? null,
      family: family.get(row.id) ?? null,
      mastery: state ? Math.round(state.mastery * 100) / 100 : null,
      evidence: state?.evidence ?? 0,
      learners: state?.learners ?? 0,
    };
  };

  const order = new Map((EXAM_SUBJECTS[examId] ?? []).map((label, index) => [label, index]));
  const nodes = topics.map(toNode).sort((left, right) => (order.get(left.label) ?? 1e6) - (order.get(right.label) ?? 1e6) || left.label.localeCompare(right.label));
  const subjects = [...new Set(nodes.map((node) => node.subject ?? "General"))];
  const school = parseSchoolExamId(examId);

  return {
    exam: { id: examId, name: exam.name, board: school?.board ?? null, grade: school?.grade ?? null },
    audience,
    subjects,
    nodes,
    external: externalRows.map(toNode),
    edges: edges.map((edge) => ({ from: edge.fromId, to: edge.toId, relation: edge.relation as ViewRelation, confidence: edge.confidence, source: edge.sourceType })),
    stats: {
      topics: nodes.length,
      prerequisites: edges.filter((edge) => edge.relation === "PREREQUISITE_OF").length,
      alignments: edges.filter((edge) => edge.relation === "ALIGNS_WITH").length,
      assessed: nodes.filter((node) => node.mastery !== null).length,
      families: new Set(family.values()).size,
    },
  };
}
