"""add polling worker heartbeat

Revision ID: 8b1f4c2d6e90
Revises: 5a20f2a5979e
Create Date: 2026-08-05 23:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8b1f4c2d6e90"
down_revision: Union[str, Sequence[str], None] = "5a20f2a5979e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create persisted polling worker runtime state."""

    op.create_table(
        "polling_workers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "worker_id",
            sa.String(length=150),
            nullable=False,
        ),
        sa.Column(
            "hostname",
            sa.String(length=255),
            nullable=False,
        ),
        sa.Column("process_id", sa.Integer(), nullable=False),
        sa.Column(
            "app_version",
            sa.String(length=50),
            nullable=False,
        ),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.Column(
            "last_heartbeat_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.Column(
            "stopped_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_polling_workers_last_heartbeat_at",
        "polling_workers",
        ["last_heartbeat_at"],
        unique=False,
    )
    op.create_index(
        "ix_polling_workers_worker_id",
        "polling_workers",
        ["worker_id"],
        unique=True,
    )


def downgrade() -> None:
    """Remove persisted polling worker runtime state."""

    op.drop_index(
        "ix_polling_workers_worker_id",
        table_name="polling_workers",
    )
    op.drop_index(
        "ix_polling_workers_last_heartbeat_at",
        table_name="polling_workers",
    )
    op.drop_table("polling_workers")
