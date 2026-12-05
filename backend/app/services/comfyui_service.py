import asyncio
import json
import os
import random
import subprocess
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx
import websockets

from app.config import settings
from app.database.db import get_db, utc_now_iso
from app.models.registry import ModelDefinition, get_model
from app.services.ffmpeg_service import get_ffmpeg_exe


def get_runtime_setting(key: str, fallback: str = "") -> str:
    try:
        with get_db() as conn:
            row = conn.execute("SELECT value FROM app_settings WHERE key = ?", (key,)).fetchone()
            if row and row["value"]:
                return row["value"]
    except Exception:
        pass
    return fallback


def get_comfyui_base_url() -> str:
    return get_runtime_setting("comfyui_url", settings.comfyui_url).rstrip("/")


async def check_comfyui_status() -> dict[str, Any]:
    """Query ComfyUI /system_stats and /object_info to report live availability & installed checkpoints."""
    base_url = get_comfyui_base_url()
    try:
        async with httpx.AsyncClient(timeout=3.5) as client:
            stats_resp = await client.get(f"{base_url}/system_stats")
            stats_resp.raise_for_status()
            stats = stats_resp.json()

            # Query available models/nodes via object_info
            obj_resp = await client.get(f"{base_url}/object_info", timeout=6.0)
            obj_info = obj_resp.json() if obj_resp.status_code == 200 else {}

        checkpoints = (
            obj_info.get("CheckpointLoaderSimple", {})
            .get("input", {})
            .get("required", {})
            .get("ckpt_name", [[]])[0]
        )
        unets = (
            obj_info.get("UNETLoader", {})
            .get("input", {})
            .get("required", {})
            .get("unet_name", [[]])[0]
        )
        clips = (
            obj_info.get("CLIPLoader", {})
            .get("input", {})
            .get("required", {})
            .get("clip_name", [[]])[0]
        )
        vaes = (
            obj_info.get("VAELoader", {})
            .get("input", {})
            .get("required", {})
            .get("vae_name", [[]])[0]
        )

        return {
            "online": True,
            "url": base_url,
            "system_stats": stats,
            "available_nodes": list(obj_info.keys()),
            "installed_files": {
                "checkpoints": checkpoints if isinstance(checkpoints, list) else [],
                "diffusion_models": unets if isinstance(unets, list) else [],
                "text_encoders": clips if isinstance(clips, list) else [],
                "vae": vaes if isinstance(vaes, list) else [],
            },
            "error": None,
        }
    except Exception as exc:
        # Also inspect local COMFYUI_MODELS_DIR if configured
        local_files = _scan_local_models_dir()
        return {
            "online": False,
            "url": base_url,
            "system_stats": None,
            "available_nodes": [],
            "installed_files": local_files,
            "error": f"ComfyUI unreachable at {base_url}: {exc}",
        }


def _scan_local_models_dir() -> dict[str, list[str]]:
    models_dir = get_runtime_setting("comfyui_models_dir", settings.comfyui_models_dir)
    result = {"checkpoints": [], "diffusion_models": [], "text_encoders": [], "vae": []}
    if not models_dir or not os.path.isdir(models_dir):
        return result
    for folder, key in [
        ("checkpoints", "checkpoints"),
        ("diffusion_models", "diffusion_models"),
        ("unet", "diffusion_models"),
        ("text_encoders", "text_encoders"),
        ("clip", "text_encoders"),
        ("vae", "vae"),
    ]:
        p = Path(models_dir) / folder
        if p.is_dir():
            for f in p.iterdir():
                if f.is_file() and f.suffix.lower() in {".safetensors", ".ckpt", ".gguf", ".pt"}:
                    if f.name not in result[key]:
                        result[key].append(f.name)
    return result


def check_model_installed(model: ModelDefinition, comfy_status: dict[str, Any]) -> dict[str, Any]:
    """Determine if a model's required checkpoints exist in ComfyUI or configured models dir."""
    files = comfy_status.get("installed_files", {})
    all_found = set(
        files.get("checkpoints", [])
        + files.get("diffusion_models", [])
        + files.get("text_encoders", [])
        + files.get("vae", [])
    )

    missing_files = []
    present_files = []
    for req in model.required_checkpoints:
        fname = req["filename"]
        # Match exact or partial stem (e.g., GGUF quantized variants)
        if fname in all_found:
            present_files.append(fname)
        else:
            missing_files.append(fname)

    if not comfy_status.get("online"):
        if not missing_files and present_files:
            status = "weights_found_comfy_offline"
        else:
            status = "comfyui_offline"
    elif not missing_files:
        status = "ready"
    else:
        status = "weights_missing"

    return {
        "availability_status": status,
        "installed": len(missing_files) == 0 and comfy_status.get("online", False),
        "present_files": present_files,
        "missing_files": missing_files,
    }


