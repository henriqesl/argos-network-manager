"""restore management IP uniqueness

Revision ID: 9c2e7a4b1d35
Revises: 8b1f4c2d6e90
Create Date: 2026-08-06 00:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9c2e7a4b1d35"
down_revision: Union[str, Sequence[str], None] = "8b1f4c2d6e90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

CONSTRAINT_NAME = "uq_routers_management_ip"


def _has_management_ip_constraint() -> bool:
    inspector = sa.inspect(op.get_bind())

    return any(
        constraint.get("column_names") == ["management_ip"]
        for constraint in inspector.get_unique_constraints(
            "routers"
        )
    )


def upgrade() -> None:
    """Restore the intended database uniqueness invariant."""

    if _has_management_ip_constraint():
        return

    duplicate = op.get_bind().execute(
        sa.text(
            "SELECT management_ip FROM routers "
            "GROUP BY management_ip HAVING COUNT(*) > 1 "
            "LIMIT 1"
        )
    ).first()

    if duplicate is not None:
        raise RuntimeError(
            "Cannot restore management IP uniqueness while "
            "duplicate router addresses exist."
        )

    with op.batch_alter_table("routers") as batch_op:
        batch_op.create_unique_constraint(
            CONSTRAINT_NAME,
            ["management_ip"],
        )


def downgrade() -> None:
    """Preserve the invariant intended by earlier migrations."""

    pass
