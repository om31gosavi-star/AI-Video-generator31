# Troubleshooting Guide (Windows)

## 1. `pip.exe` or `rollup.win32-x64-msvc.node` Blocked by Application Control Policy
- **Backend**: Always run Python modules via the signed python executable:
  ```powershell
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```
- **Frontend**: `frontend/package.json` includes `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.30.0" }` so Vite runs pure WebAssembly Rollup without native `.node` binaries.

## 2. "ComfyUI engine is offline" (HTTP 503)
- AI Video Generator never fakes video generation.
- Make sure ComfyUI is running on `http://127.0.0.1:8188` (or update the URL in **Settings**).

## 3. "Required model weights are not installed" (HTTP 422)
- Open **Model Library** to see the exact missing `.safetensors` filename and destination folder (`ComfyUI/models/...`).
- Restart ComfyUI after placing new checkpoints so `/object_info` refreshes.

## 4. CUDA Out of Memory on 6GB GPU (RTX 3050 Laptop)
- Start ComfyUI with `--lowvram`.
- Select **LTX-Video 2B** at `512x288` or `704x400` and `2s`–`3s` duration.
- Close heavy browser tabs or games using GPU VRAM before generating.

## 5. FFmpeg Not Found
- The backend automatically uses `imageio-ffmpeg` installed in `.venv`. If needed, you can also set `FFMPEG_PATH` in `backend/.env`.