def _replace_tokens(obj: Any, replacements: dict[str, Any]) -> Any:
    if isinstance(obj, dict):
        return {k: _replace_tokens(v, replacements) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_replace_tokens(item, replacements) for item in obj]
    if isinstance(obj, str) and obj in replacements:
        return replacements[obj]
    return obj


def _align_frame_count(model: ModelDefinition, duration: float) -> int:
    raw_frames = max(9, int(round(duration * model.default_fps)))
    if model.family == "LTX-Video":
        # LTX-Video requires 8*k + 1 frames
        k = max(1, round((raw_frames - 1) / 8))
        return k * 8 + 1
    # Wan 2.2 requires 4*k + 1 frames
    k = max(2, round((raw_frames - 1) / 4))
    return k * 4 + 1


def build_workflow_payload(
    model: ModelDefinition,
    mode: str,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    duration: float,
    seed: int,
    steps: int,
    cfg: float,
    output_prefix: str,
    image_filename: str = "",
    motion_strength: float = 0.85,
    workflow_override: str | None = None,
) -> tuple[dict[str, Any], str]:
    workflow_file = workflow_override or model.workflows.get(mode)
    if not workflow_file:
        raise ValueError(f"Model {model.id} does not support mode '{mode}'")

    wf_path = Path(settings.workflows_dir) / workflow_file
    if not wf_path.is_file():
        raise FileNotFoundError(f"Workflow file not found: {wf_path}")

    with open(wf_path, "r", encoding="utf-8") as f:
        template = json.load(f)

    ckpt = next((r["filename"] for r in model.required_checkpoints if r["type"] == "checkpoint"), "")
    unet = next((r["filename"] for r in model.required_checkpoints if r["type"] == "diffusion_model"), "")
    clip = next((r["filename"] for r in model.required_checkpoints if r["type"] == "clip"), "")
    vae = next((r["filename"] for r in model.required_checkpoints if r["type"] == "vae"), "")

    actual_seed = seed if seed >= 0 else random.randint(1, 2_147_483_647)
    length = _align_frame_count(model, duration)

    replacements = {
        "__PROMPT__": prompt,
        "__NEGATIVE_PROMPT__": negative_prompt,
        "__WIDTH__": width,
        "__HEIGHT__": height,
        "__LENGTH__": length,
        "__SEED__": actual_seed,
        "__STEPS__": steps,
        "__CFG__": cfg,
        "__FPS__": model.default_fps,
        "__OUTPUT_PREFIX__": output_prefix,
        "__IMAGE_NAME__": image_filename,
        "__MOTION_STRENGTH__": motion_strength,
        "__CHECKPOINT__": ckpt,
        "__UNET__": unet,
        "__CLIP__": clip,
        "__VAE__": vae,
    }
    return _replace_tokens(template, replacements), workflow_file


def _update_generation_row(generation_id: str, **fields: Any) -> None:
    if not fields:
        return
    cols = ", ".join(f"{k} = ?" for k in fields.keys())
    vals = list(fields.values()) + [generation_id]
    with get_db() as conn:
        conn.execute(f"UPDATE generations SET {cols} WHERE id = ?", vals)


async def upload_image_to_comfyui(image_path: str) -> str:
    base_url = get_comfyui_base_url()
    filename = Path(image_path).name
    async with httpx.AsyncClient(timeout=30.0) as client:
        with open(image_path, "rb") as f:
            files = {"image": (filename, f, "application/octet-stream")}
            resp = await client.post(f"{base_url}/upload/image", files=files, data={"overwrite": "true"})
            resp.raise_for_status()
            data = resp.json()
            return data.get("name", filename)


