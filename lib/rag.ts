import { createHash, randomUUID } from "crypto";
import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { resolveConcepts, sanitizeEvidenceText } from "@/lib/semantic-layer";
import { expandConceptsForRetrieval } from "@/lib/knowledge-graph";
import { indexVectorRecords, removeDocumentVectors, searchVectorIndex, type VectorIndexRecord } from "@/lib/vector-store";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_VERSION = "2026-08";
const CHUNK_TARGET_CHARS = 1_600;
const CHUNK_OVERLAP_CHARS = 220;

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface RetrievedChunk {
  evidenceId: string;
  chunkId: string;
  documentId: string;
  fileName: string;
  pageNumber: number | null;
  heading: string | null;
  content: string;
  denseScore: number;
  lexicalScore: number;
  combinedScore: number;
  conceptIds: string[];
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function lexicalScore(query: string, content: string): number {
  const queryTerms = new Set(tokenize(query));
  if (!queryTerms.size) return 0;
  const contentTerms = tokenize(content);
  const counts = new Map<string, number>();
  for (const term of contentTerms) counts.set(term, (counts.get(term) ?? 0) + 1);
  let matched = 0;
  for (const term of queryTerms) {
    const frequency = counts.get(term) ?? 0;
    if (frequency) matched += 1 + Math.log1p(frequency) * 0.2;
  }
  return Math.min(1, matched / queryTerms.size);
}

function cosineSimilarity(left: number[], right: number[]): number {
  if (!left.length || left.length !== right.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] ** 2;
    rightNorm += right[index] ** 2;
  }
  if (!leftNorm || !rightNorm) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function detectHeading(text: string): string | null {
  const firstLine = text.split("\n").map((line) => line.trim()).find(Boolean);
  if (!firstLine || firstLine.length > 120) return null;
  if (/^(chapter|section|unit|module|topic)\b/i.test(firstLine)) return firstLine;
  if (/^[A-Z0-9][A-Z0-9\s:,&()/-]{4,}$/.test(firstLine)) return firstLine;
  return null;
}

export function chunkPages(pages: PageText[]) {
  const chunks: Array<{ pageNumber: number; heading: string | null; content: string; contentHash: string; tokenCount: number }> = [];

  for (const page of pages) {
    const normalized = page.text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
    let start = 0;
    while (start < normalized.length) {
      let end = Math.min(normalized.length, start + CHUNK_TARGET_CHARS);
      if (end < normalized.length) {
        const window = normalized.slice(start, end);
        const boundary = Math.max(window.lastIndexOf("\n\n"), window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! "));
        if (boundary > CHUNK_TARGET_CHARS * 0.55) end = start + boundary + 1;
      }
      const content = normalized.slice(start, end).trim();
      if (content) {
        chunks.push({ pageNumber: page.pageNumber, heading: detectHeading(content), content, contentHash: hash(content), tokenCount: tokenize(content).length });
      }
      if (end >= normalized.length) break;
      const nextStart = Math.max(start + 1, end - CHUNK_OVERLAP_CHARS);
      start = nextStart;
    }
  }
  return chunks;
}

async function embedTexts(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY") {
  if (!process.env.GEMINI_API_KEY || !texts.length) return texts.map(() => null);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const vectors: Array<number[] | null> = [];
  const batchSize = 40;

  for (let offset = 0; offset < texts.length; offset += batchSize) {
    const batch = texts.slice(offset, offset + batchSize);
    try {
      const response = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: batch,
        config: { taskType, outputDimensionality: 768 },
      });
      for (let index = 0; index < batch.length; index += 1) {
        vectors.push(response.embeddings?.[index]?.values ?? null);
      }
    } catch (error) {
      console.error("[RAG] Embedding failed; lexical retrieval remains available", error);
      vectors.push(...batch.map(() => null));
    }
  }
  return vectors;
}

