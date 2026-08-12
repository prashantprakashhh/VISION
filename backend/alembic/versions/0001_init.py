"""Initial migration — pgvector extension + all tables."""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_init"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enable pgvector extension (Neon supports this natively)
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "users",
        sa.Column("id",                sa.String(),  primary_key=True),
        sa.Column("email",             sa.String(),  nullable=False, unique=True),
        sa.Column("name",              sa.String(),  nullable=False),
        sa.Column("role",              sa.Enum("STUDENT","TEACHER","ADMIN", name="role"), nullable=False, server_default="STUDENT"),
        sa.Column("active_session_id", sa.String(),  nullable=True),
        sa.Column("created_at",        sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_users_email", "users", ["email"])

    op.create_table(
        "mocks",
        sa.Column("id",               sa.String(),  primary_key=True),
        sa.Column("title",            sa.String(),  nullable=False),
        sa.Column("exam_type",        sa.String(),  nullable=False),
        sa.Column("subject",          sa.String(),  nullable=True),
        sa.Column("source_mode",      sa.Enum("WEB_SEARCH","DOCUMENT", name="sourcemode"), nullable=False),
        sa.Column("total_questions",  sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("status",           sa.Enum("DRAFT","PUBLISHED","ARCHIVED", name="mockstatus"), nullable=False, server_default="DRAFT"),
        sa.Column("created_by_id",    sa.String(),  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at",       sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("ai_model",         sa.String(),  nullable=True),
        sa.Column("input_tokens",     sa.Integer(), nullable=True),
        sa.Column("output_tokens",    sa.Integer(), nullable=True),
        sa.Column("total_cost_usd",   sa.Float(),   nullable=True),
    )
    op.create_index("ix_mocks_exam_type",    "mocks", ["exam_type"])
    op.create_index("ix_mocks_created_by_id","mocks", ["created_by_id"])

    op.create_table(
        "questions",
        sa.Column("id",             sa.String(), primary_key=True),
        sa.Column("mock_id",        sa.String(), sa.ForeignKey("mocks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question_text",  sa.Text(),   nullable=False),
        sa.Column("options",        sa.Text(),   nullable=False),
        sa.Column("correct_answer", sa.Integer(),nullable=False),
        sa.Column("explanation",    sa.Text(),   nullable=False),
        sa.Column("hint",           sa.Text(),   nullable=True),
        sa.Column("memory_tip",     sa.Text(),   nullable=True),
        sa.Column("source",         sa.Text(),   nullable=True),
        sa.Column("order_index",    sa.Integer(),nullable=False),
    )
    op.create_index("ix_questions_mock_id", "questions", ["mock_id"])

    op.create_table(
        "documents",
        sa.Column("id",             sa.String(), primary_key=True),
        sa.Column("mock_id",        sa.String(), sa.ForeignKey("mocks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("file_name",      sa.String(), nullable=False),
        sa.Column("cloudinary_url", sa.String(), nullable=False),
        sa.Column("public_id",      sa.String(), nullable=False),
        sa.Column("uploaded_at",    sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_documents_mock_id", "documents", ["mock_id"])

    op.create_table(
        "document_chunks",
        sa.Column("id",          sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("document_id", sa.String(), sa.ForeignKey("documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("mock_id",     sa.String(), sa.ForeignKey("mocks.id",     ondelete="CASCADE"), nullable=False),
        sa.Column("content",     sa.Text(),   nullable=False),
        sa.Column("chunk_index", sa.Integer(),nullable=False),
        sa.Column("page_number", sa.Integer(),nullable=True),
        sa.Column("embedding",   sa.Text(),   nullable=True),  # stored as vector(384) via pgvector
    )
    # Convert embedding column to pgvector type after table creation
    op.execute("ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(384) USING embedding::vector")
    op.execute("CREATE INDEX ix_document_chunks_embedding ON document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)")
    op.create_index("ix_document_chunks_mock_id",     "document_chunks", ["mock_id"])
    op.create_index("ix_document_chunks_document_id", "document_chunks", ["document_id"])

    op.create_table(
        "enrollments",
        sa.Column("id",         sa.String(), primary_key=True),
        sa.Column("student_id", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("teacher_id", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("student_id", "teacher_id", name="uq_enrollment"),
    )
    op.create_index("ix_enrollments_student_id", "enrollments", ["student_id"])
    op.create_index("ix_enrollments_teacher_id", "enrollments", ["teacher_id"])

    op.create_table(
        "assignments",
        sa.Column("id",          sa.String(),  primary_key=True),
        sa.Column("mock_id",     sa.String(),  sa.ForeignKey("mocks.id"),    nullable=False),
        sa.Column("student_id",  sa.String(),  sa.ForeignKey("users.id"),    nullable=False),
        sa.Column("teacher_id",  sa.String(),  sa.ForeignKey("users.id"),    nullable=False),
        sa.Column("status",      sa.Enum("PENDING","IN_PROGRESS","COMPLETED", name="assignmentstatus"), nullable=False, server_default="PENDING"),
        sa.Column("due_date",    sa.DateTime(timezone=True), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_assignments_student_id", "assignments", ["student_id"])
    op.create_index("ix_assignments_teacher_id", "assignments", ["teacher_id"])
    op.create_index("ix_assignments_mock_id",    "assignments", ["mock_id"])

    op.create_table(
        "attempts",
        sa.Column("id",              sa.String(),  primary_key=True),
        sa.Column("assignment_id",   sa.String(),  sa.ForeignKey("assignments.id"), unique=True, nullable=False),
        sa.Column("student_id",      sa.String(),  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("answers",         sa.Text(),    nullable=False, server_default="{}"),
        sa.Column("hints_used",      sa.Text(),    nullable=False, server_default="[]"),
        sa.Column("score",           sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_questions", sa.Integer(), nullable=False),
        sa.Column("correct",         sa.Integer(), nullable=False, server_default="0"),
        sa.Column("incorrect",       sa.Integer(), nullable=False, server_default="0"),
        sa.Column("skipped",         sa.Integer(), nullable=False, server_default="0"),
        sa.Column("time_taken_secs", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("started_at",      sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("completed_at",    sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_attempts_student_id",    "attempts", ["student_id"])
    op.create_index("ix_attempts_assignment_id", "attempts", ["assignment_id"])

    op.create_table(
        "ai_updates",
        sa.Column("id",                     sa.String(), primary_key=True),
        sa.Column("exam_type",              sa.String(), nullable=False),
        sa.Column("subject",                sa.String(), nullable=True),
        sa.Column("update_content",         sa.Text(),   nullable=False),
        sa.Column("proposed_prompt_change", sa.Text(),   nullable=False),
        sa.Column("status",                 sa.Enum("PENDING","ACCEPTED","REJECTED", name="aiupdatestatus"), nullable=False, server_default="PENDING"),
        sa.Column("admin_notes",            sa.Text(),   nullable=True),
        sa.Column("created_at",             sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("reviewed_at",            sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_ai_updates_exam_type", "ai_updates", ["exam_type"])
    op.create_index("ix_ai_updates_status",    "ai_updates", ["status"])

    op.create_table(
        "notifications",
        sa.Column("id",         sa.String(),  primary_key=True),
        sa.Column("user_id",    sa.String(),  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title",      sa.String(),  nullable=False),
        sa.Column("message",    sa.Text(),    nullable=False),
        sa.Column("read",       sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("type",       sa.String(),  nullable=False),
        sa.Column("metadata",   sa.Text(),    nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("ai_updates")
    op.drop_table("attempts")
    op.drop_table("assignments")
    op.drop_table("enrollments")
    op.drop_table("document_chunks")
    op.drop_table("documents")
    op.drop_table("questions")
    op.drop_table("mocks")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS aiupdatestatus")
    op.execute("DROP TYPE IF EXISTS assignmentstatus")
    op.execute("DROP TYPE IF EXISTS mockstatus")
    op.execute("DROP TYPE IF EXISTS sourcemode")
    op.execute("DROP TYPE IF EXISTS role")
    op.execute("DROP EXTENSION IF EXISTS vector")