async def execute_generation_job(
    generation_id: str,
    model: ModelDefinition,
    mode: str,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    duration: float,
    seed: int,
    steps: int,
    cfg: float,
    local_image_path: str | None = None,
    motion_strength: float = 0.85,
    workflow_override: str | None = None,
) -> None:
    """Run real ComfyUI generation job in background and track real WebSocket/history progress."""
    base_url = get_comfyui_base_url()
    client_id = str(uuid.uuid4())
    output_prefix = f"om_studio_{generation_id[:8]}"

    try:
        _update_generation_row(
            generation_id,
            status="validating",
            progress=2,
            status_message="Connecting to ComfyUI engine and verifying workflow...",
        )

        comfy_status = await check_comfyui_status()
        if not comfy_status["online"]:
            _update_generation_row(
                generation_id,
                status="failed",
                progress=0,
                status_message="ComfyUI offline",
                error_message=(
                    f"ComfyUI engine is offline at {base_url}. "
                    "Start ComfyUI locally (e.g., `python main.py --lowvram`) and verify the URL in Settings."
                ),
                completed_at=utc_now_iso(),
            )
            return

        # Verify required model checkpoints exist on ComfyUI
        model_check = check_model_installed(model, comfy_status)
        if not model_check["installed"]:
            missing_list = ", ".join(model_check["missing_files"])
            _update_generation_row(
                generation_id,
                status="failed",
                progress=0,
                status_message="Required model weights not installed",
                error_message=(
                    f"Cannot run {model.name}: missing checkpoint file(s) in ComfyUI: {missing_list}. "
                    "Visit Model Library for download and setup instructions."
                ),
                completed_at=utc_now_iso(),
            )
            return

        uploaded_image_name = ""
        if mode == "image-to-video":
            if not local_image_path or not os.path.isfile(local_image_path):
                _update_generation_row(
                    generation_id,
                    status="failed",
                    progress=0,
                    status_message="Input image missing",
                    error_message="Uploaded source image could not be found on disk.",
                    completed_at=utc_now_iso(),
                )
                return
            _update_generation_row(
                generation_id,
                status="uploading",
                progress=5,
                status_message="Uploading reference image to ComfyUI...",
            )
            uploaded_image_name = await upload_image_to_comfyui(local_image_path)

        workflow_json, wf_name = build_workflow_payload(
            model=model,
            mode=mode,
            prompt=prompt,
            negative_prompt=negative_prompt,
            width=width,
            height=height,
            duration=duration,
            seed=seed,
            steps=steps,
            cfg=cfg,
            output_prefix=output_prefix,
            image_filename=uploaded_image_name,
            motion_strength=motion_strength,
            workflow_override=workflow_override,
        )

        # Verify nodes in workflow exist in ComfyUI object_info
        available_nodes = set(comfy_status.get("available_nodes", []))
        if available_nodes:
            missing_nodes = sorted(
                {
                    node["class_type"]
                    for node in workflow_json.values()
                    if node.get("class_type") not in available_nodes
                }
            )
            if missing_nodes:
                _update_generation_row(
                    generation_id,
                    status="failed",
                    progress=0,
                    status_message="Missing ComfyUI nodes",
                    error_message=(
                        f"Your ComfyUI installation is missing required nodes for {wf_name}: "
                        f"{', '.join(missing_nodes)}. Update ComfyUI or install the required custom nodes."
                    ),
                    completed_at=utc_now_iso(),
                )
                return

        parsed = urlparse(base_url)
        ws_scheme = "wss" if parsed.scheme == "https" else "ws"
        ws_url = f"{ws_scheme}://{parsed.netloc}/ws?clientId={client_id}"

        async with httpx.AsyncClient(timeout=30.0) as client:
            queue_resp = await client.post(
                f"{base_url}/prompt",
                json={"prompt": workflow_json, "client_id": client_id},
            )
            if queue_resp.status_code != 200:
                _update_generation_row(
                    generation_id,
                    status="failed",
                    progress=0,
                    status_message="ComfyUI rejected workflow",
                    error_message=f"ComfyUI /prompt error ({queue_resp.status_code}): {queue_resp.text[:500]}",
                    completed_at=utc_now_iso(),
                )
                return
            prompt_id = queue_resp.json().get("prompt_id", "")

        _update_generation_row(
            generation_id,
            status="running",
            progress=8,
            comfyui_prompt_id=prompt_id,
            status_message="Queued in ComfyUI. Waiting for diffusion execution...",
        )

        # Listen to ComfyUI WebSocket for real progress
        execution_error: str | None = None
        completed = False
        try:
            async with websockets.connect(ws_url, open_timeout=10, close_timeout=5) as ws:
                deadline = asyncio.get_event_loop().time() + settings.comfyui_timeout_seconds
                while asyncio.get_event_loop().time() < deadline:
                    try:
                        raw_msg = await asyncio.wait_for(ws.recv(), timeout=5.0)
                    except asyncio.TimeoutError:
                        # Check history as heartbeat fallback
                        if await _check_history_done(base_url, prompt_id):
                            completed = True
                            break
                        continue

                    if isinstance(raw_msg, bytes):
                        continue

                    msg = json.loads(raw_msg)
                    mtype = msg.get("type")
                    mdata = msg.get("data", {})

                    if mdata.get("prompt_id") and mdata.get("prompt_id") != prompt_id:
                        continue

                    if mtype == "executing":
                        node_id = mdata.get("node")
                        if node_id is None:
                            completed = True
                            break
                        node_cls = workflow_json.get(str(node_id), {}).get("class_type", f"Node {node_id}")
                        _update_generation_row(
                            generation_id,
                            status="running",
                            status_message=f"Executing {node_cls}...",
                        )
                    elif mtype == "progress":
                        val = int(mdata.get("value", 0))
                        mx = max(1, int(mdata.get("max", 1)))
                        pct = min(95, max(10, int(10 + (val / mx) * 85)))
                        _update_generation_row(
                            generation_id,
                            status="running",
                            progress=pct,
                            status_message=f"Denoising step {val}/{mx}...",
                        )
                    elif mtype == "execution_error":
                        execution_error = mdata.get("exception_message") or "ComfyUI execution error"
                        break
        except Exception as ws_exc:
            # Fallback to polling /history/{prompt_id}
            deadline = asyncio.get_event_loop().time() + settings.comfyui_timeout_seconds
            while asyncio.get_event_loop().time() < deadline:
                if await _check_history_done(base_url, prompt_id):
                    completed = True
                    break
                await asyncio.sleep(2.0)
            if not completed and not execution_error:
                execution_error = f"Timed out or WebSocket error waiting for ComfyUI: {ws_exc}"

        if execution_error:
            _update_generation_row(
                generation_id,
                status="failed",
                progress=0,
                status_message="ComfyUI execution failed",
                error_message=execution_error,
                completed_at=utc_now_iso(),
            )
            return

        # Retrieve output file from ComfyUI /history/{prompt_id}
        output_filename = await _download_comfyui_output(base_url, prompt_id, generation_id)
        if not output_filename:
            _update_generation_row(
                generation_id,
                status="failed",
                progress=0,
                status_message="No video output produced",
                error_message="ComfyUI finished execution but no video file was returned in history outputs.",
                completed_at=utc_now_iso(),
            )
            return

        _update_generation_row(
            generation_id,
            status="completed",
            progress=100,
            output_file=output_filename,
            status_message="Video generation completed.",
            completed_at=utc_now_iso(),
        )
    except Exception as exc:
        _update_generation_row(
            generation_id,
            status="failed",
            progress=0,
            status_message="Generation error",
            error_message=str(exc),
            completed_at=utc_now_iso(),
        )


