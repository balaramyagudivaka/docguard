"""Database connection: one place that knows how to talk to PostgreSQL."""

import os

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Read the address from an environment variable, with the local Docker database as default.
DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql+psycopg://docguard:docguard@localhost:5432/docguard"
)

# Hosts like Neon and Render give URLs starting with "postgresql://" (or "postgres://").
# SQLAlchemy needs to be told to use the psycopg driver we installed.
for prefix in ("postgres://", "postgresql://"):
    if DATABASE_URL.startswith(prefix):
        DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len(prefix):]

engine = create_engine(DATABASE_URL)          # the connection to the database
SessionLocal = sessionmaker(bind=engine)      # a factory that makes sessions


class Base(DeclarativeBase):
    """Every table class inherits from this, so SQLAlchemy can find them all."""


def init_db() -> None:
    """Turn on the pgvector extension, then create any tables that don't exist yet."""
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    Base.metadata.create_all(bind=engine)


def get_db():
    """Give each request its own session, and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
