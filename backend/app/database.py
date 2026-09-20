import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if not DATABASE_URL:
    # A blank process-level variable should not hide the value in backend/.env.
    load_dotenv(override=True)
    DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing or empty. Set it in backend/.env to your Neon PostgreSQL URL.")

if not DATABASE_URL.startswith(("postgresql://", "postgres://", "sqlite:///")):
    raise RuntimeError(
        "DATABASE_URL must start with postgresql:// for Neon "
        "(or sqlite:/// only when ALLOW_SQLITE=true)."
    )

if DATABASE_URL.startswith("sqlite") and os.getenv("ALLOW_SQLITE", "false").lower() != "true":
    raise RuntimeError(
        "SQLite is disabled. Set DATABASE_URL to your Neon PostgreSQL URL. "
        "For local-only development, explicitly set ALLOW_SQLITE=true."
    )

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgres://"):]
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgresql://"):]

if DATABASE_URL.startswith("postgresql+psycopg://") and "sslmode=" not in DATABASE_URL:
    DATABASE_URL += "&sslmode=require" if "?" in DATABASE_URL else "?sslmode=require"

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)

Base = declarative_base()
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
