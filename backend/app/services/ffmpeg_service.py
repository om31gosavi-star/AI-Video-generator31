import os
import re
import subprocess
from pathlib import Path
from typing import Any

from app.services.hardware_service import resolve_ffmpeg_executable


def get_ffmpeg_exe() -> str:
    exe, _ = resolve_ffmpeg_executable()
    if not exe:
        raise RuntimeError(
            "FFmpeg executable not found. Install FFmpeg or imageio-ffmpeg in the backend environment."
        )
    return exe


def probe_video_info(video_path: str) -> dict[str, Any]:
    """Extract duration, resolution, fps, and audio presence using `ffmpeg -i`."""
    exe = get_ffmpeg_exe()
    proc = subprocess.run(
        [exe, "-i", video_path],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=15,
        check=False,
    )
    stderr = proc.stderr or ""
    duration = 0.0
    dur_match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", stderr)
    if dur_match:
        h, m, s = int(dur_match.group(1)), int(dur_match.group(2)), float(dur_match.group(3))
        duration = round(h * 3600 + m * 60 + s, 3)

    width, height = 0, 0
    res_match = re.search(r"Stream.*Video:.*?,\s*(\d{2,5})x(\d{2,5})", stderr)
    if res_match:
        width, height = int(res_match.group(1)), int(res_match.group(2))

    fps = 24.0
    fps_match = re.search(r"(\d+(?:\.\d+)?)\s*fps", stderr)
    if fps_match:
        fps = float(fps_match.group(1))

    has_audio = "Audio:" in stderr
    size_bytes = os.path.getsize(video_path) if os.path.exists(video_path) else 0

    return {
        "duration": duration,
        "width": width,
        "height": height,
        "fps": fps,
        "has_audio": has_audio,
        "size_bytes": size_bytes,
    }


