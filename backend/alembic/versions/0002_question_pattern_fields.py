"""Add latest-pattern question metadata fields."""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_question_pattern_fields"
down_revision = "0001_init"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("questions", sa.Column("question_type", sa.String(), nullable=False, server_default="OBJECTIVE"))
    op.add_column("questions", sa.Column("difficulty", sa.String(), nullable=False, server_default="MEDIUM"))
    op.add_column("questions", sa.Column("diagram_svg", sa.Text(), nullable=True))
    op.add_column("questions", sa.Column("expected_answer", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("questions", "expected_answer")
    op.drop_column("questions", "diagram_svg")
    op.drop_column("questions", "difficulty")
    op.drop_column("questions", "question_type")