async def _check_history_done(base_url: str, prompt_id: str) -> bool:
    if not prompt_id:
        return False
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{base_url}/history/{prompt_id}")
            if resp.status_code == 200:
                data = resp.json()
                return prompt_id in data
    except Exception:
        pass
    return False


async def _download_comfyui_output(base_url: str, prompt_id: str, generation_id: str) -> str | None:
    async with httpx.AsyncClient(timeout=60.0) as client:
        hist_resp = await client.get(f"{base_url}/history/{prompt_id}")
        hist_resp.raise_for_status()
        history = hist_resp.json().get(prompt_id, {})
        outputs = history.get("outputs", {})

        target_item = None
        for node_output in outputs.values():
            for key in ("videos", "gifs", "images"):
                items = node_output.get(key)
                if isinstance(items, list) and items:
                    for item in items:
                        fname = item.get("filename", "")
                        if fname.lower().endswith((".mp4", ".webm", ".mov", ".gif", ".webp")):
                            target_item = item
                            break
                if target_item:
                    break
            if target_item:
                break

        if not target_item:
            return None

        params = {
            "filename": target_item["filename"],
            "subfolder": target_item.get("subfolder", ""),
            "type": target_item.get("type", "output"),
        }
        view_resp = await client.get(f"{base_url}/view", params=params)
        view_resp.raise_for_status()

        orig_ext = Path(target_item["filename"]).suffix.lower() or ".mp4"
        raw_path = Path(settings.generated_dir) / f"gen_{generation_id[:12]}{orig_ext}"
        with open(raw_path, "wb") as f:
            f.write(view_resp.content)

        # Ensure MP4 H.264 output if ComfyUI produced webm/gif/webp
        if orig_ext != ".mp4":
            mp4_path = Path(settings.generated_dir) / f"gen_{generation_id[:12]}.mp4"
            exe = get_ffmpeg_exe()
            proc = subprocess.run(
                [
                    exe, "-y", "-i", str(raw_path),
                    "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", str(mp4_path),
                ],
                capture_output=True,
                text=True,
                timeout=120,
                check=False,
            )
            if proc.returncode == 0 and mp4_path.is_file():
                try:
                    raw_path.unlink()
                except OSError:
                    pass
                return mp4_path.name

        return raw_path.name
