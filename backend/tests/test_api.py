import io
import subprocess
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.config import settings
from app.main import app
from app.services.ffmpeg_service import get_ffmpeg_exe


def _create_sample_mp4(path: Path, duration: float = 2.0) -> None:
    exe = get_ffmpeg_exe()
    proc = subprocess.run(
        [
            exe,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"testsrc=duration={duration}:size=320x180:rate=24",
            "-f",
            "lavfi",
            "-i",
            f"sine=frequency=440:duration={duration}",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            str(path),
        ],
        capture_output=True,
        text=True,
        timeout=30,
        check=True,
    )
    assert proc.returncode == 0


def test_health_and_models():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        data = r.json()
        assert data["service"] == "AI Video Generator"
        assert data["database"]["ok"] is True
        assert data["ffmpeg"]["available"] is True

        m = client.get("/api/models")
        assert m.status_code == 200
        models = m.json()["models"]
        ids = {x["id"] for x in models}
        assert "ltx-video-2b" in ids
        assert "wan2.2-ti2v-5b" in ids


def test_prompt_enhancement():
    with TestClient(app) as client:
        r = client.post(
            "/api/prompts/enhance",
            json={"prompt": "a drone flying over misty mountains", "mode": "text-to-video", "style": "nature"},
        )
        assert r.status_code == 200
        data = r.json()
        assert "misty mountains" in data["enhanced_prompt"]
        assert len(data["enhanced_prompt"]) > len("a drone flying over misty mountains")


def test_projects_crud():
    with TestClient(app) as client:
        create_r = client.post(
            "/api/projects",
            json={
                "name": "Pytest Sci-Fi Reel",
                "description": "Integration test project",
                "prompt": "Neon astronaut on Mars",
                "generation_mode": "text-to-video",
                "model": "ltx-video-2b",
            },
        )
        assert create_r.status_code == 200
        proj = create_r.json()
        pid = proj["id"]

        list_r = client.get("/api/projects")
        assert list_r.status_code == 200
        assert any(p["id"] == pid for p in list_r.json()["projects"])

        del_r = client.delete(f"/api/projects/{pid}")
        assert del_r.status_code == 200


def test_generate_reports_real_comfyui_offline_error():
    with TestClient(app) as client:
        r = client.post(
            "/api/generate",
            json={
                "prompt": "A golden retriever running on a sunny beach",
                "model": "ltx-video-2b",
                "aspect_ratio": "16:9",
                "duration": 3.0,
            },
        )
        # Since ComfyUI is not running in test env, backend MUST return real 503 error (never fake success)
        assert r.status_code == 503
        assert "ComfyUI engine is offline" in r.json()["detail"]


def test_image_upload_validation_and_comfy_check():
    with TestClient(app) as client:
        # Invalid extension rejected
        bad = client.post(
            "/api/generate-image",
            files={"image": ("test.txt", b"not-an-image", "text/plain")},
            data={"prompt": "animate this"},
        )
        assert bad.status_code == 400

        # Valid PNG passes image validation and reaches real ComfyUI offline check
        buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(120, 40, 220)).save(buf, format="PNG")
        buf.seek(0)
        valid_img = client.post(
            "/api/generate-image",
            files={"image": ("frame.png", buf.read(), "image/png")},
            data={"prompt": "slow camera push in", "model_id": "ltx-video-2b"},
        )
        assert valid_img.status_code == 503
        assert "ComfyUI engine is offline" in valid_img.json()["detail"]


def test_ffmpeg_upload_trim_process_and_download():
    sample_in = Path(settings.upload_dir) / "_pytest_sample.mp4"
    _create_sample_mp4(sample_in, duration=2.5)
    try:
        with TestClient(app) as client:
            with open(sample_in, "rb") as f:
                up = client.post("/api/edit/upload", files={"file": ("sample.mp4", f, "video/mp4")})
            assert up.status_code == 200
            uploaded_name = up.json()["filename"]
            assert up.json()["meta"]["duration"] >= 2.0

            # Trim test
            tr = client.post(
                "/api/edit/trim",
                json={"filename": uploaded_name, "start_time": 0.2, "end_time": 1.4},
            )
            assert tr.status_code == 200
            trimmed_name = tr.json()["filename"]
            assert 0.9 <= tr.json()["meta"]["duration"] <= 1.5

            # Process with overlay + fade
            pr = client.post(
                "/api/edit/process",
                json={
                    "filename": uploaded_name,
                    "start_time": 0.0,
                    "end_time": 2.0,
                    "overlay_text": "OM STUDIO",
                    "fade_in": 0.3,
                    "fade_out": 0.3,
                },
            )
            assert pr.status_code == 200
            edited_name = pr.json()["filename"]

            # Download test
            dl = client.get(f"/api/download/{edited_name}")
            assert dl.status_code == 200
            assert len(dl.content) > 1000

            # Clean up generated test files
            for fn in (uploaded_name, trimmed_name, edited_name):
                for d in (settings.upload_dir, settings.generated_dir):
                    p = Path(d) / fn
                    if p.exists():
                        p.unlink()
    finally:
        if sample_in.exists():
            sample_in.unlink()
