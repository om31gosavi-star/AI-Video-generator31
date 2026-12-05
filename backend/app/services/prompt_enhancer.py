import httpx
from app.config import settings


STYLE_PROFILES = {
    "cinematic": {
        "lighting": "dramatic volumetric rim lighting, soft atmospheric haze, golden-hour contrast",
        "camera": "smooth slow dolly-in shot, shallow depth of field, 35mm anamorphic lens",
        "quality": "photorealistic, ultra-detailed textures, natural physics, 24fps film grain, sharp focus",
    },
    "anime": {
        "lighting": "vibrant cel-shaded rim glow, luminous bloom, expressive sky gradients",
        "camera": "dynamic tracking camera, sweeping parallax motion, crisp linework",
        "quality": "Makoto Shinkai inspired anime film quality, fluid frame motion, rich color palette",
    },
    "sci-fi": {
        "lighting": "neon cyan and violet reflections, moody cyberpunk chiaroscuro, volumetric fog",
        "camera": "steady gimbal tracking shot, wide-angle cinematic perspective",
        "quality": "hyper-detailed futuristic architecture, ray-traced reflections, smooth temporal coherence",
    },
    "nature": {
        "lighting": "natural sunlight filtering through mist, soft ambient bounce light",
        "camera": "gentle aerial drone glide, smooth horizon pan",
        "quality": "National Geographic documentary realism, crisp organic detail, fluid motion",
    },
    "commercial": {
        "lighting": "clean studio softbox key light, crisp specular highlights, sleek dark backdrop",
        "camera": "macro orbital camera sweep, silky slow motion",
        "quality": "high-end product commercial cinematography, sharp micro-details, balanced exposure",
    },
}


def enhance_prompt_local(
    prompt: str,
    mode: str = "text-to-video",
    style: str = "cinematic",
    camera_movement: str | None = None,
    motion_description: str | None = None,
) -> tuple[str, str]:
    """Deterministic zero-cost local prompt enhancer tailored for Wan 2.2 & LTX-Video."""
    clean = prompt.strip().rstrip(".")
    profile = STYLE_PROFILES.get(style.lower(), STYLE_PROFILES["cinematic"])

    parts = [clean]

    if mode == "image-to-video":
        parts.append("preserving exact subject appearance and composition from the source image")
        if motion_description:
            parts.append(f"motion: {motion_description.strip()}")
        else:
            parts.append("subtle lifelike subject motion, natural fabric and hair movement, gentle environmental physics")
        if camera_movement:
            parts.append(f"camera: {camera_movement.strip()}")
        else:
            parts.append("camera: slow cinematic push-in with smooth parallax")
    else:
        if camera_movement:
            parts.append(camera_movement.strip())
        else:
            parts.append(profile["camera"])
        if motion_description:
            parts.append(motion_description.strip())
        else:
            parts.append("fluid continuous subject and environment motion")

    parts.append(profile["lighting"])
    parts.append(profile["quality"])

    enhanced = ", ".join(p for p in parts if p)
    negative = (
        "blurry, low resolution, morphing limbs, distorted face, temporal flickering, "
        "static frozen frame, watermark, text overlay, jpeg artifacts, overexposed highlights"
    )
    return enhanced, negative


async def enhance_prompt_ollama(
    prompt: str,
    mode: str = "text-to-video",
    style: str = "cinematic",
    camera_movement: str | None = None,
    motion_description: str | None = None,
    ollama_url: str | None = None,
    ollama_model: str | None = None,
) -> tuple[str, str, str]:
    """Optional free local LLM enhancement via Ollama if running locally."""
    url = (ollama_url or settings.ollama_url).rstrip("/")
    model = ollama_model or settings.ollama_model
    if not url:
        enhanced, neg = enhance_prompt_local(prompt, mode, style, camera_movement, motion_description)
        return enhanced, neg, "local_cinematic (Ollama URL not configured)"

    system_msg = (
        "You are an AI video prompt director for Wan 2.2 and LTX-Video. "
        "Expand the user's prompt into ONE concise, vivid single-paragraph video prompt (under 90 words) "
        "with concrete visual details, camera movement, lighting, environment, motion dynamics, and cinematic quality. "
        "Output ONLY the enhanced prompt text with no quotes or preamble."
    )
    user_msg = (
        f"Mode: {mode}\nStyle: {style}\n"
        f"Camera hint: {camera_movement or 'cinematic'}\n"
        f"Motion hint: {motion_description or 'natural continuous motion'}\n"
        f"Prompt: {prompt}"
    )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{url}/api/chat",
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": user_msg},
                    ],
                    "stream": False,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            content = data.get("message", {}).get("content", "").strip()
            if content:
                _, neg = enhance_prompt_local(prompt, mode, style, camera_movement, motion_description)
                return content, neg, f"ollama ({model})"
    except Exception:
        pass

    enhanced, neg = enhance_prompt_local(prompt, mode, style, camera_movement, motion_description)
    return enhanced, neg, "local_cinematic (Ollama offline fallback)"