def _find_font_file() -> str | None:
    candidates = [
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/calibri.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.isfile(path):
            return path
    return None


def _escape_drawtext_text(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
    )


def _escape_drawtext_path(path: str) -> str:
    # FFmpeg filtergraph requires forward slashes and escaped colon on Windows (e.g. C\:/Windows/...)
    norm = path.replace("\\", "/")
    return norm.replace(":", "\\:")


def trim_video(input_path: str, output_path: str, start_time: float, end_time: float) -> dict[str, Any]:
    exe = get_ffmpeg_exe()
    info = probe_video_info(input_path)
    duration = info["duration"] or end_time
    if start_time < 0:
        start_time = 0.0
    if end_time <= start_time:
        raise ValueError("end_time must be greater than start_time")
    if duration > 0 and start_time >= duration:
        raise ValueError(f"start_time ({start_time}s) exceeds video duration ({duration}s)")

    clip_duration = end_time - start_time
    cmd = [
        exe,
        "-y",
        "-ss",
        f"{start_time:.3f}",
        "-i",
        input_path,
        "-t",
        f"{clip_duration:.3f}",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
    ]
    if info["has_audio"]:
        cmd.extend(["-c:a", "aac", "-b:a", "192k"])
    else:
        cmd.append("-an")
    cmd.extend(["-movflags", "+faststart", output_path])

    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg trim failed: {proc.stderr[-800:]}")

    return probe_video_info(output_path)


def process_video_edit(
    input_path: str,
    output_path: str,
    start_time: float | None = None,
    end_time: float | None = None,
    cut_start: float | None = None,
    cut_end: float | None = None,
    overlay_text: str | None = None,
    overlay_position: str = "bottom",
    overlay_color: str = "white",
    overlay_font_size: int = 36,
    overlay_start: float | None = None,
    overlay_end: float | None = None,
    fade_in: float = 0.0,
    fade_out: float = 0.0,
    audio_path: str | None = None,
    audio_mode: str = "replace",
    audio_volume: float = 1.0,
) -> dict[str, Any]:
    """Execute full server-side FFmpeg edit pipeline."""
    exe = get_ffmpeg_exe()
    info = probe_video_info(input_path)
    orig_dur = info["duration"]
    if orig_dur <= 0:
        raise ValueError("Could not determine video duration from uploaded/source video.")

    work_dir = Path(output_path).parent
    temp_files: list[Path] = []
    current_input = input_path

    try:
        # Step 1: Optional cut unwanted middle section
        if cut_start is not None and cut_end is not None and cut_end > cut_start:
            if cut_start <= 0.05 and cut_end < orig_dur:
                # Cutting from beginning = trim [cut_end, orig_dur]
                trimmed_tmp = work_dir / f"_tmp_cut_{Path(output_path).stem}.mp4"
                temp_files.append(trimmed_tmp)
                trim_video(current_input, str(trimmed_tmp), cut_end, orig_dur)
                current_input = str(trimmed_tmp)
            elif cut_end >= orig_dur - 0.05 and cut_start > 0:
                # Cutting to end = trim [0, cut_start]
                trimmed_tmp = work_dir / f"_tmp_cut_{Path(output_path).stem}.mp4"
                temp_files.append(trimmed_tmp)
                trim_video(current_input, str(trimmed_tmp), 0.0, cut_start)
                current_input = str(trimmed_tmp)
            elif cut_start > 0 and cut_end < orig_dur:
                part1 = work_dir / f"_tmp_p1_{Path(output_path).stem}.mp4"
                part2 = work_dir / f"_tmp_p2_{Path(output_path).stem}.mp4"
                merged = work_dir / f"_tmp_merged_{Path(output_path).stem}.mp4"
                temp_files.extend([part1, part2, merged])
                trim_video(current_input, str(part1), 0.0, cut_start)
                trim_video(current_input, str(part2), cut_end, orig_dur)

                if info["has_audio"]:
                    fc = "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]"
                    maps = ["-map", "[v]", "-map", "[a]", "-c:a", "aac"]
                else:
                    fc = "[0:v][1:v]concat=n=2:v=1:a=0[v]"
                    maps = ["-map", "[v]", "-an"]
                cmd_concat = [
                    exe, "-y", "-i", str(part1), "-i", str(part2),
                    "-filter_complex", fc, *maps,
                    "-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p",
                    str(merged),
                ]
                proc = subprocess.run(cmd_concat, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180, check=False)
                if proc.returncode != 0:
                    raise RuntimeError(f"FFmpeg cut/concat failed: {proc.stderr[-800:]}")
                current_input = str(merged)

        # Re-probe intermediate duration
        cur_info = probe_video_info(current_input)
        cur_dur = cur_info["duration"] or orig_dur

        # Step 2: Compute trim window on current_input
        t_start = start_time if start_time is not None else 0.0
        t_end = min(end_time, cur_dur) if end_time is not None else cur_dur
        if t_end <= t_start:
            raise ValueError("Effective end_time must be greater than start_time.")
        out_dur = max(0.1, t_end - t_start)

        # Build video filters
        v_filters: list[str] = []
        if overlay_text and overlay_text.strip():
            font_path = _find_font_file()
            escaped_txt = _escape_drawtext_text(overlay_text.strip())
            pos_expr = {
                "top": "x=(w-text_w)/2:y=36",
                "center": "x=(w-text_w)/2:y=(h-text_h)/2",
                "bottom": "x=(w-text_w)/2:y=h-text_h-42",
            }.get(overlay_position, "x=(w-text_w)/2:y=h-text_h-42")
            safe_color = re.sub(r"[^a-zA-Z0-9#]", "", overlay_color) or "white"
            draw_parts = [
                f"text='{escaped_txt}'",
                f"fontcolor={safe_color}",
                f"fontsize={overlay_font_size}",
                "box=1",
                "boxcolor=black@0.45",
                "boxborderw=10",
                pos_expr,
            ]
            if font_path:
                draw_parts.append(f"fontfile='{_escape_drawtext_path(font_path)}'")
            if overlay_start is not None or overlay_end is not None:
                os_t = overlay_start if overlay_start is not None else 0.0
                oe_t = overlay_end if overlay_end is not None else out_dur
                draw_parts.append(f"enable='between(t,{os_t:.2f},{oe_t:.2f})'")
            v_filters.append("drawtext=" + ":".join(draw_parts))

        if fade_in > 0:
            v_filters.append(f"fade=t=in:st=0:d={fade_in:.2f}")
        if fade_out > 0 and out_dur > fade_out:
            st_out = max(0.0, out_dur - fade_out)
            v_filters.append(f"fade=t=out:st={st_out:.2f}:d={fade_out:.2f}")

        cmd = [exe, "-y", "-ss", f"{t_start:.3f}", "-i", current_input, "-t", f"{out_dur:.3f}"]

        has_ext_audio = audio_path is not None and os.path.isfile(audio_path)
        if has_ext_audio:
            cmd.extend(["-i", audio_path])

        filter_complex_parts: list[str] = []
        v_map = "0:v"
        if v_filters:
            filter_complex_parts.append(f"[0:v]{','.join(v_filters)}[vout]")
            v_map = "[vout]"

        a_map: str | None = None
        if has_ext_audio:
            ext_a = f"[1:a]volume={audio_volume:.2f}"
            if fade_out > 0 and out_dur > fade_out:
                ext_a += f",afade=t=out:st={max(0.0, out_dur - fade_out):.2f}:d={fade_out:.2f}"
            if audio_mode == "mix" and cur_info["has_audio"]:
                filter_complex_parts.append(f"{ext_a}[aext]")
                filter_complex_parts.append("[0:a][aext]amix=inputs=2:duration=first:dropout_transition=2[aout]")
                a_map = "[aout]"
            else:
                filter_complex_parts.append(f"{ext_a}[aout]")
                a_map = "[aout]"
        elif cur_info["has_audio"]:
            a_filters: list[str] = []
            if fade_in > 0:
                a_filters.append(f"afade=t=in:st=0:d={fade_in:.2f}")
            if fade_out > 0 and out_dur > fade_out:
                a_filters.append(f"afade=t=out:st={max(0.0, out_dur - fade_out):.2f}:d={fade_out:.2f}")
            if a_filters:
                filter_complex_parts.append(f"[0:a]{','.join(a_filters)}[aout]")
                a_map = "[aout]"
            else:
                a_map = "0:a"

        if filter_complex_parts:
            cmd.extend(["-filter_complex", ";".join(filter_complex_parts)])

        cmd.extend(["-map", v_map])
        if a_map:
            cmd.extend(["-map", a_map, "-c:a", "aac", "-b:a", "192k", "-shortest"])
        else:
            cmd.append("-an")

        cmd.extend([
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "20",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            output_path,
        ])

        proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=240, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg export failed: {proc.stderr[-900:]}")

        return probe_video_info(output_path)
    finally:
        for tf in temp_files:
            try:
                if tf.exists():
                    tf.unlink()
            except OSError:
                pass
