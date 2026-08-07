import argparse
import sqlite3
from contextlib import closing
from pathlib import Path

from sqlalchemy.engine import make_url

from app.core.config import settings


def database_path_from_url(database_url: str) -> Path:
    """Return the filesystem path from a file-backed SQLite URL."""

    url = make_url(database_url)

    if url.get_backend_name() != "sqlite":
        raise ValueError("Database backup supports SQLite only.")

    if not url.database or url.database == ":memory:":
        raise ValueError("Database backup requires a file-backed database.")

    return Path(url.database).resolve()


def create_database_backup(
    source: Path,
    destination: Path,
) -> Path:
    """Create and verify a consistent online SQLite backup."""

    source = source.resolve()
    destination = destination.resolve()

    if source == destination:
        raise ValueError("Backup destination must differ from the database.")

    if not source.is_file():
        raise FileNotFoundError(f"Database file not found: {source}")

    if destination.exists():
        raise FileExistsError(f"Backup already exists: {destination}")

    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_name(f".{destination.name}.tmp")

    if temporary.exists():
        temporary.unlink()

    try:
        with (
            closing(sqlite3.connect(source)) as source_connection,
            closing(sqlite3.connect(temporary)) as backup_connection,
        ):
            source_connection.backup(backup_connection)
            integrity_result = backup_connection.execute(
                "PRAGMA integrity_check"
            ).fetchone()

        if integrity_result != ("ok",):
            raise RuntimeError(
                "SQLite integrity check failed for the generated backup."
            )

        temporary.replace(destination)
    except Exception:
        temporary.unlink(missing_ok=True)
        raise

    return destination


def main() -> None:
    """Create a backup using the configured ARGOS database."""

    parser = argparse.ArgumentParser(
        description="Create a consistent backup of the ARGOS SQLite database."
    )
    parser.add_argument(
        "destination",
        type=Path,
        help="Destination path inside the current runtime.",
    )
    arguments = parser.parse_args()

    backup_path = create_database_backup(
        database_path_from_url(settings.database_url),
        arguments.destination,
    )
    print(backup_path)


if __name__ == "__main__":
    main()
