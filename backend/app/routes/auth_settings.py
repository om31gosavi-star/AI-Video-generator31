import uuid
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from app.config import settings
from app.database.db import get_db, hash_password, utc_now_iso, verify_password
from app.schemas.studio import LoginRequest, ProfileUpdateRequest, RegisterRequest, SettingsUpdateRequest
from app.services.auth_service import create_access_token, resolve_current_user

router = APIRouter(prefix="/api", tags=["Auth & Settings"])


@router.get("/auth/profile")
async def get_profile(authorization: Optional[str] = Header(default=None)):
    user = resolve_current_user(authorization)
    with get_db() as conn:
        proj_cnt = conn.execute("SELECT COUNT(*) AS c FROM projects WHERE user_id = ?", (user["id"],)).fetchone()["c"]
        gen_cnt = conn.execute("SELECT COUNT(*) AS c FROM generations WHERE user_id = ?", (user["id"],)).fetchone()["c"]
        done_cnt = conn.execute(
            "SELECT COUNT(*) AS c FROM generations WHERE user_id = ? AND status = 'completed'",
            (user["id"],),
        ).fetchone()["c"]
    return {
        "user": user,
        "stats": {
            "projects": proj_cnt,
            "total_generations": gen_cnt,
            "completed_generations": done_cnt,
        },
        "architecture_flags": {
            "enable_credits": settings.enable_credits,
            "enable_cloud_queue": settings.enable_cloud_queue,
        },
    }


@router.post("/auth/register")
async def register_user(req: RegisterRequest):
    email_norm = req.email.strip().lower()
    uid = str(uuid.uuid4())
    now = utc_now_iso()
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_norm,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        conn.execute(
            """
            INSERT INTO users (id, name, email, password_hash, role, credits_balance, subscription_tier, avatar_color, created_at)
            VALUES (?, ?, ?, ?, 'creator', 0, 'open-source-local', '#6366f1', ?)
            """,
            (uid, req.name.strip(), email_norm, hash_password(req.password), now),
        )
        user = dict(
            conn.execute(
                "SELECT id, name, email, role, credits_balance, subscription_tier, avatar_color, created_at FROM users WHERE id = ?",
                (uid,),
            ).fetchone()
        )
    token = create_access_token(uid, email_norm)
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.post("/auth/login")
async def login_user(req: LoginRequest):
    email_norm = req.email.strip().lower()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email_norm,)).fetchone()
        if not row or not verify_password(req.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        user = {
            k: row[k]
            for k in ("id", "name", "email", "role", "credits_balance", "subscription_tier", "avatar_color", "created_at")
        }
    token = create_access_token(user["id"], user["email"])
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.put("/auth/profile")
async def update_profile(
    req: ProfileUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)
    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    if not updates:
        return {"user": user}
    cols = ", ".join(f"{k} = ?" for k in updates.keys())
    vals = list(updates.values()) + [user["id"]]
    with get_db() as conn:
        conn.execute(f"UPDATE users SET {cols} WHERE id = ?", vals)
        row = conn.execute(
            "SELECT id, name, email, role, credits_balance, subscription_tier, avatar_color, created_at FROM users WHERE id = ?",
            (user["id"],),
        ).fetchone()
    return {"user": dict(row)}


@router.get("/settings")
async def get_settings():
    with get_db() as conn:
        rows = conn.execute("SELECT key, value, updated_at FROM app_settings").fetchall()
    return {"settings": {r["key"]: r["value"] for r in rows}}


@router.put("/settings")
async def update_settings(req: SettingsUpdateRequest):
    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    now = utc_now_iso()
    with get_db() as conn:
        for k, v in updates.items():
            conn.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (k, str(v).strip(), now),
            )
        rows = conn.execute("SELECT key, value FROM app_settings").fetchall()
    return {"settings": {r["key"]: r["value"] for r in rows}}
