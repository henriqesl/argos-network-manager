import sqlite3
from pathlib import Path

import pytest

from app.maintenance.database_backup import (
    create_database_backup,
    database_path_from_url,
)


def test_extracts_absolute_sqlite_database_path() -> None:
    path = database_path_from_url(
        "sqlite+aiosqlite:////var/lib/argos/argos.db"
    )

    assert path == Path("/var/lib/argos/argos.db").resolve()


@pytest.mark.parametrize(
    "database_url",
    [
        "sqlite+aiosqlite:///:memory:",
        "postgresql://argos:secret@database/argos",
    ],
)
def test_rejects_unsupported_database_urls(database_url: str) -> None:
    with pytest.raises(ValueError):
        database_path_from_url(database_url)


def test_creates_consistent_sqlite_backup(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    destination = tmp_path / "backups" / "argos.db"

    with sqlite3.connect(source) as connection:
        connection.execute("CREATE TABLE routers (name TEXT NOT NULL)")
        connection.execute(
            "INSERT INTO routers (name) VALUES (?)",
            ("router-01",),
        )
        connection.commit()

    result = create_database_backup(source, destination)

    with sqlite3.connect(destination) as connection:
        routers = connection.execute(
            "SELECT name FROM routers"
        ).fetchall()
        integrity = connection.execute(
            "PRAGMA integrity_check"
        ).fetchone()

    assert result == destination
    assert routers == [("router-01",)]
    assert integrity == ("ok",)


def test_does_not_overwrite_existing_backup(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    destination = tmp_path / "backup.db"
    source.touch()
    destination.write_text("keep", encoding="utf-8")

    with pytest.raises(FileExistsError):
        create_database_backup(source, destination)

    assert destination.read_text(encoding="utf-8") == "keep"
