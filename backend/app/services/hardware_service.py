import os
import platform
import shutil
import subprocess
from typing import Any

from app.config import settings
from app.models.registry import ModelDefinition, list_models


def resolve_ffmpeg_executable() -> tuple[str | None, str]:
    """Locate ffmpeg either via configured FFMPEG_PATH, system PATH, or imageio-ffmpeg."""
    if settings.ffmpeg_path and os.path.isfile(settings.ffmpeg_path):
        return settings.ffmpeg_path, "configured"

    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg, "system_path"

    try:
        import imageio_ffmpeg

        bundled = imageio_ffmpeg.get_ffmpeg_exe()
        if bundled and os.path.isfile(bundled):
            return bundled, "imageio_ffmpeg"
    except Exception:
        pass

    return None, "missing"


def detect_nvidia_gpu() -> dict[str, Any]:
    """Query nvidia-smi for real GPU name, VRAM, free memory, and driver version."""
    try:
        proc = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.free,memory.used,driver_version",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=4,
            check=False,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return {
                "available": False,
                "name": "No NVIDIA GPU detected",
                "vram_total_mb": 0,
                "vram_total_gb": 0.0,
                "vram_free_mb": 0,
                "vram_free_gb": 0.0,
                "vram_used_mb": 0,
                "driver_version": None,
                "error": proc.stderr.strip() or "nvidia-smi returned no devices",
            }

        first_line = proc.stdout.strip().splitlines()[0]
        parts = [p.strip() for p in first_line.split(",")]
        name = parts[0]
        total_mb = int(float(parts[1]))
        free_mb = int(float(parts[2]))
        used_mb = int(float(parts[3]))
        driver = parts[4] if len(parts) > 4 else None

        return {
            "available": True,
            "name": name,
            "vram_total_mb": total_mb,
            "vram_total_gb": round(total_mb / 1024.0, 2),
            "vram_free_mb": free_mb,
            "vram_free_gb": round(free_mb / 1024.0, 2),
            "vram_used_mb": used_mb,
            "driver_version": driver,
            "error": None,
        }
    except FileNotFoundError:
        return {
            "available": False,
            "name": "nvidia-smi not found",
            "vram_total_mb": 0,
            "vram_total_gb": 0.0,
            "vram_free_mb": 0,
            "vram_free_gb": 0.0,
            "vram_used_mb": 0,
            "driver_version": None,
            "error": "NVIDIA drivers / nvidia-smi not found on PATH",
        }
    except Exception as exc:
        return {
            "available": False,
            "name": "GPU detection error",
            "vram_total_mb": 0,
            "vram_total_gb": 0.0,
            "vram_free_mb": 0,
            "vram_free_gb": 0.0,
            "vram_used_mb": 0,
            "driver_version": None,
            "error": str(exc),
        }


def get_system_ram_gb() -> float:
    try:
        if platform.system() == "Windows":
            import ctypes

            class MEMORYSTATUSEX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = MEMORYSTATUSEX()
            stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat))
            return round(stat.ullTotalPhys / (1024**3), 1)
    except Exception:
        pass
    return 0.0


def evaluate_model_compatibility(model: ModelDefinition, gpu_info: dict[str, Any]) -> dict[str, Any]:
    """Compute honest hardware compatibility verdict for a model against detected VRAM."""
    if not gpu_info.get("available"):
        return {
            "status": "no_gpu",
            "can_run": False,
            "badge": "No NVIDIA GPU",
            "recommended_resolution": "512x288",
            "recommended_duration": 2.0,
            "message": "No NVIDIA GPU detected. Local diffusion video generation requires an NVIDIA CUDA GPU (>=6GB VRAM).",
            "suggested_alternative": None,
        }

    vram_gb = float(gpu_info.get("vram_total_gb", 0.0))
    if vram_gb >= model.recommended_vram_gb:
        default_res = model.resolutions_by_aspect.get("16:9", ["704x400"])[-1]
        return {
            "status": "optimal",
            "can_run": True,
            "badge": "Optimal",
            "recommended_resolution": default_res,
            "recommended_duration": model.supported_durations[-1],
            "message": f"Your {gpu_info['name']} ({vram_gb} GB VRAM) meets the recommended {model.recommended_vram_gb} GB VRAM.",
            "suggested_alternative": None,
        }

    if vram_gb >= model.min_vram_gb - 0.2:
        low_res = model.resolutions_by_aspect.get("16:9", ["512x288"])[0]
        return {
            "status": "tight_with_offload",
            "can_run": True,
            "badge": "Low-VRAM Mode",
            "recommended_resolution": low_res,
            "recommended_duration": min(3.0, model.supported_durations[-1]),
            "message": (
                f"Your {gpu_info['name']} has {vram_gb} GB VRAM (min {model.min_vram_gb} GB, recommended {model.recommended_vram_gb} GB). "
                f"Run ComfyUI with --lowvram, use FP8/GGUF weights, and keep resolution <= {low_res} at 2-3s."
            ),
            "suggested_alternative": "ltx-video-2b" if model.id != "ltx-video-2b" else None,
        }

    # Insufficient VRAM
    compatible = [
        m.id
        for m in list_models()
        if vram_gb >= (m.min_vram_gb - 0.2)
    ]
    return {
        "status": "insufficient_vram",
        "can_run": False,
        "badge": "Insufficient VRAM",
        "recommended_resolution": model.resolutions_by_aspect.get("16:9", ["512x288"])[0],
        "recommended_duration": 2.0,
        "message": (
            f"{model.name} requires at least {model.min_vram_gb} GB VRAM (recommended {model.recommended_vram_gb} GB), "
            f"but your {gpu_info['name']} has {vram_gb} GB VRAM. Running this model will likely fail with CUDA Out-of-Memory."
        ),
        "suggested_alternative": compatible[0] if compatible else "ltx-video-2b",
    }


def get_hardware_summary() -> dict[str, Any]:
    gpu = detect_nvidia_gpu()
    ffmpeg_path, ffmpeg_source = resolve_ffmpeg_executable()
    ram_gb = get_system_ram_gb()
    disk = shutil.disk_usage(os.path.abspath(settings.generated_dir))

    recommended_model = "ltx-video-2b"
    vram_gb = gpu.get("vram_total_gb", 0.0)
    if vram_gb >= 12.0:
        recommended_model = "wan2.2-t2v-a14b"
    elif vram_gb >= 8.0:
        recommended_model = "wan2.2-ti2v-5b"

    return {
        "os": f"{platform.system()} {platform.release()}",
        "cpu_cores": os.cpu_count() or 1,
        "ram_total_gb": ram_gb,
        "disk_free_gb": round(disk.free / (1024**3), 1),
        "gpu": gpu,
        "ffmpeg": {
            "available": ffmpeg_path is not None,
            "path": ffmpeg_path,
            "source": ffmpeg_source,
        },
        "recommended_model_id": recommended_model,
        "recommended_launch_flags": "--lowvram --preview-method auto" if 0 < vram_gb <= 8.0 else "--normalvram",
    }
