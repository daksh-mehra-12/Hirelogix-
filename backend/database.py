import logging
from sqlalchemy import create_engine, text, event
from sqlalchemy.orm import sessionmaker, declarative_base
from backend.config import settings

logger = logging.getLogger(__name__)

# Handle SQLite connect args
connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

if settings.DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        try:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA journal_mode=WAL;")
            cursor.execute("PRAGMA synchronous=NORMAL;")
            cursor.execute("PRAGMA busy_timeout=10000;")
            cursor.close()
        except Exception as ex:
            logger.warning(f"Failed to set SQLite PRAGMA: {ex}")

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from backend.models import (
        User,
        Job,
        SavedJob,
        Application,
        ResumeProfile,
        UserPreferences,
        RecruiterContact
    )
    Base.metadata.create_all(bind=engine)

    # Safe lightweight SQLite migration for new Application tracking columns
    try:
        with engine.connect() as conn:
            # Check existing columns in applications
            cols_result = conn.execute(text("PRAGMA table_info(applications)")).fetchall()
            existing_cols = {row[1] for row in cols_result}
            
            if "recruiter_name" not in existing_cols:
                conn.execute(text("ALTER TABLE applications ADD COLUMN recruiter_name VARCHAR(255) DEFAULT ''"))
            if "recruiter_email" not in existing_cols:
                conn.execute(text("ALTER TABLE applications ADD COLUMN recruiter_email VARCHAR(255) DEFAULT ''"))
            if "recruiter_contacted_at" not in existing_cols:
                conn.execute(text("ALTER TABLE applications ADD COLUMN recruiter_contacted_at DATETIME"))
            if "follow_up_date" not in existing_cols:
                conn.execute(text("ALTER TABLE applications ADD COLUMN follow_up_date DATETIME"))

            # Check existing columns in user_preferences
            pref_cols_result = conn.execute(text("PRAGMA table_info(user_preferences)")).fetchall()
            existing_pref_cols = {row[1] for row in pref_cols_result}

            if "theme" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN theme VARCHAR(32) DEFAULT 'dark'"))
            if "accent_color" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN accent_color VARCHAR(32) DEFAULT 'coral'"))
            if "sound_enabled" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN sound_enabled BOOLEAN DEFAULT 1"))
            if "particles_3d" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN particles_3d BOOLEAN DEFAULT 1"))
            if "min_match_score" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN min_match_score INTEGER DEFAULT 60"))
            if "default_batch_count" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN default_batch_count INTEGER DEFAULT 10"))
            if "work_modes" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN work_modes TEXT DEFAULT '{\"remote\": true, \"hybrid\": true, \"onsite\": false}'"))
            if "ai_tone" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN ai_tone VARCHAR(64) DEFAULT 'Executive & Impact-driven'"))
            if "analysis_depth" not in existing_pref_cols:
                conn.execute(text("ALTER TABLE user_preferences ADD COLUMN analysis_depth VARCHAR(32) DEFAULT 'Balanced'"))

            # Check existing columns in resume_profiles
            rp_cols_result = conn.execute(text("PRAGMA table_info(resume_profiles)")).fetchall()
            existing_rp_cols = {row[1] for row in rp_cols_result}

            if "location" not in existing_rp_cols:
                conn.execute(text("ALTER TABLE resume_profiles ADD COLUMN location VARCHAR(255) DEFAULT ''"))
            if "target_salary" not in existing_rp_cols:
                conn.execute(text("ALTER TABLE resume_profiles ADD COLUMN target_salary VARCHAR(255) DEFAULT ''"))

            conn.commit()
    except Exception as e:
        logger.warning(f"Database schema migration check notice: {e}")

    logger.info("Database tables verified and initialized successfully.")
