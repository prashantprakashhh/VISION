import { prisma } from "@/lib/prisma";
import { CORE_SCHEME_ID } from "@/lib/curriculum/graph";
import { ensureSemanticCatalog } from "@/lib/semantic-layer";
import type { RdfConcept, RdfDataset } from "@/lib/rdf";

const conceptSelect = { id: true, examId: true, name: true, level: true, parentId: true, description: true, aliases: { select: { alias: true } } } as const;

async function loadConcepts(ids: string[]): Promise<RdfConcept[]> {
  if (!ids.length) return [];
  const rows = await prisma.learningConcept.findMany({ where: { id: { in: ids } }, select: conceptSelect });
  return rows.map(({ aliases, ...concept }) => ({ ...concept, aliases: aliases.map((alias) => alias.alias) }));
}

/**
 * An exam's concept scheme plus the boundary concepts its edges reach (and their parents),
 * so the exported graph is closed under skos:broader and every edge endpoint is described.
 */
export async function buildExportDataset(examId: string, provenance = true): Promise<RdfDataset> {
  await ensureSemanticCatalog([examId === CORE_SCHEME_ID ? "CBSE_G1" : examId]);

  const coreIds = (await prisma.learningConcept.findMany({ where: { examId, status: "ACTIVE" }, select: { id: true } })).map((row) => row.id);
  const edges = await prisma.conceptEdge.findMany({
    where: { reviewStatus: "APPROVED", OR: [{ fromId: { in: coreIds } }, { toId: { in: coreIds } }] },
    select: { fromId: true, toId: true, relation: true, confidence: true, weight: true, sourceType: true },
  });

  const concepts = new Map<string, RdfConcept>();
  let pending = [...new Set([...coreIds, ...edges.flatMap((edge) => [edge.fromId, edge.toId])])];
  while (pending.length) {
    for (const concept of await loadConcepts(pending)) concepts.set(concept.id, concept);
    pending = [...new Set([...concepts.values()].map((concept) => concept.parentId).filter((id): id is string => !!id && !concepts.has(id)))];
  }

  const schemeIds = [...new Set([...concepts.values()].map((concept) => concept.examId))];
  const schemes = (await prisma.examDefinition.findMany({ where: { id: { in: schemeIds } }, select: { id: true, name: true } }))
    .sort((left, right) => Number(right.id === examId) - Number(left.id === examId) || left.id.localeCompare(right.id));

  return { schemes, concepts: [...concepts.values()], edges, provenance };
}
