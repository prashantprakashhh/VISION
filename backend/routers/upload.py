"""Upload router — /api/upload (Cloudinary + RAG embedding)"""
from __future__ import annotations

import io
from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import cloudinary
import cloudinary.uploader

from core.auth import require_teacher_or_admin
from core.config import get_settings
from core.database import get_db
from models.models import Document, Mock, User
from schemas.schemas import DocumentOut
from services.rag_service import embed_and_store_document

router = APIRouter(prefix="/api/upload", tags=["upload"])
cuid = cuid_wrapper()
settings = get_settings()

MAX_FILE_SIZE   = 10 * 1024 * 1024  # 10 MB
ALLOWED_TYPES   = {"application/pdf"}

cloudinary.config(
    cloud_name = settings.CLOUDINARY_CLOUD_NAME,
    api_key    = settings.CLOUDINARY_API_KEY,
    api_secret = settings.CLOUDINARY_API_SECRET,
)


@router.post("", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file   : UploadFile = File(...),
    mock_id: str        = Form(...),
    user   : User       = Depends(require_teacher_or_admin),
    db     : AsyncSession = Depends(get_db),
):
    # Validate
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size must be 10 MB or less")

    # Verify mock ownership
    result = await db.execute(select(Mock).where(Mock.id == mock_id))
    mock = result.scalar_one_or_none()
    if not mock:
        raise HTTPException(status_code=404, detail="Mock not found")
    if mock.created_by_id != user.id and user.role.value != "ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden")

    # Upload to Cloudinary
    upload_result = cloudinary.uploader.upload(
        pdf_bytes,
        resource_type = "raw",
        folder        = "vision",
        format        = "pdf",
        public_id     = f"{mock_id}/{cuid()}",
    )

    doc_id = cuid()
    document = Document(
        id             = doc_id,
        mock_id        = mock_id,
        file_name      = file.filename or "document.pdf",
        cloudinary_url = upload_result["secure_url"],
        public_id      = upload_result["public_id"],
    )
    db.add(document)
    await db.flush()

    # Embed for RAG (background-friendly — runs synchronously here, use Celery for prod scale)
    await embed_and_store_document(db, document_id=doc_id, mock_id=mock_id, pdf_bytes=pdf_bytes)

    await db.commit()
    await db.refresh(document)
    return document
