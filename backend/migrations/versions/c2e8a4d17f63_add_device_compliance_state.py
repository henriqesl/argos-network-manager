"""add device compliance state

Revision ID: c2e8a4d17f63
Revises: b9d4e6f210ab
Create Date: 2026-08-09 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c2e8a4d17f63"
down_revision: Union[str, Sequence[str], None] = "b9d4e6f210ab"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("routers") as batch_op:
        batch_op.add_column(
            sa.Column(
                "certificate_expires_at",
                sa.DateTime(timezone=True),
                nullable=True,
            )
        )

    with op.batch_alter_table("alerts") as batch_op:
        batch_op.add_column(
            sa.Column("observed_text", sa.String(length=50), nullable=True)
        )
        batch_op.add_column(
            sa.Column("threshold_text", sa.String(length=50), nullable=True)
        )
        batch_op.drop_constraint("ck_alerts_alert_type", type_="check")
        batch_op.create_check_constraint(
            "ck_alerts_alert_type",
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures', "
            "'certificate_expiring', 'routeros_outdated')",
        )


def downgrade() -> None:
    op.execute(
        "DELETE FROM alerts WHERE alert_type IN "
        "('certificate_expiring', 'routeros_outdated')"
    )
    with op.batch_alter_table("alerts") as batch_op:
        batch_op.drop_constraint("ck_alerts_alert_type", type_="check")
        batch_op.create_check_constraint(
            "ck_alerts_alert_type",
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures')",
        )
        batch_op.drop_column("threshold_text")
        batch_op.drop_column("observed_text")

    with op.batch_alter_table("routers") as batch_op:
        batch_op.drop_column("certificate_expires_at")
