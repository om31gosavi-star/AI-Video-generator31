# Architecture & Future Startup Readiness

## System Overview

```text
React + Vite + Tailwind (Port 5173)
        │  (/api proxy)
        ▼
FastAPI REST Backend (Port 8000)
 ├── SQLite (users, projects, generations, app_settings, api_keys)
 ├── Hardware Advisor (nvidia-smi + RAM + FFmpeg probe)
 ├── Prompt Enhancer (Local Cinematic Engine / Optional Local Ollama)
 ├── FFmpeg Video Editor (trim, cut, drawtext overlay, fades, audio mux)
 └── ComfyUI Orchestrator (REST /prompt, /upload/image, /history + WebSocket /ws)
        │
        ▼
Local ComfyUI Engine (Port 8188) ──▶ Wan 2.2 / LTX-Video Workflows
```

## Modular Model Integration

Models are registered in `backend/app/models/registry.py` via `ModelDefinition` and `register_model(...)`.
Adding a new open-weight model (e.g. CogVideoX, HunyuanVideo, Mochi, Diffusers pipeline) requires:
1. Adding its workflow JSON in `backend/workflows/`.
2. Calling `register_model(...)` with its VRAM specs, supported resolutions, and checkpoint filenames.

## Future Startup Architecture Scaffolding

Already built into the schema and config (disabled in ₹0 local mode):
- `users.credits_balance` & `users.subscription_tier`
- `generations.credits_used`
- `projects.workspace_id` (team workspaces)
- `api_keys` table (public API access)
- `ENABLE_CREDITS` and `ENABLE_CLOUD_QUEUE` environment flags
