from typing import Any, Optional
from pydantic import BaseModel, Field


class TextToVideoRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=4000)
    negative_prompt: str = Field(
        default="blurry, low quality, distorted anatomy, flickering, watermark, text artifacts, overexposed, static frame",
        max_length=2000,
    )
    model: str = Field(default="ltx-video-2b")
    aspect_ratio: str = Field(default="16:9", pattern="^(16:9|9:16|1:1)$")
    duration: float = Field(default=3.0, ge=1.0, le=10.0)
    resolution: Optional[str] = None
    seed: int = Field(default=-1)
    steps: Optional[int] = Field(default=None, ge=4, le=60)
    cfg: Optional[float] = Field(default=None, ge=1.0, le=15.0)
    project_id: Optional[str] = None
    workflow_name: Optional[str] = None


class PromptEnhanceRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=2000)
    mode: str = Field(default="text-to-video")
    style: str = Field(default="cinematic")
    camera_movement: Optional[str] = None
    motion_description: Optional[str] = None
    enhancer_engine: Optional[str] = None  # local_cinematic | ollama


class PromptEnhanceResponse(BaseModel):
    original_prompt: str
    enhanced_prompt: str
    suggested_negative_prompt: str
    engine_used: str
    notes: str


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    prompt: str = Field(default="", max_length=4000)
    generation_mode: str = Field(default="text-to-video")
    model: str = Field(default="ltx-video-2b")


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    prompt: Optional[str] = Field(default=None, max_length=4000)
    generation_mode: Optional[str] = None
    model: Optional[str] = None


class TrimVideoRequest(BaseModel):
    filename: str = Field(..., min_length=1)
    start_time: float = Field(default=0.0, ge=0.0)
    end_time: float = Field(..., gt=0.0)
    output_name: Optional[str] = None


class VideoEditProcessRequest(BaseModel):
    filename: str = Field(..., min_length=1)
    start_time: Optional[float] = Field(default=None, ge=0.0)
    end_time: Optional[float] = Field(default=None, gt=0.0)
    cut_start: Optional[float] = Field(default=None, ge=0.0)
    cut_end: Optional[float] = Field(default=None, gt=0.0)
    overlay_text: Optional[str] = Field(default=None, max_length=200)
    overlay_position: str = Field(default="bottom")  # top | center | bottom
    overlay_color: str = Field(default="white")
    overlay_font_size: int = Field(default=36, ge=12, le=120)
    overlay_start: Optional[float] = Field(default=None, ge=0.0)
    overlay_end: Optional[float] = Field(default=None, ge=0.0)
    fade_in: float = Field(default=0.0, ge=0.0, le=5.0)
    fade_out: float = Field(default=0.0, ge=0.0, le=5.0)
    audio_filename: Optional[str] = None
    audio_mode: str = Field(default="replace")  # replace | mix
    audio_volume: float = Field(default=1.0, ge=0.0, le=3.0)
    output_name: Optional[str] = None


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    avatar_color: Optional[str] = None


class SettingsUpdateRequest(BaseModel):
    comfyui_url: Optional[str] = None
    comfyui_models_dir: Optional[str] = None
    default_model: Optional[str] = None
    prompt_enhancer_mode: Optional[str] = None
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    default_aspect_ratio: Optional[str] = None


class JobResponse(BaseModel):
    id: str
    project_id: Optional[str] = None
    user_id: str
    prompt: str
    negative_prompt: str = ""
    enhanced_prompt: str = ""
    mode: str
    status: str
    progress: int = 0
    status_message: str = ""
    error_message: str = ""
    output_file: str = ""
    output_url: str = ""
    download_url: str = ""
    input_image: str = ""
    model: str
    workflow_name: str = ""
    aspect_ratio: str
    resolution: str
    duration: float
    seed: int
    comfyui_prompt_id: str = ""
    created_at: str
    completed_at: str = ""
    meta: Optional[dict[str, Any]] = None
