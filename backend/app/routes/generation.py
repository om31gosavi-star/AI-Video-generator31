import asyncio
import io
import os
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from PIL import Image

from app.config import settings
from app.database.db import get_db, utc_now_iso
from app.models.registry import get_model
from app.schemas.studio import PromptEnhanceRequest, PromptEnhanceResponse, TextToVideoRequest
from app.services.auth_service import resolve_current_user
from app.services.comfyui_service import (
    check_comfyui_status,
    check_model_installed,
    execute_generation_job,
    get_runtime_setting,
)
from app.services.hardware_service import detect_nvidia_gpu, evaluate_model_compatibility
from app.services.prompt_enhancer import enhance_prompt_local, enhance_prompt_ollama

router = APIRouter(prefix="/api", tags=["Generation"])

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def _row_to_job(row) -> dict:
    d = dict(row)
    out = d.get("output_file") or ""
    d["output_url"] = f"/api/videos/{out}" if out else ""
    d["download_url"] = f"/api/download/{out}" if out else ""
    return d


def _parse_resolution(resolution: str | None, aspect_ratio: str, model) -> tuple[int, int, str]:
    choices = model.resolutions_by_aspect.get(aspect_ratio) or ["512x288"]
    chosen = resolution if (resolution and "x" in resolution) else choices[0]
    try:
        w_s, h_s = chosen.lower().split("x", 1)
        w, h = int(w_s), int(h_s)
        if w < 128 or h < 128 or w > 2048 or h > 2048:
            raise ValueError()
        return w, h, f"{w}x{h}"
    except Exception:
        w_s, h_s = choices[0].split("x", 1)
        return int(w_s), int(h_s), choices[0]


@router.post("/prompts/enhance", response_model=PromptEnhanceResponse)
async def enhance_prompt(req: PromptEnhanceRequest):
    engine = req.enhancer_engine or get_runtime_setting("prompt_enhancer_mode", "local_cinematic")
    if engine == "ollama":
        enhanced, neg, engine_used = await enhance_prompt_ollama(
            prompt=req.prompt,
            mode=req.mode,
            style=req.style,
            camera_movement=req.camera_movement,
            motion_description=req.motion_description,
            ollama_url=get_runtime_setting("ollama_url", settings.ollama_url),
            ollama_model=get_runtime_setting("ollama_model", settings.ollama_model),
        )
        notes = "Enhanced using local LLM / cinematic pipeline (no paid API)."
    else:
        enhanced, neg = enhance_prompt_local(
            prompt=req.prompt,
            mode=req.mode,
            style=req.style,
            camera_movement=req.camera_movement,
            motion_description=req.motion_description,
        )
        engine_used = "local_cinematic"
        notes = "Enhanced locally with zero-cost cinematic prompt engineering rules."

    return PromptEnhanceResponse(
        original_prompt=req.prompt,
        enhanced_prompt=enhanced,
        suggested_negative_prompt=neg,
        engine_used=engine_used,
        notes=notes,
    )


