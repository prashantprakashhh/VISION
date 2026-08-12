"""
RAG service — chunk PDFs, embed with sentence-transformers, store in pgvector.
At query time: embed the query, cosine similarity search, return top-K chunks.
"""
from __future__ import annotations

import math
from typing import Optional

import pdfplumber
from sentence_transformers import SentenceTransformer
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from models.models import Document, DocumentChunk

# Lazy-load model — only downloaded/loaded when first used, not at server startup
_EMBED_MODEL: Optional[SentenceTransformer] = None

def _get_embed_model() -> SentenceTransformer:
    global _EMBED_MODEL
    if _EMBED_MODEL is None:
        _EMBED_MODEL = SentenceTransformer("all-MiniLM-L6-v2")
    return _EMBED_MODEL

CHUNK_SIZE    = 500   # characters per chunk
CHUNK_OVERLAP = 100   # overlap to preserve context at boundaries


# ─── PDF text extraction ──────────────────────────────────────────────────────

def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> list[tuple[int, str]]:
    """Returns list of (page_number, page_text) tuples."""
    pages: list[tuple[int, str]] = []
    import io
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            page_text = page.extract_text() or ""
            if page_text.strip():
                pages.append((i, page_text))
    return pages


# ─── Chunking ────────────────────────────────────────────────────────────────

def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """Split text into overlapping chunks, respecting sentence boundaries."""
    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        # Try to break at a sentence boundary
        last_period = max(chunk.rfind(". "), chunk.rfind(".\n"), chunk.rfind("? "), chunk.rfind("! "))
        if last_period > chunk_size // 2:
            chunk = chunk[: last_period + 1]
        chunks.append(chunk.strip())
        start += len(chunk) - overlap
    return [c for c in chunks if c]


# ─── Embed + store ────────────────────────────────────────────────────────────

async def embed_and_store_document(
    db          : AsyncSession,
    document_id : str,
    mock_id     : str,
    pdf_bytes   : bytes,
) -> int:
    """
    Extract text from PDF, chunk it, embed each chunk with sentence-transformers,
    and store in document_chunks table. Returns number of chunks stored.
    """
    pages = extract_text_from_pdf_bytes(pdf_bytes)
    all_chunks: list[dict] = []
    chunk_index = 0

    for page_num, page_text in pages:
        for chunk in chunk_text(page_text):
            all_chunks.append({
                "content"    : chunk,
                "chunk_index": chunk_index,
                "page_number": page_num,
            })
            chunk_index += 1

    if not all_chunks:
        return 0

    # Batch embed all chunks at once — much faster than one at a time
    texts = [c["content"] for c in all_chunks]
    embeddings = _get_embed_model().encode(texts, batch_size=64, show_progress_bar=False)

    # Store in DB
    db_chunks = [
        DocumentChunk(
            document_id = document_id,
            mock_id     = mock_id,
            content     = c["content"],
            chunk_index = c["chunk_index"],
            page_number = c["page_number"],
            embedding   = embeddings[i].tolist(),
        )
        for i, c in enumerate(all_chunks)
    ]
    db.add_all(db_chunks)
    await db.flush()
    return len(db_chunks)


# ─── Similarity search ────────────────────────────────────────────────────────

async def retrieve_relevant_chunks(
    db          : AsyncSession,
    mock_id     : str,
    query       : str,
    top_k       : int = 10,
) -> list[str]:
    """
    Embed the query and return the top-K most similar chunks from this mock's documents.
    Used to feed context into the document-based generation prompt.
    """
    query_embedding = _get_embed_model().encode([query], show_progress_bar=False)[0].tolist()

    # pgvector cosine distance operator: <=>
    result = await db.execute(
        text("""
            SELECT content
            FROM document_chunks
            WHERE mock_id = :mock_id
            ORDER BY embedding <=> CAST(:embedding AS vector)
            LIMIT :top_k
        """),
        {"mock_id": mock_id, "embedding": str(query_embedding), "top_k": top_k},
    )
    rows = result.fetchall()
    return [row[0] for row in rows]
