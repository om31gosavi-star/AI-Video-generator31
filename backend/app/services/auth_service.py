import base64
import hashlib
import hmac
import json
import time
from typing import Optional

from app.config import settings
from app.database.db import get_db


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": int(time.time()) + settings.access_token_expire_minutes * 60,
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii").rstrip("=")
    sig = hmac.new(settings.secret_key.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def decode_access_token(token: str) -> Optional[dict]:
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(
            settings.secret_key.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        padded = raw + "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def resolve_current_user(authorization: Optional[str]) -> dict:
    """Resolve authenticated user from Bearer token, or default local-creator for zero-friction local studio."""
    user_id = "local-creator"
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        payload = decode_access_token(token)
        if payload and payload.get("sub"):
            user_id = payload["sub"]

    with get_db() as conn:
        row = conn.execute(
            "SELECT id, name, email, role, credits_balance, subscription_tier, avatar_color, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            row = conn.execute(
                "SELECT id, name, email, role, credits_balance, subscription_tier, avatar_color, created_at FROM users WHERE id = ?",
                ("local-creator",),
            ).fetchone()
        return dict(row)
