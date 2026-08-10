"""add observability suite

Revision ID: e7b4d2a91c60
Revises: c2e8a4d17f63
Create Date: 2026-08-09 20:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e7b4d2a91c60"
down_revision: Union[str, Sequence[str], None] = "c2e8a4d17f63"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("routers") as batch_op:
        batch_op.add_column(sa.Column("wireguard_peer_count", sa.Integer()))
        batch_op.add_column(
            sa.Column("wireguard_active_peer_count", sa.Integer())
        )
        batch_op.add_column(sa.Column("wireguard_rx_bytes", sa.BigInteger()))
        batch_op.add_column(sa.Column("wireguard_tx_bytes", sa.BigInteger()))
        batch_op.add_column(
            sa.Column(
                "wireguard_last_collected_at",
                sa.DateTime(timezone=True),
            )
        )

    with op.batch_alter_table("alerts") as batch_op:
        batch_op.drop_constraint("ck_alerts_alert_type", type_="check")
        batch_op.create_check_constraint(
            "ck_alerts_alert_type",
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures', "
            "'certificate_expiring', 'routeros_outdated', "
            "'wireguard_peer_inactive')",
        )

    op.create_table(
        "router_metric_samples",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "router_id",
            sa.Integer(),
            sa.ForeignKey("routers.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("cpu_usage_percent", sa.Float()),
        sa.Column("memory_usage_percent", sa.Float()),
        sa.Column("uptime_seconds", sa.BigInteger()),
        sa.Column("poll_duration_ms", sa.Integer(), nullable=False),
        sa.Column("wireguard_peer_count", sa.Integer()),
        sa.Column("wireguard_active_peer_count", sa.Integer()),
        sa.Column("wireguard_rx_bytes", sa.BigInteger()),
        sa.Column("wireguard_tx_bytes", sa.BigInteger()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_router_metric_samples_router_collected",
        "router_metric_samples",
        ["router_id", "collected_at"],
    )
    op.create_index(
        "ix_router_metric_samples_collected_at",
        "router_metric_samples",
        ["collected_at"],
    )

    op.create_table(
        "wireguard_peer_states",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "router_id",
            sa.Integer(),
            sa.ForeignKey("routers.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("peer_reference", sa.String(length=64), nullable=False),
        sa.Column("display_name", sa.String(length=100), nullable=False),
        sa.Column("interface_name", sa.String(length=100)),
        sa.Column(
            "disabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
        sa.Column("last_handshake_seconds", sa.Integer()),
        sa.Column("rx_bytes", sa.BigInteger(), nullable=False),
        sa.Column("tx_bytes", sa.BigInteger(), nullable=False),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint(
            "router_id",
            "peer_reference",
            name="uq_wireguard_peer_states_router_reference",
        ),
    )
    op.create_index(
        "ix_wireguard_peer_states_router_collected",
        "wireguard_peer_states",
        ["router_id", "collected_at"],
    )

    op.create_table(
        "alert_notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "alert_id",
            sa.Integer(),
            sa.ForeignKey("alerts.id", ondelete="SET NULL"),
        ),
        sa.Column("event_type", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("payload_json", sa.Text(), nullable=False),
        sa.Column(
            "attempt_count", sa.Integer(), nullable=False, server_default="0"
        ),
        sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("delivered_at", sa.DateTime(timezone=True)),
        sa.Column("last_error", sa.String(length=255)),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "event_type IN ('opened', 'resolved')",
            name="ck_alert_notifications_event_type",
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'delivered', 'dead')",
            name="ck_alert_notifications_status",
        ),
    )
    op.create_index(
        "ix_alert_notifications_due",
        "alert_notifications",
        ["status", "next_attempt_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_alert_notifications_due", table_name="alert_notifications")
    op.drop_table("alert_notifications")
    op.drop_index(
        "ix_wireguard_peer_states_router_collected",
        table_name="wireguard_peer_states",
    )
    op.drop_table("wireguard_peer_states")
    op.drop_index(
        "ix_router_metric_samples_collected_at",
        table_name="router_metric_samples",
    )
    op.drop_index(
        "ix_router_metric_samples_router_collected",
        table_name="router_metric_samples",
    )
    op.drop_table("router_metric_samples")

    op.execute(
        "DELETE FROM alerts WHERE alert_type = 'wireguard_peer_inactive'"
    )
    with op.batch_alter_table("alerts") as batch_op:
        batch_op.drop_constraint("ck_alerts_alert_type", type_="check")
        batch_op.create_check_constraint(
            "ck_alerts_alert_type",
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures', "
            "'certificate_expiring', 'routeros_outdated')",
        )

    with op.batch_alter_table("routers") as batch_op:
        batch_op.drop_column("wireguard_last_collected_at")
        batch_op.drop_column("wireguard_tx_bytes")
        batch_op.drop_column("wireguard_rx_bytes")
        batch_op.drop_column("wireguard_active_peer_count")
        batch_op.drop_column("wireguard_peer_count")
