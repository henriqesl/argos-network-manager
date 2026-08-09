"""add audit events

Revision ID: a7f2c9e54b31
Revises: d6f3b8a10c42
Create Date: 2026-08-09 00:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7f2c9e54b31"
down_revision: Union[str, Sequence[str], None] = "d6f3b8a10c42"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the append-only operational audit log."""

    op.create_table(
        "audit_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("outcome", sa.String(length=16), nullable=False),
        sa.Column("actor_user_id", sa.Integer(), nullable=True),
        sa.Column("actor_username", sa.String(length=64), nullable=True),
        sa.Column("actor_role", sa.String(length=20), nullable=True),
        sa.Column("source_ip", sa.String(length=45), nullable=True),
        sa.Column("target_type", sa.String(length=32), nullable=True),
        sa.Column("target_id", sa.String(length=64), nullable=True),
        sa.Column("target_label", sa.String(length=100), nullable=True),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "outcome IN ('success', 'failure')",
            name=op.f("ck_audit_events_outcome"),
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["users.id"],
            name=op.f("fk_audit_events_actor_user_id_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_audit_events")),
    )
    op.create_index(
        op.f("ix_audit_events_created_at"),
        "audit_events",
        ["created_at"],
        unique=False,
    )
    op.create_index(
        "ix_audit_events_event_created",
        "audit_events",
        ["event_type", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_audit_events_actor_created",
        "audit_events",
        ["actor_user_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_audit_events_target_created",
        "audit_events",
        ["target_type", "target_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    """Remove the audit log."""

    op.drop_index(
        "ix_audit_events_target_created",
        table_name="audit_events",
    )
    op.drop_index(
        "ix_audit_events_actor_created",
        table_name="audit_events",
    )
    op.drop_index(
        "ix_audit_events_event_created",
        table_name="audit_events",
    )
    op.drop_index(
        op.f("ix_audit_events_created_at"),
        table_name="audit_events",
    )
    op.drop_table("audit_events")
