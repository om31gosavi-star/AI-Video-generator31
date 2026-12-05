import hashlib
import hmac
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from app.config import settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt, digest = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
        return hmac.compare_digest(dk.hex(), digest)
    except ValueError:
        return False


def get_db_path() -> str:
    db_path = Path(settings.database_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return str(db_path)


@contextmanager
def get_db():
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'creator',
                credits_balance INTEGER NOT NULL DEFAULT 0,
                subscription_tier TEXT NOT NULL DEFAULT 'open-source-local',
                avatar_color TEXT NOT NULL DEFAULT '#7c3aed',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                description TEXT DEFAULT '',
                prompt TEXT DEFAULT '',
                generation_mode TEXT NOT NULL DEFAULT 'text-to-video',
                model TEXT NOT NULL DEFAULT 'ltx-video-2b',
                workspace_id TEXT DEFAULT 'local-default',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS generations (
                id TEXT PRIMARY KEY,
                project_id TEXT,
                user_id TEXT NOT NULL,
                prompt TEXT NOT NULL,
                negative_prompt TEXT DEFAULT '',
                enhanced_prompt TEXT DEFAULT '',
                mode TEXT NOT NULL,
                status TEXT NOT NULL,
                progress INTEGER NOT NULL DEFAULT 0,
                status_message TEXT DEFAULT '',
                error_message TEXT DEFAULT '',
                output_file TEXT DEFAULT '',
                input_image TEXT DEFAULT '',
                model TEXT NOT NULL,
                workflow_name TEXT DEFAULT '',
                aspect_ratio TEXT DEFAULT '16:9',
                resolution TEXT DEFAULT '704x400',
                duration REAL NOT NULL DEFAULT 3.0,
                seed INTEGER DEFAULT -1,
                comfyui_prompt_id TEXT DEFAULT '',
                credits_used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                completed_at TEXT DEFAULT '',
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            -- Future startup readiness: team workspaces & API access keys
            CREATE TABLE IF NOT EXISTS api_keys (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                key_prefix TEXT NOT NULL,
                key_hash TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )

        # Ensure default local creator user exists so dashboard works immediately
        existing_user = conn.execute(
            "SELECT id FROM users WHERE id = ?", ("local-creator",)
        ).fetchone()
        if not existing_user:
            conn.execute(
                """
                INSERT INTO users (id, name, email, password_hash, role, credits_balance, subscription_tier, avatar_color, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "local-creator",
                    "OM Creator",
                    "creator@omaivideostudio.local",
                    hash_password("om-studio-local-default"),
                    "admin",
                    0,
                    "open-source-local",
                    "#7c3aed",
                    utc_now_iso(),
                ),
            )

        # Seed an initial starter project if projects table is empty
        project_count = conn.execute("SELECT COUNT(*) AS cnt FROM projects").fetchone()["cnt"]
        if project_count == 0:
            now = utc_now_iso()
            conn.execute(
                """
                INSERT INTO projects (id, user_id, name, description, prompt, generation_mode, model, workspace_id, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    "local-creator",
                    "Starter Cinema Reel",
                    "Default studio workspace project for text-to-video and image-to-video experiments.",
                    "Cyberpunk rain-soaked Tokyo street at midnight, neon reflections on wet asphalt, slow dolly forward, anamorphic lens flare",
                    "text-to-video",
                    "ltx-video-2b",
                    "local-default",
                    now,
                    now,
                ),
            )

        # Seed default settings if absent
        defaults = {
            "comfyui_url": settings.comfyui_url,
            "comfyui_models_dir": settings.comfyui_models_dir,
            "default_model": "ltx-video-2b",
            "prompt_enhancer_mode": "local_cinematic",
            "ollama_url": settings.ollama_url,
            "ollama_model": settings.ollama_model,
            "default_aspect_ratio": "16:9",
        }
        now = utc_now_iso()
        for key, value in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)",
                (key, value or "", now),
            )
