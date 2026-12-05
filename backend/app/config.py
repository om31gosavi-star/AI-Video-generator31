from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = "AI Video Generator"
    app_env: str = "development"
    backend_host: str = "127.0.0.1"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_path: str = str(BACKEND_DIR / "om_studio.db")
    secret_key: str = "om-ai-video-studio-local-dev-secret-key"
    access_token_expire_minutes: int = 10080

    comfyui_url: str = "http://127.0.0.1:8188"
    comfyui_models_dir: str = ""
    comfyui_timeout_seconds: int = 900

    ffmpeg_path: str = ""

    ollama_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "llama3.2"

    upload_dir: str = str(BACKEND_DIR / "uploads")
    generated_dir: str = str(BACKEND_DIR / "generated_videos")
    workflows_dir: str = str(BACKEND_DIR / "workflows")
    max_upload_mb: int = 200

    enable_credits: bool = False
    enable_cloud_queue: bool = False

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()

Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
Path(settings.generated_dir).mkdir(parents=True, exist_ok=True)
Path(settings.workflows_dir).mkdir(parents=True, exist_ok=True)
