from fastapi import APIRouter, HTTPException

from app.models.registry import get_model, list_models
from app.services.comfyui_service import check_comfyui_status, check_model_installed
from app.services.hardware_service import detect_nvidia_gpu, evaluate_model_compatibility

router = APIRouter(prefix="/api", tags=["Models"])


@router.get("/models")
async def get_models():
    gpu = detect_nvidia_gpu()
    comfy = await check_comfyui_status()

    enriched = []
    for model in list_models():
        compat = evaluate_model_compatibility(model, gpu)
        install_state = check_model_installed(model, comfy)
        enriched.append(
            {
                **model.to_dict(),
                "compatibility": compat,
                "availability": install_state,
            }
        )

    return {
        "models": enriched,
        "gpu": gpu,
        "comfyui_online": comfy["online"],
        "comfyui_url": comfy["url"],
    }


@router.get("/models/{model_id}")
async def get_model_detail(model_id: str):
    model = get_model(model_id)
    if not model:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found in registry.")
    gpu = detect_nvidia_gpu()
    comfy = await check_comfyui_status()
    return {
        **model.to_dict(),
        "compatibility": evaluate_model_compatibility(model, gpu),
        "availability": check_model_installed(model, comfy),
    }
