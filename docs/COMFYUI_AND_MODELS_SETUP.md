# ComfyUI & Open-Weight AI Model Setup Guide (Windows / 6GB VRAM Friendly)

AI Video Generator connects to your local **ComfyUI** server (`http://127.0.0.1:8188`) to run open-source video diffusion models at **₹0 cost**.

---

## 1. Install ComfyUI on Windows

```powershell
cd C:\
git clone https://github.com/comfyanonymous/ComfyUI.git
cd ComfyUI
python -m venv venv
.\venv\Scripts\python.exe -m pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

### Launch ComfyUI for 6GB VRAM GPUs (e.g. RTX 3050 6GB Laptop)
```powershell
cd C:\ComfyUI
.\venv\Scripts\python.exe main.py --lowvram --preview-method auto
```

Verify ComfyUI is reachable:
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8188/system_stats"
```

---

## 2. Recommended Models for Your GPU

### Option A: LTX-Video 2B v0.9.5 (Best for 6GB VRAM)
- **Capabilities**: Text-to-Video & Image-to-Video
- **Recommended Resolution (6GB VRAM)**: `512x288` or `704x400` at 2s–3s
- **Downloads (manual, open weights)**:
  1. `ltx-video-2b-v0.9.5.safetensors` → `C:\ComfyUI\models\checkpoints\`
     - https://huggingface.co/Lightricks/LTX-Video
  2. `t5xxl_fp8_e4m3fn.safetensors` → `C:\ComfyUI\models\text_encoders\`
     - https://huggingface.co/comfyanonymous/flux_text_encoders

### Option B: Wan 2.2 TI2V 5B (High Motion Coherence)
- **Capabilities**: Text-to-Video & Image-to-Video
- **Recommended Hardware**: 8GB+ VRAM (runs on 6GB with `--lowvram` + FP8/GGUF Q4 offload)
- **Downloads**:
  - https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged
  - Diffusion model → `C:\ComfyUI\models\diffusion_models\`
  - `umt5_xxl_fp8_e4m3fn_scaled.safetensors` → `C:\ComfyUI\models\text_encoders\`
  - `wan2.2_vae.safetensors` → `C:\ComfyUI\models\vae\`

### Option C: Wan 2.2 14B MoE & LTX-Video 13B (12GB–24GB VRAM)
- Included in `backend/app/models/registry.py` and visible in **Model Library**.
- On 6GB VRAM GPUs, the studio explicitly warns about CUDA Out-of-Memory risk and recommends **LTX-Video 2B** instead.
