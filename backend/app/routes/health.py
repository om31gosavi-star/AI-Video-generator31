from fastapi import APIRouter

from app.database.db import get_db
from app.services.comfyui_service import check_comfyui_status
from app.services.hardware_service import get_hardware_summary

router = APIRouter(prefix="/api", tags=["System & Health"])


@router.get("/health")
async def health_check():
    db_ok = True
    db_error = None
    try:
        with get_db() as conn:
            conn.execute("SELECT 1").fetchone()
    except Exception as exc:
        db_ok = False
        db_error = str(exc)

    hardware = get_hardware_summary()
    comfy = await check_comfyui_status()

    return {
        "status": "ok" if db_ok else "degraded",
        "service": "AI Video Generator",
        "database": {"ok": db_ok, "error": db_error},
        "comfyui": {
            "online": comfy["online"],
            "url": comfy["url"],
            "error": comfy["error"],
        },
        "ffmpeg": hardware["ffmpeg"],
        "gpu": hardware["gpu"],
    }


@router.get("/hardware")
async def hardware_info():
    hardware = get_hardware_summary()
    comfy = await check_comfyui_status()
    return {
        **hardware,
        "comfyui_online": comfy["online"],
        "comfyui_url": comfy["url"],
    }
