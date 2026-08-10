"""add operational alerts

Revision ID: b9d4e6f210ab
Revises: a7f2c9e54b31
Create Date: 2026-08-09 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b9d4e6f210ab"
down_revision: Union[str, Sequence[str], None] = "a7f2c9e54b31"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "alerts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("router_id", sa.Integer(), nullable=False),
        sa.Column("router_name", sa.String(length=100), nullable=False),
        sa.Column("alert_type", sa.String(length=32), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("active_slot", sa.Integer(), nullable=True),
        sa.Column("observed_value", sa.Float(), nullable=True),
        sa.Column("threshold_value", sa.Float(), nullable=True),
        sa.Column("first_triggered_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_triggered_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("acknowledged_by_user_id", sa.Integer(), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.CheckConstraint(
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures')",
            name=op.f("ck_alerts_alert_type"),
        ),
        sa.CheckConstraint(
            "severity IN ('warning', 'critical')",
            name=op.f("ck_alerts_severity"),
        ),
        sa.CheckConstraint(
            "status IN ('open', 'acknowledged', 'resolved')",
            name=op.f("ck_alerts_status"),
        ),
        sa.CheckConstraint(
            "(status = 'resolved' AND active_slot IS NULL) OR "
            "(status != 'resolved' AND active_slot = 1)",
            name=op.f("ck_alerts_active_slot"),
        ),
        sa.ForeignKeyConstraint(
            ["router_id"], ["routers.id"], ondelete="CASCADE",
            name=op.f("fk_alerts_router_id_routers")
        ),
        sa.ForeignKeyConstraint(
            ["acknowledged_by_user_id"], ["users.id"], ondelete="SET NULL",
            name=op.f("fk_alerts_acknowledged_by_user_id_users")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_alerts")),
        sa.UniqueConstraint(
            "router_id", "alert_type", "active_slot",
            name="uq_alerts_router_type_active"
        ),
    )
    op.create_index(
        "ix_alerts_status_triggered", "alerts",
        ["status", "last_triggered_at"], unique=False
    )
    op.create_index(
        "ix_alerts_router_triggered", "alerts",
        ["router_id", "last_triggered_at"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_alerts_router_triggered", table_name="alerts")
    op.drop_index("ix_alerts_status_triggered", table_name="alerts")
    op.drop_table("alerts")
