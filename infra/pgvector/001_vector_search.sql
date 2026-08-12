-- Run once against the PostgreSQL database referenced by PGVECTOR_DATABASE_URL.
-- Managed services such as Neon may already provide the vector extension.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS vision_document_embeddings (
  chunk_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  mock_id TEXT NOT NULL,
  heading TEXT,
  content TEXT NOT NULL,
  embedding vector(768) NOT NULL,
  embedding_model TEXT NOT NULL,
  embedding_version TEXT NOT NULL,
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(heading, '') || ' ' || content)
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vision_embeddings_mock_idx
  ON vision_document_embeddings (mock_id);

CREATE INDEX IF NOT EXISTS vision_embeddings_document_idx
  ON vision_document_embeddings (document_id);

CREATE INDEX IF NOT EXISTS vision_embeddings_fts_idx
  ON vision_document_embeddings USING GIN (search_vector);

CREATE INDEX IF NOT EXISTS vision_embeddings_hnsw_idx
  ON vision_document_embeddings USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 96);
