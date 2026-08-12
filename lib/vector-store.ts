import { Pool, type PoolClient } from "pg";

const VECTOR_DIMENSIONS = 768;
const DEFAULT_RESULT_LIMIT = 80;

export interface VectorIndexRecord {
  chunkId: string;
  documentId: string;
  mockId: string;
  heading: string | null;
  content: string;
  embedding: number[];
  embeddingModel: string;
  embeddingVersion: string;
}

export interface VectorSearchResult {
  dense: Array<{ chunkId: string; score: number }>;
  lexical: Array<{ chunkId: string; score: number }>;
}

type VectorStoreGlobal = typeof globalThis & {
  __visionVectorPool?: Pool;
  __visionVectorSchema?: Promise<void>;
};

const vectorGlobal = globalThis as VectorStoreGlobal;

export function isVectorStoreConfigured(): boolean {
  return Boolean(process.env.PGVECTOR_DATABASE_URL?.trim());
}

function getPool(): Pool | null {
  const connectionString = process.env.PGVECTOR_DATABASE_URL?.trim();
  if (!connectionString) return null;
  if (!vectorGlobal.__visionVectorPool) {
    const configuredPoolSize = Number(process.env.PGVECTOR_POOL_SIZE ?? 5);
    vectorGlobal.__visionVectorPool = new Pool({
      connectionString,
      max: Number.isFinite(configuredPoolSize) ? Math.min(20, Math.max(1, configuredPoolSize)) : 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
      application_name: "vision-rag",
    });
  }
  return vectorGlobal.__visionVectorPool;
}

export function toVectorLiteral(vector: number[]): string {
  if (vector.length !== VECTOR_DIMENSIONS) {
    throw new Error(`Expected a ${VECTOR_DIMENSIONS}-dimension embedding, received ${vector.length}`);
  }
  return `[${vector.map((value) => {
    if (!Number.isFinite(value)) throw new Error("Embedding contains a non-finite value");
    return Number(value).toString();
  }).join(",")}]`;
}

async function createSchema(client: Pool | PoolClient): Promise<void> {
  await client.query("CREATE EXTENSION IF NOT EXISTS vector");
  await client.query(`
    CREATE TABLE IF NOT EXISTS vision_document_embeddings (
      chunk_id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      mock_id TEXT NOT NULL,
      heading TEXT,
      content TEXT NOT NULL,
      embedding vector(${VECTOR_DIMENSIONS}) NOT NULL,
      embedding_model TEXT NOT NULL,
      embedding_version TEXT NOT NULL,
      search_vector tsvector GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(heading, '') || ' ' || content)
      ) STORED,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await client.query("CREATE INDEX IF NOT EXISTS vision_embeddings_mock_idx ON vision_document_embeddings (mock_id)");
  await client.query("CREATE INDEX IF NOT EXISTS vision_embeddings_document_idx ON vision_document_embeddings (document_id)");
  await client.query("CREATE INDEX IF NOT EXISTS vision_embeddings_fts_idx ON vision_document_embeddings USING GIN (search_vector)");
  await client.query(`
    CREATE INDEX IF NOT EXISTS vision_embeddings_hnsw_idx
    ON vision_document_embeddings USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 96)
  `);
}

export async function ensureVectorStore(): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;
  if (!vectorGlobal.__visionVectorSchema) {
    vectorGlobal.__visionVectorSchema = createSchema(pool).catch((error) => {
      vectorGlobal.__visionVectorSchema = undefined;
      throw error;
    });
  }
  await vectorGlobal.__visionVectorSchema;
  return true;
}

export async function indexVectorRecords(records: VectorIndexRecord[]): Promise<boolean> {
  if (!records.length || !(await ensureVectorStore())) return false;
  const pool = getPool();
  if (!pool) return false;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const record of records) {
      await client.query(
        `
          INSERT INTO vision_document_embeddings (
            chunk_id, document_id, mock_id, heading, content, embedding, embedding_model, embedding_version
          ) VALUES ($1, $2, $3, $4, $5, $6::vector, $7, $8)
          ON CONFLICT (chunk_id) DO UPDATE SET
            document_id = EXCLUDED.document_id,
            mock_id = EXCLUDED.mock_id,
            heading = EXCLUDED.heading,
            content = EXCLUDED.content,
            embedding = EXCLUDED.embedding,
            embedding_model = EXCLUDED.embedding_model,
            embedding_version = EXCLUDED.embedding_version,
            updated_at = now()
        `,
        [
          record.chunkId,
          record.documentId,
          record.mockId,
          record.heading,
          record.content,
          toVectorLiteral(record.embedding),
          record.embeddingModel,
          record.embeddingVersion,
        ],
      );
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function removeDocumentVectors(documentId: string): Promise<void> {
  if (!(await ensureVectorStore())) return;
  await getPool()?.query("DELETE FROM vision_document_embeddings WHERE document_id = $1", [documentId]);
}

export async function searchVectorIndex(params: {
  mockId: string;
  query: string;
  embedding: number[];
  limit?: number;
}): Promise<VectorSearchResult | null> {
  if (!(await ensureVectorStore())) return null;
  const pool = getPool();
  if (!pool) return null;
  const limit = Math.min(250, Math.max(10, params.limit ?? DEFAULT_RESULT_LIMIT));
  const vector = toVectorLiteral(params.embedding);
  const [denseResult, lexicalResult] = await Promise.all([
    pool.query<{ chunk_id: string; score: number }>(
      `
        SELECT chunk_id, GREATEST(0, 1 - (embedding <=> $2::vector))::float8 AS score
        FROM vision_document_embeddings
        WHERE mock_id = $1
        ORDER BY embedding <=> $2::vector
        LIMIT $3
      `,
      [params.mockId, vector, limit],
    ),
    pool.query<{ chunk_id: string; score: number }>(
      `
        WITH query AS (SELECT websearch_to_tsquery('english', $2) AS value)
        SELECT chunk_id, ts_rank_cd(search_vector, query.value)::float8 AS score
        FROM vision_document_embeddings, query
        WHERE mock_id = $1 AND search_vector @@ query.value
        ORDER BY score DESC
        LIMIT $3
      `,
      [params.mockId, params.query.slice(0, 2_000), limit],
    ),
  ]);
  return {
    dense: denseResult.rows.map((row) => ({ chunkId: row.chunk_id, score: Number(row.score) })),
    lexical: lexicalResult.rows.map((row) => ({ chunkId: row.chunk_id, score: Number(row.score) })),
  };
}

export async function vectorStoreHealth(): Promise<{ configured: boolean; ready: boolean; indexedChunks: number; error?: string }> {
  if (!isVectorStoreConfigured()) return { configured: false, ready: false, indexedChunks: 0 };
  try {
    await ensureVectorStore();
    const result = await getPool()!.query<{ count: string }>("SELECT count(*)::text AS count FROM vision_document_embeddings");
    return { configured: true, ready: true, indexedChunks: Number(result.rows[0]?.count ?? 0) };
  } catch (error) {
    return { configured: true, ready: false, indexedChunks: 0, error: error instanceof Error ? error.message : "Vector store unavailable" };
  }
}
