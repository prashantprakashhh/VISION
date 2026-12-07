import { prisma } from "@/lib/prisma";

const RELATION_RETRIEVAL_WEIGHT: Record<string, number> = {
  PREREQUISITE_OF: 1,
  HAS_TOPIC: 0.9,
  ALIGNS_WITH: 0.8,
  RELATED_TO: 0.72,
};

/**
 * Hub relations are excluded from traversal: a concept family links every class that teaches it,
 * so walking through it would flood retrieval with off-grade material.
 */
const NON_TRAVERSABLE_RELATIONS = ["BROAD_MATCH"];

export interface ExpandedConcept {
  conceptId: string;
  score: number;
  depth: number;
}

export async function expandConceptsForRetrieval(
  seedConceptIds: string[],
  options: { maxDepth?: number; minConfidence?: number; depthDecay?: number } = {},
): Promise<ExpandedConcept[]> {
  const requestedDepth = options.maxDepth ?? 2;
  const requestedConfidence = options.minConfidence ?? 0.6;
  const requestedDecay = options.depthDecay ?? 0.72;
  const maxDepth = Number.isFinite(requestedDepth) ? Math.min(4, Math.max(0, requestedDepth)) : 2;
  const minConfidence = Number.isFinite(requestedConfidence) ? Math.min(1, Math.max(0, requestedConfidence)) : 0.6;
  const depthDecay = Number.isFinite(requestedDecay) ? Math.min(1, Math.max(0.1, requestedDecay)) : 0.72;
  const best = new Map<string, ExpandedConcept>();
  let frontier = [...new Set(seedConceptIds)].map((conceptId) => ({ conceptId, score: 1, depth: 0 }));
  for (const item of frontier) best.set(item.conceptId, item);

  for (let depth = 1; depth <= maxDepth && frontier.length; depth += 1) {
    const frontierIds = frontier.map((item) => item.conceptId);
    const frontierById = new Map(frontier.map((item) => [item.conceptId, item]));
    const edges = await prisma.conceptEdge.findMany({
      where: {
        reviewStatus: "APPROVED",
        relation: { notIn: NON_TRAVERSABLE_RELATIONS },
        confidence: { gte: minConfidence },
        OR: [{ fromId: { in: frontierIds } }, { toId: { in: frontierIds } }],
      },
      take: 1_000,
    });
    const next = new Map<string, ExpandedConcept>();
    for (const edge of edges) {
      for (const [sourceId, targetId] of [[edge.fromId, edge.toId], [edge.toId, edge.fromId]] as const) {
        const source = frontierById.get(sourceId);
        if (!source) continue;
        const relationWeight = RELATION_RETRIEVAL_WEIGHT[edge.relation] ?? 0.55;
        const score = source.score * depthDecay * relationWeight * edge.confidence * Math.min(1, Math.max(0, edge.weight));
        const current = best.get(targetId);
        if (score <= (current?.score ?? 0)) continue;
        const expanded = { conceptId: targetId, score, depth };
        best.set(targetId, expanded);
        next.set(targetId, expanded);
      }
    }
    frontier = [...next.values()];
  }
  return [...best.values()].sort((left, right) => right.score - left.score);
}

export async function getConceptNeighborhood(conceptIds: string[], maxDepth = 2) {
  const visited = new Set(conceptIds);
  let frontier = [...conceptIds];
  const edges: Array<{ fromId: string; toId: string; relation: string; weight: number; confidence: number }> = [];

  for (let depth = 0; depth < maxDepth && frontier.length; depth += 1) {
    const found = await prisma.conceptEdge.findMany({
      where: {
        reviewStatus: "APPROVED",
        relation: { notIn: NON_TRAVERSABLE_RELATIONS },
        OR: [{ fromId: { in: frontier } }, { toId: { in: frontier } }],
      },
      take: 500,
    });
    const next: string[] = [];
    for (const edge of found) {
      edges.push({ fromId: edge.fromId, toId: edge.toId, relation: edge.relation, weight: edge.weight, confidence: edge.confidence });
      for (const id of [edge.fromId, edge.toId]) {
        if (!visited.has(id)) { visited.add(id); next.push(id); }
      }
    }
    frontier = next;
  }

  const concepts = await prisma.learningConcept.findMany({
    where: { id: { in: [...visited] } },
    select: { id: true, name: true, level: true, parentId: true },
  });
  return { concepts, edges };
}

export async function getRemediationPrerequisites(userId: string, targetConceptId: string) {
  const incoming = await prisma.conceptEdge.findMany({
    where: { toId: targetConceptId, relation: "PREREQUISITE_OF", reviewStatus: "APPROVED" },
    include: { from: true },
  });
  if (!incoming.length) return [];
  const states = await prisma.learnerConceptState.findMany({
    where: { userId, conceptId: { in: incoming.map((edge) => edge.fromId) } },
  });
  const byId = new Map(states.map((state) => [state.conceptId, state]));
  return incoming
    .map((edge) => ({
      conceptId: edge.fromId,
      name: edge.from.name,
      mastery: byId.get(edge.fromId)?.mastery ?? 0,
      evidenceCount: byId.get(edge.fromId)?.evidenceCount ?? 0,
      confidence: edge.confidence,
    }))
    .sort((left, right) => left.mastery - right.mastery);
}
