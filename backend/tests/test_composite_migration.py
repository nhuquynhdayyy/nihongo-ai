import importlib.util
from pathlib import Path
from uuid import UUID

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, inspect, text


def test_composite_flag_migration_marks_only_legacy_composite_exam(
    composite_migration_cases, temporary_migration_database
):
    case = composite_migration_cases
    engine = create_engine(temporary_migration_database)
    migration_path = (
        Path(__file__).parents[1]
        / "alembic"
        / "versions"
        / "b2c3d4e5f6a7_add_exam_composite_flag.py"
    )
    spec = importlib.util.spec_from_file_location(
        "composite_exam_flag_migration", migration_path
    )
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "CREATE TABLE exams ("
                    "id UUID PRIMARY KEY, title VARCHAR(255) NOT NULL, "
                    "skill_type VARCHAR(50) NOT NULL, jlpt_level VARCHAR(10) NOT NULL, "
                    "passage_id UUID NULL, is_generated_by_ai BOOLEAN, "
                    "created_at TIMESTAMP NULL)"
                )
            )
            connection.execute(
                text(
                    "CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL)"
                )
            )
            connection.execute(
                text("INSERT INTO alembic_version (version_num) VALUES (:revision)"),
                {"revision": case["previous_revision"]},
            )
            for exam in case["exams"]:
                connection.execute(
                    text(
                        "INSERT INTO exams "
                        "(id, title, skill_type, jlpt_level, is_generated_by_ai) "
                        "VALUES (:id, :title, :skill_type, :jlpt_level, :is_generated_by_ai)"
                    ),
                    {
                        "id": UUID(exam["id"]),
                        "title": exam["title"],
                        "skill_type": exam["skill_type"],
                        "jlpt_level": exam["jlpt_level"],
                        "is_generated_by_ai": exam["is_generated_by_ai"],
                    },
                )

        with engine.begin() as connection:
            assert connection.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one() == case["previous_revision"]
            with Operations.context(MigrationContext.configure(connection)):
                migration.upgrade()
            connection.execute(
                text("UPDATE alembic_version SET version_num = :revision"),
                {"revision": migration.revision},
            )

        with engine.connect() as connection:
            actual = {
                str(row.id): row.is_composite
                for row in connection.execute(
                    text("SELECT id, is_composite FROM exams")
                )
            }
            expected = {
                exam["id"]: exam["expected_is_composite"] for exam in case["exams"]
            }
            version = connection.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one()

        assert "is_composite" in {column["name"] for column in inspect(engine).get_columns("exams")}
        assert actual == expected
        assert version == migration.revision
    finally:
        engine.dispose()
