import uuid
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from app.database.db import get_db, utc_now_iso
from app.schemas.studio import ProjectCreateRequest, ProjectUpdateRequest
from app.services.auth_service import resolve_current_user

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.get("")
async def list_projects(authorization: Optional[str] = Header(default=None)):
    user = resolve_current_user(authorization)
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT p.*,
                   (SELECT COUNT(*) FROM generations g WHERE g.project_id = p.id) AS generation_count
            FROM projects p
            WHERE p.user_id = ?
            ORDER BY p.updated_at DESC
            """,
            (user["id"],),
        ).fetchall()
    return {"projects": [dict(r) for r in rows]}


@router.post("")
async def create_project(
    req: ProjectCreateRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)
    pid = str(uuid.uuid4())
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO projects (id, user_id, name, description, prompt, generation_mode, model, workspace_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'local-default', ?, ?)
            """,
            (pid, user["id"], req.name, req.description, req.prompt, req.generation_mode, req.model, now, now),
        )
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (pid,)).fetchone()
    return dict(row)


@router.patch("/{project_id}")
async def update_project(
    project_id: str,
    req: ProjectUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)
    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")
    updates["updated_at"] = utc_now_iso()
    cols = ", ".join(f"{k} = ?" for k in updates.keys())
    vals = list(updates.values()) + [project_id, user["id"]]

    with get_db() as conn:
        cur = conn.execute(f"UPDATE projects SET {cols} WHERE id = ? AND user_id = ?", vals)
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Project not found.")
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    return dict(row)


@router.delete("/{project_id}")
async def delete_project(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)
    with get_db() as conn:
        cur = conn.execute("DELETE FROM projects WHERE id = ? AND user_id = ?", (project_id, user["id"]))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Project not found.")
    return {"deleted": True, "id": project_id}