@router.post("/generate")
async def generate_text_to_video(
    req: TextToVideoRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)
    model = get_model(req.model)
    if not model:
        raise HTTPException(status_code=404, detail=f"Unknown AI model '{req.model}'.")
    if "text-to-video" not in model.modes:
        raise HTTPException(status_code=400, detail=f"Model '{model.name}' does not support text-to-video.")

    width, height, res_str = _parse_resolution(req.resolution, req.aspect_ratio, model)

    comfy_status = await check_comfyui_status()
    if not comfy_status["online"]:
        raise HTTPException(
            status_code=503,
            detail=(
                f"ComfyUI engine is offline at {comfy_status['url']}. "
                "Cannot generate video without a running ComfyUI backend. "
                "Start ComfyUI locally (e.g. `python main.py --lowvram`) and retry."
            ),
        )

    model_check = check_model_installed(model, comfy_status)
    if not model_check["installed"]:
        missing = ", ".join(model_check["missing_files"])
        raise HTTPException(
            status_code=422,
            detail=(
                f"Required model weights for {model.name} are not installed in ComfyUI: {missing}. "
                "Open Model Library to view download links and setup instructions."
            ),
        )

    gpu = detect_nvidia_gpu()
    compat = evaluate_model_compatibility(model, gpu)
    if not compat["can_run"] and gpu.get("available"):
        raise HTTPException(
            status_code=400,
            detail=f"{compat['message']} Recommended alternative: {compat['suggested_alternative']}.",
        )

    gen_id = str(uuid.uuid4())
    wf_name = req.workflow_name or model.workflows.get("text-to-video", "")
    steps = req.steps or model.default_steps
    cfg = req.cfg or model.default_cfg
    now = utc_now_iso()

    with get_db() as conn:
        project_id = req.project_id
        if project_id:
            proj = conn.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
            if not proj:
                project_id = None
        conn.execute(
            """
            INSERT INTO generations (
                id, project_id, user_id, prompt, negative_prompt, enhanced_prompt,
                mode, status, progress, status_message, error_message, output_file,
                input_image, model, workflow_name, aspect_ratio, resolution,
                duration, seed, comfyui_prompt_id, credits_used, created_at, completed_at
            )
            VALUES (?, ?, ?, ?, ?, '', 'text-to-video', 'queued', 0, 'Queued for ComfyUI execution', '', '', '', ?, ?, ?, ?, ?, ?, '', 0, ?, '')
            """,
            (
                gen_id,
                project_id,
                user["id"],
                req.prompt,
                req.negative_prompt,
                model.id,
                wf_name,
                req.aspect_ratio,
                res_str,
                req.duration,
                req.seed,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM generations WHERE id = ?", (gen_id,)).fetchone()

    asyncio.create_task(
        execute_generation_job(
            generation_id=gen_id,
            model=model,
            mode="text-to-video",
            prompt=req.prompt,
            negative_prompt=req.negative_prompt,
            width=width,
            height=height,
            duration=req.duration,
            seed=req.seed,
            steps=steps,
            cfg=cfg,
            workflow_override=req.workflow_name,
        )
    )

    return _row_to_job(row)


@router.post("/generate-image")
async def generate_image_to_video(
    image: UploadFile = File(...),
    prompt: str = Form(...),
    negative_prompt: str = Form(
        "blurry, distorted subject, morphing artifacts, flickering, watermark, low quality"
    ),
    camera_movement: str = Form(""),
    motion_description: str = Form(""),
    motion_strength: float = Form(0.85),
    model_id: str = Form("ltx-video-2b"),
    aspect_ratio: str = Form("16:9"),
    duration: float = Form(3.0),
    resolution: str = Form(""),
    seed: int = Form(-1),
    project_id: str = Form(""),
    authorization: Optional[str] = Header(default=None),
):
    user = resolve_current_user(authorization)

    if not image.filename:
        raise HTTPException(status_code=400, detail="Uploaded image filename is required.")
    ext = Path(image.filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image format '{ext}'. Allowed formats: JPG, PNG, WEBP.",
        )

    raw_bytes = await image.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(raw_bytes) == 0 or len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Image file size must be between 1 byte and {settings.max_upload_mb} MB.",
        )

    # Validate image integrity with Pillow
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
    except Exception:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image.")

    safe_img_name = f"i2v_{uuid.uuid4().hex[:12]}{ext}"
    saved_img_path = Path(settings.upload_dir) / safe_img_name
    with open(saved_img_path, "wb") as f:
        f.write(raw_bytes)

    model = get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail=f"Unknown AI model '{model_id}'.")
    if "image-to-video" not in model.modes:
        raise HTTPException(status_code=400, detail=f"Model '{model.name}' does not support image-to-video.")

    comfy_status = await check_comfyui_status()
    if not comfy_status["online"]:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Image uploaded ({safe_img_name}), but ComfyUI engine is offline at {comfy_status['url']}. "
                "Start ComfyUI locally to execute image-to-video workflows."
            ),
        )

    model_check = check_model_installed(model, comfy_status)
    if not model_check["installed"]:
        missing = ", ".join(model_check["missing_files"])
        raise HTTPException(
            status_code=422,
            detail=(
                f"Image uploaded ({safe_img_name}), but required weights for {model.name} are missing in ComfyUI: {missing}."
            ),
        )

    gpu = detect_nvidia_gpu()
    compat = evaluate_model_compatibility(model, gpu)
    if not compat["can_run"] and gpu.get("available"):
        raise HTTPException(
            status_code=400,
            detail=f"{compat['message']} Recommended alternative: {compat['suggested_alternative']}.",
        )

    full_prompt_parts = [prompt.strip()]
    if camera_movement.strip():
        full_prompt_parts.append(f"camera movement: {camera_movement.strip()}")
    if motion_description.strip():
        full_prompt_parts.append(f"motion: {motion_description.strip()}")
    combined_prompt = ", ".join(full_prompt_parts)

    width, height, res_str = _parse_resolution(resolution or None, aspect_ratio, model)
    gen_id = str(uuid.uuid4())
    wf_name = model.workflows.get("image-to-video", "")
    now = utc_now_iso()

    with get_db() as conn:
        pid = project_id or None
        if pid:
            if not conn.execute("SELECT id FROM projects WHERE id = ?", (pid,)).fetchone():
                pid = None
        conn.execute(
            """
            INSERT INTO generations (
                id, project_id, user_id, prompt, negative_prompt, enhanced_prompt,
                mode, status, progress, status_message, error_message, output_file,
                input_image, model, workflow_name, aspect_ratio, resolution,
                duration, seed, comfyui_prompt_id, credits_used, created_at, completed_at
            )
            VALUES (?, ?, ?, ?, ?, '', 'image-to-video', 'queued', 0, 'Queued for ComfyUI I2V execution', '', '', ?, ?, ?, ?, ?, ?, ?, '', 0, ?, '')
            """,
            (
                gen_id,
                pid,
                user["id"],
                combined_prompt,
                negative_prompt,
                safe_img_name,
                model.id,
                wf_name,
                aspect_ratio,
                res_str,
                duration,
                seed,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM generations WHERE id = ?", (gen_id,)).fetchone()

    asyncio.create_task(
        execute_generation_job(
            generation_id=gen_id,
            model=model,
            mode="image-to-video",
            prompt=combined_prompt,
            negative_prompt=negative_prompt,
            width=width,
            height=height,
            duration=duration,
            seed=seed,
            steps=model.default_steps,
            cfg=model.default_cfg,
            local_image_path=str(saved_img_path),
            motion_strength=max(0.1, min(1.0, motion_strength)),
        )
    )

    return _row_to_job(row)


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM generations WHERE id = ?", (job_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")
    return _row_to_job(row)


@router.get("/history")
async def get_generation_history(
    mode: Optional[str] = None,
    project_id: Optional[str] = None,
    limit: int = 50,
):
    query = "SELECT * FROM generations WHERE 1=1"
    params: list = []
    if mode:
        query += " AND mode = ?"
        params.append(mode)
    if project_id:
        query += " AND project_id = ?"
        params.append(project_id)
    query += " ORDER BY created_at DESC LIMIT ?"
    params.append(min(200, max(1, limit)))

    with get_db() as conn:
        rows = conn.execute(query, params).fetchall()

    return {"items": [_row_to_job(r) for r in rows], "count": len(rows)}


@router.delete("/history/{job_id}")
async def delete_generation(job_id: str):
    with get_db() as conn:
        row = conn.execute("SELECT output_file FROM generations WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Generation not found.")
        out_file = row["output_file"]
        conn.execute("DELETE FROM generations WHERE id = ?", (job_id,))

    if out_file:
        p = Path(settings.generated_dir) / Path(out_file).name
        if p.is_file():
            try:
                p.unlink()
            except OSError:
                pass
    return {"deleted": True, "id": job_id}
