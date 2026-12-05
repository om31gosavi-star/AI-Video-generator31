# AI Video Generator

An open-source, zero-budget (₹0) AI video generation and editing studio running locally on Windows with an NVIDIA GPU, built with **React + Vite + Tailwind CSS**, **FastAPI + SQLite**, **ComfyUI** (**Wan 2.2** & **LTX-Video**), and **FFmpeg**.

---

## Features Implemented

1. **9-Page Dark Futuristic Dashboard**
   - **Home Dashboard**: System & GPU VRAM telemetry, ComfyUI/FFmpeg status, quick launch cards, and recent generations.
   - **Text-to-Video**: Prompt & negative prompt inputs, local AI prompt enhancer, model selection with live VRAM compatibility checks, aspect ratio (`16:9`, `9:16`, `1:1`), duration, resolution, seed, real ComfyUI WebSocket progress, video preview, and MP4 export.
   - **Image-to-Video**: JPG/PNG/WEBP upload with validation & preview, animation prompt, camera movement presets, motion strength slider, and ComfyUI I2V workflow integration.
   - **AI Video Editor**: Server-side FFmpeg pipeline supporting video upload (or loading generated videos), trim range, cut unwanted middle section, text overlay, fade in/out transitions, audio upload/replace/mix, and MP4 export. Clearly separates implemented editing tools from future AI roadmap features.
   - **My Projects**: SQLite-backed project organization with direct launch into Text-to-Video / Image-to-Video.
   - **Generation History**: Filterable archive of real ComfyUI jobs, status, errors, preview, download, and delete.
   - **Model Library**: Wan 2.2 & LTX-Video registry with live GPU VRAM compatibility verdicts, ComfyUI checkpoint checks, Hugging Face links, and manual setup instructions (no silent multi-GB downloads).
   - **Settings**: ComfyUI URL, local models directory, default model, aspect ratio, and local prompt enhancer settings (Local Cinematic Rules or optional local Ollama).
   - **User Profile**: Profile customization, workspace stats, and optional local SQLite account register/login (PBKDF2-SHA256 + HMAC tokens).

---

## Folder Structure

```text
om-ai-video-studio/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── database/
│   │   ├── schemas/
│   │   └── main.py
│   ├── workflows/
│   ├── generated_videos/
│   ├── uploads/
│   └── requirements.txt
├── docs/
│   ├── ARCHITECTURE.md
│   ├── COMFYUI_AND_MODELS_SETUP.md
│   └── TROUBLESHOOTING.md
├── .env.example
└── README.md
```

---

## Windows Installation & Startup (PowerShell)

### 1. Prerequisites
- **Python 3.10+** (verified on Python 3.14.7)
- **Node.js 18+** (verified on Node v24.21.0)
- **NVIDIA GPU + Drivers** (`nvidia-smi` working; verified on RTX 3050 6GB Laptop GPU)
- **FFmpeg**: Bundled automatically inside the backend `.venv` via `imageio-ffmpeg` (system `ffmpeg` also supported).
- **ComfyUI**: Required for actual AI video diffusion generation (`http://127.0.0.1:8188`). See [docs/COMFYUI_AND_MODELS_SETUP.md](docs/COMFYUI_AND_MODELS_SETUP.md).

### 2. Backend Setup
```powershell
cd "c:\Ai Video maker\om-ai-video-studio"
Copy-Item .env.example backend\.env -Force

cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```
> **Windows App Control note**: Always invoke `.\.venv\Scripts\python.exe -m pip ...` and `.\.venv\Scripts\python.exe -m uvicorn ...` rather than `pip.exe` / `uvicorn.exe` if Windows Smart App Control blocks unsigned venv launcher executables.

### 3. Frontend Setup
```powershell
cd "c:\Ai Video maker\om-ai-video-studio\frontend"
npm install
```

### 4. Start the Application (Two PowerShell Terminals)

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`):**
```powershell
cd "c:\Ai Video maker\om-ai-video-studio\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — React + Vite Frontend (`http://127.0.0.1:5173`):**
```powershell
cd "c:\Ai Video maker\om-ai-video-studio\frontend"
npm run dev
```

Open **http://127.0.0.1:5173** in your browser.

---

## Running Backend Tests

```powershell
cd "c:\Ai Video maker\om-ai-video-studio\backend"
.\.venv\Scripts\python.exe -m pytest -v
```
