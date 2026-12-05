from dataclasses import dataclass, field, asdict
from typing import Any


@dataclass
class ModelDefinition:
    id: str
    name: str
    family: str
    version: str
    modes: list[str]  # ["text-to-video", "image-to-video"]
    description: str
    min_vram_gb: float
    recommended_vram_gb: float
    disk_size_gb: float
    default_fps: int
    supported_durations: list[float]
    resolutions_by_aspect: dict[str, list[str]]
    default_steps: int
    default_cfg: float
    workflows: dict[str, str]  # mode -> workflow filename
    required_checkpoints: list[dict[str, str]]
    required_comfy_nodes: list[str]
    license: str
    huggingface_url: str
    install_commands: list[str]
    tags: list[str] = field(default_factory=list)
    diffusers_compatible: bool = True

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


MODEL_REGISTRY: dict[str, ModelDefinition] = {}


def register_model(model: ModelDefinition) -> None:
    MODEL_REGISTRY[model.id] = model


def _init_builtin_models() -> None:
    register_model(
        ModelDefinition(
            id="ltx-video-2b",
            name="LTX-Video 2B (v0.9.5)",
            family="LTX-Video",
            version="0.9.5",
            modes=["text-to-video", "image-to-video"],
            description=(
                "Fast, lightweight DiT video generation model by Lightricks. "
                "Best match for 6GB-8GB NVIDIA laptop GPUs when paired with FP8/GGUF quantization and ComfyUI --lowvram."
            ),
            min_vram_gb=6.0,
            recommended_vram_gb=8.0,
            disk_size_gb=5.8,
            default_fps=24,
            supported_durations=[2.0, 3.0, 4.0, 5.0],
            resolutions_by_aspect={
                "16:9": ["512x288", "704x400", "768x448"],
                "9:16": ["288x512", "400x704", "448x768"],
                "1:1": ["384x384", "512x512"],
            },
            default_steps=20,
            default_cfg=3.0,
            workflows={
                "text-to-video": "ltx_video_t2v.json",
                "image-to-video": "ltx_video_i2v.json",
            },
            required_checkpoints=[
                {
                    "type": "checkpoint",
                    "filename": "ltx-video-2b-v0.9.5.safetensors",
                    "folder": "models/checkpoints",
                    "url": "https://huggingface.co/Lightricks/LTX-Video/resolve/main/ltx-video-2b-v0.9.5.safetensors",
                },
                {
                    "type": "clip",
                    "filename": "t5xxl_fp8_e4m3fn.safetensors",
                    "folder": "models/text_encoders",
                    "url": "https://huggingface.co/comfyanonymous/flux_text_encoders/resolve/main/t5xxl_fp8_e4m3fn.safetensors",
                },
            ],
            required_comfy_nodes=[
                "CheckpointLoaderSimple",
                "CLIPLoader",
                "LTXVConditioning",
                "EmptyLTXVLatentVideo",
                "LTXVScheduler",
                "SamplerCustom",
                "VAEDecode",
                "SaveWEBM",
            ],
            license="Open Weights (LTX-Video License)",
            huggingface_url="https://huggingface.co/Lightricks/LTX-Video",
            install_commands=[
                "# 1. Place LTX-Video 2B checkpoint in ComfyUI/models/checkpoints/",
                "# Download: https://huggingface.co/Lightricks/LTX-Video/blob/main/ltx-video-2b-v0.9.5.safetensors",
                "# 2. Place T5-XXL FP8 text encoder in ComfyUI/models/text_encoders/",
                "# Download: https://huggingface.co/comfyanonymous/flux_text_encoders/blob/main/t5xxl_fp8_e4m3fn.safetensors",
                "# 3. Start ComfyUI with low-VRAM flags for 6GB GPU:",
                "python main.py --lowvram --preview-method auto",
            ],
            tags=["6GB-Friendly", "Fast", "T2V + I2V", "Open-Weights"],
            diffusers_compatible=True,
        )
    )

    register_model(
        ModelDefinition(
            id="wan2.2-ti2v-5b",
            name="Wan 2.2 TI2V 5B (Hybrid)",
            family="Wan 2.2",
            version="2.2-TI2V-5B",
            modes=["text-to-video", "image-to-video"],
            description=(
                "Alibaba Wan 2.2 unified 5B Text & Image-to-Video model. High motion coherence and physics; "
                "requires FP8/GGUF Q4 quantization + CPU offload on 6GB GPUs (8GB+ recommended)."
            ),
            min_vram_gb=6.0,
            recommended_vram_gb=10.0,
            disk_size_gb=11.5,
            default_fps=16,
            supported_durations=[2.0, 3.0, 4.0, 5.0],
            resolutions_by_aspect={
                "16:9": ["640x360", "832x480", "1280x704"],
                "9:16": ["360x640", "480x832", "704x1280"],
                "1:1": ["512x512", "704x704"],
            },
            default_steps=20,
            default_cfg=5.0,
            workflows={
                "text-to-video": "wan22_t2v.json",
                "image-to-video": "wan22_i2v.json",
            },
            required_checkpoints=[
                {
                    "type": "diffusion_model",
                    "filename": "wan2.2_ti2v_5B_fp16.safetensors",
                    "folder": "models/diffusion_models",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "clip",
                    "filename": "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
                    "folder": "models/text_encoders",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "vae",
                    "filename": "wan2.2_vae.safetensors",
                    "folder": "models/vae",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
            ],
            required_comfy_nodes=[
                "UNETLoader",
                "CLIPLoader",
                "VAELoader",
                "EmptyWanLatentVideo",
                "KSampler",
                "VAEDecode",
            ],
            license="Apache 2.0",
            huggingface_url="https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B",
            install_commands=[
                "# 1. Download Wan 2.2 TI2V 5B repackaged weights (or Q4 GGUF for 6GB VRAM)",
                "# https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                "# 2. Place diffusion model in ComfyUI/models/diffusion_models/",
                "# 3. Place umt5_xxl_fp8_e4m3fn_scaled.safetensors in ComfyUI/models/text_encoders/",
                "# 4. Place wan2.2_vae.safetensors in ComfyUI/models/vae/",
                "# 5. Launch ComfyUI with --lowvram for 6GB GPU offloading",
            ],
            tags=["Apache-2.0", "Hybrid T2V/I2V", "High Coherence"],
            diffusers_compatible=True,
        )
    )

    register_model(
        ModelDefinition(
            id="wan2.2-t2v-a14b",
            name="Wan 2.2 T2V A14B (MoE Flagship)",
            family="Wan 2.2",
            version="2.2-T2V-A14B",
            modes=["text-to-video"],
            description=(
                "Flagship 14B active Mixture-of-Experts Text-to-Video model delivering cinematic lighting and motion. "
                "Requires >=12GB VRAM (quantized) or 24GB VRAM (FP16). Not recommended for 6GB GPUs without aggressive GGUF offloading."
            ),
            min_vram_gb=12.0,
            recommended_vram_gb=24.0,
            disk_size_gb=28.0,
            default_fps=16,
            supported_durations=[3.0, 5.0],
            resolutions_by_aspect={
                "16:9": ["832x480", "1280x720"],
                "9:16": ["480x832", "720x1280"],
                "1:1": ["640x640", "720x720"],
            },
            default_steps=25,
            default_cfg=4.0,
            workflows={"text-to-video": "wan22_t2v.json"},
            required_checkpoints=[
                {
                    "type": "diffusion_model",
                    "filename": "wan2.2_t2v_high_noise_14B_fp8_scaled.safetensors",
                    "folder": "models/diffusion_models",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "clip",
                    "filename": "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
                    "folder": "models/text_encoders",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "vae",
                    "filename": "wan_2.1_vae.safetensors",
                    "folder": "models/vae",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
            ],
            required_comfy_nodes=["UNETLoader", "CLIPLoader", "VAELoader", "KSampler", "VAEDecode"],
            license="Apache 2.0",
            huggingface_url="https://huggingface.co/Wan-AI/Wan2.2-T2V-A14B",
            install_commands=[
                "# Requires 12GB-24GB VRAM GPU",
                "# Download Wan 2.2 14B FP8 weights from Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
            ],
            tags=["Apache-2.0", "14B MoE", "High VRAM"],
            diffusers_compatible=True,
        )
    )

    register_model(
        ModelDefinition(
            id="wan2.2-i2v-a14b",
            name="Wan 2.2 I2V A14B (MoE Image-to-Video)",
            family="Wan 2.2",
            version="2.2-I2V-A14B",
            modes=["image-to-video"],
            description=(
                "High-fidelity Image-to-Video 14B MoE model preserving reference image identity and camera dynamics. "
                "Requires >=12GB VRAM (quantized) or 24GB VRAM."
            ),
            min_vram_gb=12.0,
            recommended_vram_gb=24.0,
            disk_size_gb=28.0,
            default_fps=16,
            supported_durations=[3.0, 5.0],
            resolutions_by_aspect={
                "16:9": ["832x480", "1280x720"],
                "9:16": ["480x832", "720x1280"],
                "1:1": ["640x640", "720x720"],
            },
            default_steps=25,
            default_cfg=4.0,
            workflows={"image-to-video": "wan22_i2v.json"},
            required_checkpoints=[
                {
                    "type": "diffusion_model",
                    "filename": "wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors",
                    "folder": "models/diffusion_models",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "clip",
                    "filename": "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
                    "folder": "models/text_encoders",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
                {
                    "type": "vae",
                    "filename": "wan_2.1_vae.safetensors",
                    "folder": "models/vae",
                    "url": "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
                },
            ],
            required_comfy_nodes=["UNETLoader", "CLIPLoader", "VAELoader", "LoadImage", "WanImageToVideo", "KSampler", "VAEDecode"],
            license="Apache 2.0",
            huggingface_url="https://huggingface.co/Wan-AI/Wan2.2-I2V-A14B",
            install_commands=[
                "# Requires 12GB-24GB VRAM GPU",
                "# Download Wan 2.2 I2V 14B FP8 weights from Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
            ],
            tags=["Apache-2.0", "14B MoE", "I2V Only", "High VRAM"],
            diffusers_compatible=True,
        )
    )

    register_model(
        ModelDefinition(
            id="ltx-video-13b",
            name="LTX-Video 13B (0.9.7 Dev)",
            family="LTX-Video",
            version="0.9.7-13B",
            modes=["text-to-video", "image-to-video"],
            description=(
                "High-detail 13B Lightricks video diffusion model with superior texture fidelity. "
                "Requires >=12GB VRAM (FP8) or 16GB+ VRAM."
            ),
            min_vram_gb=12.0,
            recommended_vram_gb=16.0,
            disk_size_gb=18.5,
            default_fps=24,
            supported_durations=[2.0, 3.0, 4.0, 5.0],
            resolutions_by_aspect={
                "16:9": ["768x448", "1024x576"],
                "9:16": ["448x768", "576x1024"],
                "1:1": ["512x512", "768x768"],
            },
            default_steps=25,
            default_cfg=3.5,
            workflows={
                "text-to-video": "ltx_video_t2v.json",
                "image-to-video": "ltx_video_i2v.json",
            },
            required_checkpoints=[
                {
                    "type": "checkpoint",
                    "filename": "ltxv-13b-0.9.7-dev-fp8.safetensors",
                    "folder": "models/checkpoints",
                    "url": "https://huggingface.co/Lightricks/LTX-Video/resolve/main/ltxv-13b-0.9.7-dev-fp8.safetensors",
                },
                {
                    "type": "clip",
                    "filename": "t5xxl_fp8_e4m3fn.safetensors",
                    "folder": "models/text_encoders",
                    "url": "https://huggingface.co/comfyanonymous/flux_text_encoders/resolve/main/t5xxl_fp8_e4m3fn.safetensors",
                },
            ],
            required_comfy_nodes=["CheckpointLoaderSimple", "CLIPLoader", "LTXVConditioning", "EmptyLTXVLatentVideo", "SamplerCustom", "VAEDecode"],
            license="Open Weights (LTX-Video License)",
            huggingface_url="https://huggingface.co/Lightricks/LTX-Video",
            install_commands=[
                "# Requires 12GB-16GB+ VRAM GPU",
                "# Place ltxv-13b-0.9.7-dev-fp8.safetensors in ComfyUI/models/checkpoints/",
            ],
            tags=["13B", "High Detail", "High VRAM"],
            diffusers_compatible=True,
        )
    )


_init_builtin_models()


def get_model(model_id: str) -> ModelDefinition | None:
    return MODEL_REGISTRY.get(model_id)


def list_models() -> list[ModelDefinition]:
    return list(MODEL_REGISTRY.values())
