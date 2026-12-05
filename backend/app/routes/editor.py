import uuid
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.config import settings
from app.schemas.studio import TrimVideoRequest, VideoEditProcessRequest
from app.services.ffmpeg_service import probe_video_info, process_video_edit, trim_video

router = APIRouter(prefix="/api", tags=["Video Editor & Media"])

ALLOWED_VIDEO_EXT = {".mp4", ".webm", ".mov", ".mkv"}
ALLOWED_AUDIO_EXT = {".mp3", ".wav", ".aac", ".m4a", ".ogg"}


def _resolve_media_path(filename: str) -> Path:
    safe_name = Path(filename).name
    if safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    for base in (Path(settings.generated_dir), Path(settings.upload_dir)):
        candidate = base / safe_name
        if candidate.is_file():
            return candidate
    raise HTTPException(status_code=404, detail=f"Media file '{safe_name}' not found.")


@router.post("/edit/upload")
async def upload_editor_media(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_VIDEO_EXT and ext not in ALLOWED_AUDIO_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported media format '{ext}'. Supported video: MP4, WEBM, MOV. Audio: MP3, WAV, AAC, M4A.",
        )

    data = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if not data or len(data) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File size must be <= {settings.max_upload_mb} MB.")

    kind = "video" if ext in ALLOWED_VIDEO_EXT else "audio"
    saved_name = f"edit_{kind}_{uuid.uuid4().hex[:10]}{ext}"
    saved_path = Path(settings.upload_dir) / saved_name
    with open(saved_path, "wb") as f:
        f.write(data)

    meta = {}
    if kind == "video":
        try:
            meta = probe_video_info(str(saved_path))
        except Exception as exc:
            meta = {"warning": str(exc)}

    return {
        "filename": saved_name,
        "original_name": file.filename,
        "kind": kind,
        "preview_url": f"/api/uploads/{saved_name}",
        "download_url": f"/api/download/{saved_name}",
        "meta": meta,
    }


@router.get("/edit/probe/{filename}")
async def probe_media(filename: str):
    media_path = _resolve_media_path(filename)
    try:
        info = probe_video_info(str(media_path))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    return {"filename": media_path.name, **info}


@router.post("/edit/trim")
async def edit_trim_video(req: TrimVideoRequest):
    input_path = _resolve_media_path(req.filename)
    out_stem = Path(req.output_name).stem if req.output_name else f"trimmed_{uuid.uuid4().hex[:10]}"
    out_name = f"{out_stem}.mp4"
    output_path = Path(settings.generated_dir) / out_name

    try:
        info = trim_video(str(input_path), str(output_path), req.start_time, req.end_time)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    return {
        "status": "completed",
        "filename": out_name,
        "output_url": f"/api/videos/{out_name}",
        "download_url": f"/api/download/{out_name}",
        "meta": info,
    }


@router.post("/edit/process")
async def edit_process_video(req: VideoEditProcessRequest):
    input_path = _resolve_media_path(req.filename)
    audio_path: str | None = None
    if req.audio_filename:
        audio_path = str(_resolve_media_path(req.audio_filename))

    out_stem = Path(req.output_name).stem if req.output_name else f"edited_{uuid.uuid4().hex[:10]}"
    out_name = f"{out_stem}.mp4"
    output_path = Path(settings.generated_dir) / out_name

    try:
        info = process_video_edit(
            input_path=str(input_path),
            output_path=str(output_path),
            start_time=req.start_time,
            end_time=req.end_time,
            cut_start=req.cut_start,
            cut_end=req.cut_end,
            overlay_text=req.overlay_text,
            overlay_position=req.overlay_position,
            overlay_color=req.overlay_color,
            overlay_font_size=req.overlay_font_size,
            overlay_start=req.overlay_start,
            overlay_end=req.overlay_end,
            fade_in=req.fade_in,
            fade_out=req.fade_out,
            audio_path=audio_path,
            audio_mode=req.audio_mode,
            audio_volume=req.audio_volume,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    return {
        "status": "completed",
        "filename": out_name,
        "output_url": f"/api/videos/{out_name}",
        "download_url": f"/api/download/{out_name}",
        "meta": info,
    }


@router.get("/download/{filename}")
async def download_file(filename: str):
    file_path = _resolve_media_path(filename)
    return FileResponse(
        path=str(file_path),
        filename=file_path.name,
        media_type="application/octet-stream",
    )


@router.get("/videos/{filename}")
async def stream_generated_video(filename: str):
    safe_name = Path(filename).name
    if safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    file_path = Path(settings.generated_dir) / safe_name
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Video not found.")
    return FileResponse(path=str(file_path), media_type="video/mp4")


@router.get("/uploads/{filename}")
async def serve_uploaded_file(filename: str):
    safe_name = Path(filename).name
    if safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    file_path = Path(settings.upload_dir) / safe_name
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Uploaded file not found.")
    return FileResponse(path=str(file_path))