export async function ingestDocument(params: {
  documentId: string;
  examType: string;
  pages: PageText[];
  parserVersion: string;
}) {
  const chunks = chunkPages(params.pages);
  if (!chunks.length) throw new Error("No readable text found in document");
  const embeddings = await embedTexts(chunks.map((chunk) => chunk.content), "RETRIEVAL_DOCUMENT");
  const concepts = await resolveConcepts(params.examType, []);
  const document = await prisma.document.findUnique({ where: { id: params.documentId }, select: { mockId: true } });
  if (!document) throw new Error("Document metadata not found");
  const vectorRecords: VectorIndexRecord[] = [];

  await prisma.$transaction(async (tx) => {
    await tx.documentChunk.deleteMany({ where: { documentId: params.documentId } });
    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index];
      const created = await tx.documentChunk.create({
        data: {
          documentId: params.documentId,
          chunkIndex: index,
          pageNumber: chunk.pageNumber,
          heading: chunk.heading,
          content: sanitizeEvidenceText(chunk.content),
          contentHash: chunk.contentHash,
          tokenCount: chunk.tokenCount,
          embedding: embeddings[index] ? JSON.stringify(embeddings[index]) : null,
          embeddingModel: embeddings[index] ? EMBEDDING_MODEL : null,
          embeddingVersion: embeddings[index] ? EMBEDDING_VERSION : null,
        },
      });
      const embedding = embeddings[index];
      if (embedding) {
        vectorRecords.push({
          chunkId: created.id,
          documentId: params.documentId,
          mockId: document.mockId,
          heading: chunk.heading,
          content: sanitizeEvidenceText(chunk.content),
          embedding,
          embeddingModel: EMBEDDING_MODEL,
          embeddingVersion: EMBEDDING_VERSION,
        });
      }

      const matched = concepts
        .map((concept) => ({ concept, score: concept.name.toLowerCase().split(/\s+|—/).filter((term) => term.length > 3).filter((term) => chunk.content.toLowerCase().includes(term)).length }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      for (const item of matched) {
        await tx.chunkConcept.create({ data: { chunkId: created.id, conceptId: item.concept.id, confidence: Math.min(1, 0.45 + item.score * 0.15), source: "SEMANTIC_MATCH" } });
      }
    }
    await tx.document.update({
      where: { id: params.documentId },
      data: { status: "READY", parserVersion: params.parserVersion, pageCount: params.pages.length, language: "en", errorMessage: null },
    });
  });
  let vectorIndexed = false;
  if (vectorRecords.length) {
    try {
      await removeDocumentVectors(params.documentId);
      vectorIndexed = await indexVectorRecords(vectorRecords);
    } catch (error) {
      console.error("[RAG] pgvector indexing failed; local hybrid retrieval remains available", error);
    }
  }
  return { chunkCount: chunks.length, vectorIndexed };
}

