# Semantic KG and Hybrid RAG

VISION keeps its application records in Prisma/libSQL and can optionally maintain a dedicated PostgreSQL search projection for production retrieval. This avoids coupling application migrations to the vector engine and preserves zero-configuration local development.

## Retrieval modes

- Without `PGVECTOR_DATABASE_URL`: dense cosine similarity and lexical scoring run locally over document chunks.
- With `PGVECTOR_DATABASE_URL`: dense candidates use a pgvector HNSW cosine index and lexical candidates use PostgreSQL `tsvector`/GIN search.
- Both modes use reciprocal-rank fusion, confidence-gated concept-graph expansion, and persisted retrieval provenance.

## Production setup

1. Create a PostgreSQL database with pgvector support. Neon and several other managed PostgreSQL providers support it.
2. Run `infra/pgvector/001_vector_search.sql` against that database. The application also performs idempotent schema initialization, but production roles should normally receive an already-provisioned schema.
3. Set a standard Node PostgreSQL connection URL:

   `PGVECTOR_DATABASE_URL=postgresql://DB_USER:DB_PASSWORD@DB_HOST/DB_NAME?sslmode=require`

   Do not use SQLAlchemy's `postgresql+asyncpg://` URL form.
4. Optionally configure:
   - `PGVECTOR_POOL_SIZE=5`
   - `RAG_GRAPH_DEPTH=2`
   - `RAG_GRAPH_MIN_CONFIDENCE=0.6`
5. Backfill existing Prisma embeddings with `npm run vector:backfill`.
6. Open Admin → Analytics and confirm **Vector search: HNSW** with a nonzero indexed chunk count.

New document ingestions update the Prisma chunk records first and then project the same sanitized content and 768-dimensional embedding into PostgreSQL. A vector-index outage does not fail document ingestion; retrieval falls back to the local hybrid implementation.

## Graph governance

Retrieval starts from canonical concepts resolved for the query. It traverses only edges where:

- `reviewStatus` is `APPROVED`;
- confidence meets `RAG_GRAPH_MIN_CONFIDENCE`;
- depth does not exceed `RAG_GRAPH_DEPTH` (hard maximum: 4).

Expansion scores decay by depth and are weighted by relationship type, edge confidence, and edge weight. `PREREQUISITE_OF` has the strongest retrieval weight, followed by `HAS_TOPIC` and `RELATED_TO`.

## Ranking

Dense, lexical, and graph signals are combined as:

`RRF(dense rank) + RRF(lexical rank) + weighted graph bonus`

The selected strategy and every result's dense, lexical, combined score, and rank are persisted in `RetrievalRun` and `RetrievedEvidence`.

## Failure behavior

- Missing Gemini embeddings: lexical and graph retrieval remain available locally.
- Missing pgvector configuration: local hybrid retrieval is used.
- pgvector connection or query failure: the error is logged and local hybrid retrieval is used.
- Empty pgvector index: local hybrid retrieval is used until backfill succeeds.