export async function retrieveForMock(params: {
  mockId: string;
  query: string;
  traceId?: string;
  topK?: number;
  aiRunId?: string;
}): Promise<RetrievedChunk[]> {
  const startedAt = Date.now();
  const traceId = params.traceId ?? randomUUID();
  const topK = params.topK ?? 10;
  const queryEmbedding = (await embedTexts([params.query], "RETRIEVAL_QUERY"))[0];
  const mock = await prisma.mock.findUnique({ where: { id: params.mockId }, select: { examType: true } });
  if (!mock) return [];
  const queryConcepts = await resolveConcepts(mock.examType, [params.query]);
  const configuredGraphDepth = Number(process.env.RAG_GRAPH_DEPTH ?? 2);
  const configuredMinConfidence = Number(process.env.RAG_GRAPH_MIN_CONFIDENCE ?? 0.6);
  const graphDepth = Number.isFinite(configuredGraphDepth) ? Math.min(4, Math.max(0, configuredGraphDepth)) : 2;
  const graphMinConfidence = Number.isFinite(configuredMinConfidence) ? Math.min(1, Math.max(0, configuredMinConfidence)) : 0.6;
  const expandedConcepts = await expandConceptsForRetrieval(
    queryConcepts.map((concept) => concept.id),
    {
      maxDepth: graphDepth,
      minConfidence: graphMinConfidence,
    },
  );
  const conceptWeights = new Map(expandedConcepts.map((concept) => [concept.conceptId, concept.score]));

  let indexed: Awaited<ReturnType<typeof searchVectorIndex>> = null;
  if (queryEmbedding) {
    try {
      indexed = await searchVectorIndex({ mockId: params.mockId, query: params.query, embedding: queryEmbedding, limit: Math.max(80, topK * 8) });
    } catch (error) {
      console.error("[RAG] pgvector search failed; falling back to local hybrid retrieval", error);
    }
  }
  const useVectorIndex = Boolean(indexed && (indexed.dense.length || indexed.lexical.length));
  const denseScores = new Map(indexed?.dense.map((item) => [item.chunkId, item.score]) ?? []);
  const lexicalScores = new Map(indexed?.lexical.map((item) => [item.chunkId, item.score]) ?? []);
  let chunks;
  if (useVectorIndex) {
    const graphChunkLinks = conceptWeights.size
      ? await prisma.chunkConcept.findMany({
          where: { conceptId: { in: [...conceptWeights.keys()] }, chunk: { document: { mockId: params.mockId, status: "READY" } } },
          select: { chunkId: true },
          take: 500,
        })
      : [];
    const candidateIds = [...new Set([
      ...denseScores.keys(),
      ...lexicalScores.keys(),
      ...graphChunkLinks.map((item) => item.chunkId),
    ])];
    chunks = await prisma.documentChunk.findMany({
      where: { id: { in: candidateIds }, document: { mockId: params.mockId, status: "READY" } },
      include: { document: { select: { id: true, fileName: true } }, concepts: true },
    });
  } else {
    chunks = await prisma.documentChunk.findMany({
      where: { document: { mockId: params.mockId, status: "READY" } },
      include: { document: { select: { id: true, fileName: true } }, concepts: true },
      take: 5_000,
    });
  }

  const candidates = chunks.map((chunk) => {
    let dense = denseScores.get(chunk.id) ?? 0;
    let lexical = lexicalScores.get(chunk.id) ?? 0;
    if (!useVectorIndex) {
      let vector: number[] = [];
      try { vector = chunk.embedding ? JSON.parse(chunk.embedding) : []; } catch { vector = []; }
      dense = queryEmbedding && vector.length ? Math.max(0, cosineSimilarity(queryEmbedding, vector)) : 0;
      lexical = lexicalScore(params.query, `${chunk.heading ?? ""} ${chunk.content}`);
    }
    const graphScore = chunk.concepts.reduce((best, item) => Math.max(best, conceptWeights.get(item.conceptId) ?? 0), 0);
    const conceptBonus = graphScore * 0.012;
    return { chunk, dense, lexical, conceptBonus };
  });

  const denseRanks = new Map(candidates.filter((item) => item.dense > 0).sort((a, b) => b.dense - a.dense).map((item, index) => [item.chunk.id, index + 1]));
  const lexicalRanks = new Map(candidates.filter((item) => item.lexical > 0).sort((a, b) => b.lexical - a.lexical).map((item, index) => [item.chunk.id, index + 1]));
  const ranked = candidates
    .map((item) => ({
      ...item,
      combined:
        (denseRanks.has(item.chunk.id) ? 1 / (60 + denseRanks.get(item.chunk.id)!) : 0) +
        (lexicalRanks.has(item.chunk.id) ? 1 / (60 + lexicalRanks.get(item.chunk.id)!) : 0) +
        item.conceptBonus,
    }))
    .filter((item) => item.dense >= 0.18 || item.lexical >= 0.08 || item.conceptBonus > 0)
    .sort((a, b) => b.combined - a.combined)
    .slice(0, topK);

  const retrievalRun = await prisma.retrievalRun.create({
    data: {
      aiRunId: params.aiRunId,
      traceId,
      query: params.query.slice(0, 2_000),
      strategy: useVectorIndex ? `HYBRID_RRF_PGVECTOR_HNSW_FTS_GRAPH_${graphDepth}HOP` : `HYBRID_RRF_LOCAL_GRAPH_${graphDepth}HOP`,
      embeddingModel: queryEmbedding ? EMBEDDING_MODEL : null,
      latencyMs: Date.now() - startedAt,
      resultCount: ranked.length,
    },
  });

  const result: RetrievedChunk[] = ranked.map((item, index) => ({
    evidenceId: `E${index + 1}`,
    chunkId: item.chunk.id,
    documentId: item.chunk.document.id,
    fileName: item.chunk.document.fileName,
    pageNumber: item.chunk.pageNumber,
    heading: item.chunk.heading,
    content: sanitizeEvidenceText(item.chunk.content),
    denseScore: item.dense,
    lexicalScore: item.lexical,
    combinedScore: item.combined,
    conceptIds: item.chunk.concepts.map((entry) => entry.conceptId),
  }));

  if (result.length) {
    await prisma.retrievedEvidence.createMany({
      data: result.map((item, index) => ({ retrievalRunId: retrievalRun.id, chunkId: item.chunkId, rank: index + 1, denseScore: item.denseScore, lexicalScore: item.lexicalScore, combinedScore: item.combinedScore })),
    });
  }
  return result;
}

export function formatEvidenceContext(evidence: RetrievedChunk[]): string {
  return evidence.map((item) =>
    `[${item.evidenceId}] ${item.fileName}${item.pageNumber ? `, page ${item.pageNumber}` : ""}${item.heading ? `, ${item.heading}` : ""}\n${item.content}`
  ).join("\n\n---\n\n");
}
