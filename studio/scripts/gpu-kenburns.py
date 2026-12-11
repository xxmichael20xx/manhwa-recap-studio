#!/usr/bin/env python3
"""
GPU-Accelerated 16:9 Ken Burns Renderer (`studio/scripts/gpu-kenburns.py`)

Uses headless OpenGL 3.3 (`moderngl`) + Pillow + FFmpeg pipe to replicate all
landscape presets from `MotionEngine.renderSceneClip()` on GPU with optional
single-pass watermark and subtitle compositing.

Dependencies (optional — MotionEngine falls back cleanly to Skia if absent):
    pip install moderngl pillow numpy
"""

import json
import math
import os
import subprocess
import sys
import threading

WIDTH = 1920
HEIGHT = 1080


def check_environment() -> int:
    try:
        import moderngl  # noqa: F401
        import numpy  # noqa: F401
        from PIL import Image, ImageDraw, ImageFont  # noqa: F401

        ctx = moderngl.create_standalone_context()
        ctx.release()
        return 0
    except Exception:
        return 1


VERTEX_SHADER = """
#version 330
in vec2 in_pos;
out vec2 v_uv;
void main() {
    gl_Position = vec4(in_pos, 0.0, 1.0);
    // Top-left origin UV (0,0 = top-left, 1,1 = bottom-right)
    v_uv = vec2((in_pos.x + 1.0) * 0.5, (1.0 - in_pos.y) * 0.5);
}
"""

FRAGMENT_SHADER = """
#version 330
uniform sampler2D u_scene;
uniform sampler2D u_overlay;
uniform int u_has_overlay;
uniform vec2 u_cur_pos;     // (curX, curY) in pixels
uniform vec2 u_land_size;   // (landW, landH) in pixels
uniform float u_zoom;       // curZoom around screen center (960, 540)
uniform vec4 u_flash_color; // (r, g, b, alpha) additive impact flash applied before overlay

in vec2 v_uv;
out vec4 f_color;

void main() {
    // Convert screen pixel coordinate -> inverse zoom around (960, 540)
    vec2 screen_px = v_uv * vec2(1920.0, 1080.0);
    vec2 centered = (screen_px - vec2(960.0, 540.0)) / u_zoom + vec2(960.0, 540.0);

    // Map into scaled landscape image coordinates
    vec2 img_uv = (centered - u_cur_pos) / u_land_size;
    vec4 base = texture(u_scene, clamp(img_uv, 0.0, 1.0));

    if (u_flash_color.a > 0.001) {
        base.rgb = clamp(base.rgb + u_flash_color.rgb * u_flash_color.a, 0.0, 1.0);
    }

    if (u_has_overlay == 1) {
        vec4 ov = texture(u_overlay, v_uv);
        base = vec4(mix(base.rgb, ov.rgb, ov.a), 1.0);
    } else {
        base.a = 1.0;
    }

    f_color = base;
}
"""


def compute_landscape_transform(motion_type, progress, land_w, land_h):
    max_x = max(0.0, land_w - WIDTH)
    max_y = max(0.0, land_h - HEIGHT)
    center_x = (WIDTH - land_w) * 0.5
    center_y = (HEIGHT - land_h) * 0.5

    if motion_type == "pan_left_to_right":
        cur_x = -(max_x * (1.0 - progress))
        cur_y = center_y + (progress - 0.5) * 36.0
        cur_zoom = 1.02 + 0.12 * progress
    elif motion_type == "pan_right_to_left":
        cur_x = -(max_x * progress)
        cur_y = center_y - (progress - 0.5) * 36.0
        cur_zoom = 1.02 + 0.12 * progress
    elif motion_type == "pan_top_to_bottom":
        cur_x = center_x + (progress - 0.5) * 60.0
        cur_y = -(max_y * progress)
        cur_zoom = 1.03 + 0.12 * progress
    elif motion_type == "pan_bottom_to_top":
        cur_x = center_x - (progress - 0.5) * 60.0
        cur_y = -(max_y * (1.0 - progress))
        cur_zoom = 1.03 + 0.12 * progress
    elif motion_type == "hero_zoom_in":
        cur_x = center_x + (progress - 0.5) * 40.0
        cur_y = center_y - (progress * (max_y * 0.45))
        cur_zoom = 1.00 + 0.18 * progress
    elif motion_type == "hero_zoom_out":
        cur_x = center_x - (progress - 0.5) * 48.0
        cur_y = center_y + (progress - 0.5) * 36.0
        cur_zoom = 1.18 - 0.14 * progress
    elif motion_type == "pan_diagonal_sweep":
        cur_x = -(max_x * (1.0 - progress))
        cur_y = -(max_y * (1.0 - progress))
        cur_zoom = 1.04 + 0.14 * progress
    else:
        cur_x = -(max_x * (1.0 - progress))
        cur_y = center_y
        cur_zoom = 1.02 + 0.12 * progress

    return cur_x, cur_y, cur_zoom


FLASH_PALETTE = {
    "white": (1.0, 1.0, 1.0),
    "gold": (1.0, 0.86, 0.45),
    "cyan": (0.45, 0.92, 1.0),
}
IMPACT_FLASH_ALPHA = (0.42, 0.26, 0.12, 0.04)


def compute_effect_accent(effect_type: str, flash_color: str, frame_idx: int, fps: int):
    """Return (dx, dy, zoom_delta, flash_rgba) for opt-in procedural motion accents."""
    if not effect_type or effect_type == "none":
        return 0.0, 0.0, 0.0, (0.0, 0.0, 0.0, 0.0)

    if effect_type == "camera_shake":
        shake_frames = max(4, round(0.25 * fps))
        if frame_idx < shake_frames:
            decay = 1.0 - (frame_idx / float(shake_frames))
            dx = math.sin((frame_idx + 1) * 2.35) * 18.0 * decay
            dy = math.cos((frame_idx + 1) * 3.15) * 14.0 * decay
            return dx, dy, 0.03 * decay, (0.0, 0.0, 0.0, 0.0)
        return 0.0, 0.0, 0.0, (0.0, 0.0, 0.0, 0.0)

    if effect_type == "impact_flash":
        if frame_idx < len(IMPACT_FLASH_ALPHA):
            alpha = IMPACT_FLASH_ALPHA[frame_idx]
            r, g, b = FLASH_PALETTE.get(flash_color or "white", FLASH_PALETTE["white"])
            decay = 1.0 - (frame_idx / float(len(IMPACT_FLASH_ALPHA)))
            dx = math.sin((frame_idx + 1) * 2.7) * 8.0 * decay
            dy = math.cos((frame_idx + 1) * 3.4) * 6.0 * decay
            return dx, dy, 0.025 * decay, (r, g, b, alpha)
        return 0.0, 0.0, 0.0, (0.0, 0.0, 0.0, 0.0)

    if effect_type == "zoom_punch":
        punch_frames = max(6, round(0.35 * fps))
        u = min(1.0, frame_idx / float(punch_frames))
        eased = 1.0 - ((1.0 - u) ** 3)
        return 0.0, 0.0, 0.09 * eased, (0.0, 0.0, 0.0, 0.0)

    if effect_type == "subtle_breath":
        t = frame_idx / float(max(1, fps))
        ramp = min(1.0, t / 0.5)
        dx = math.sin(t * 1.45) * 5.0 * ramp
        dy = math.cos(t * 1.10) * 3.5 * ramp
        return dx, dy, 0.015, (0.0, 0.0, 0.0, 0.0)

    return 0.0, 0.0, 0.0, (0.0, 0.0, 0.0, 0.0)


def load_bold_font(size: int):
    from PIL import ImageFont

    candidates = [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_overlay_image(wm_img, wm_pos, subtitle_text, font):
    """Build a 1920x1080 RGBA overlay image containing watermark + optional subtitle."""
    from PIL import Image, ImageDraw

    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    if wm_img is not None and wm_pos is not None:
        canvas.alpha_composite(wm_img, (int(wm_pos["x"]), int(wm_pos["y"])))

    if subtitle_text and subtitle_text.strip():
        import re

        clean = re.sub(r"<[^>]+>", "", subtitle_text).replace("\r", "").strip()
        if clean:
            draw = ImageDraw.Draw(canvas)
            max_width = 1760
            wrapped = []
            for raw_line in clean.split("\n"):
                words = raw_line.strip().split()
                cur = ""
                for w in words:
                    test = f"{cur} {w}".strip()
                    bbox = draw.textbbox((0, 0), test, font=font, stroke_width=9)
                    if (bbox[2] - bbox[0]) > max_width and cur:
                        wrapped.append(cur)
                        cur = w
                    else:
                        cur = test
                if cur:
                    wrapped.append(cur)

            line_h = int(75 * 1.20)
            bottom_y = HEIGHT - 158
            for idx, line in enumerate(wrapped):
                y = bottom_y - (len(wrapped) - 1 - idx) * line_h
                # Drop shadow (matches libass Shadow=1.5 at 288p -> ~5.6px at 1080p)
                draw.text(
                    (WIDTH // 2 + 5, y + 5),
                    line,
                    font=font,
                    fill=(0, 0, 0, 210),
                    anchor="md",
                    stroke_width=9,
                    stroke_fill=(0, 0, 0, 210),
                )
                # White text + crisp black outline (matches libass Outline=2.5 at 288p -> ~9.4px at 1080p)
                draw.text(
                    (WIDTH // 2, y),
                    line,
                    font=font,
                    fill=(255, 255, 255, 255),
                    anchor="md",
                    stroke_width=9,
                    stroke_fill=(0, 0, 0, 255),
                )
    return canvas


def main() -> int:
    if "--check" in sys.argv:
        return check_environment()

    import moderngl
    import numpy as np
    from PIL import Image

    cfg = json.loads(sys.stdin.read())
    image_path = cfg["imagePath"]
    duration_sec = float(cfg["durationSec"])
    fps = int(cfg.get("fps", 24))
    motion_type = cfg["motionType"]
    output_path = cfg["outputPath"]
    encoder_args = cfg["encoderArgs"]
    wm_path = cfg.get("watermarkPath")
    wm_pos = cfg.get("watermarkPos")
    subtitle_cues = cfg.get("subtitleCues") or []
    effect_type = (cfg.get("effectType") or "none").strip().lower()
    flash_color = (cfg.get("flashColor") or "white").strip().lower()

    total_frames = max(24, round(duration_sec * fps))

    img = Image.open(image_path).convert("RGBA")
    img_w, img_h = img.size
    land_scale = max(WIDTH / img_w, HEIGHT / img_h) * 1.28
    land_w = img_w * land_scale
    land_h = img_h * land_scale

    wm_img = None
    if wm_path and os.path.exists(wm_path):
        wm_img = Image.open(wm_path).convert("RGBA")

    ctx = moderngl.create_standalone_context()
    prog = ctx.program(vertex_shader=VERTEX_SHADER, fragment_shader=FRAGMENT_SHADER)

    quad = np.array(
        [-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0],
        dtype="f4",
    )
    vbo = ctx.buffer(quad.tobytes())
    vao = ctx.simple_vertex_array(prog, vbo, "in_pos")

    # Upload scene image once to GPU
    scene_tex = ctx.texture((img_w, img_h), 4, img.tobytes())
    scene_tex.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR)
    scene_tex.build_mipmaps()
    scene_tex.use(location=0)
    prog["u_scene"].value = 0
    prog["u_land_size"].value = (float(land_w), float(land_h))

    # Overlay texture (updated only when active subtitle text changes)
    has_any_overlay = (wm_img is not None and wm_pos is not None) or len(subtitle_cues) > 0
    overlay_tex = None
    font = load_bold_font(75) if len(subtitle_cues) > 0 else None
    last_sub_text = "__UNINITIALIZED__"

    if has_any_overlay:
        overlay_tex = ctx.texture((WIDTH, HEIGHT), 4)
        overlay_tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        overlay_tex.use(location=1)
        prog["u_overlay"].value = 1

    fbo = ctx.simple_framebuffer((WIDTH, HEIGHT), components=4)
    fbo.use()

    ffmpeg_cmd = [
        "ffmpeg",
        "-y",
        "-f", "rawvideo",
        "-pix_fmt", "rgba",
        "-s", f"{WIDTH}x{HEIGHT}",
        "-r", str(fps),
        "-i", "-",
        *encoder_args,
        "-r", str(fps),
        output_path,
    ]
    proc = subprocess.Popen(
        ffmpeg_cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    # Drain FFmpeg stderr on a background thread so Windows pipe buffer never deadlocks during long clips
    stderr_chunks = []

    def _drain_stderr():
        try:
            if proc.stderr is not None:
                for chunk in iter(lambda: proc.stderr.read(4096), b""):
                    stderr_chunks.append(chunk)
        except Exception:
            pass

    stderr_thread = threading.Thread(target=_drain_stderr, daemon=True)
    stderr_thread.start()

    cue_idx = 0
    try:
        for i in range(total_frames):
            progress = (i / (total_frames - 1)) if total_frames > 1 else 0.0
            cur_x, cur_y, cur_zoom = compute_landscape_transform(
                motion_type, progress, land_w, land_h
            )
            dx, dy, zoom_delta, flash_rgba = compute_effect_accent(
                effect_type, flash_color, i, fps
            )
            prog["u_cur_pos"].value = (float(cur_x + dx), float(cur_y + dy))
            prog["u_zoom"].value = float(cur_zoom + zoom_delta)
            prog["u_flash_color"].value = flash_rgba

            if has_any_overlay:
                active_text = ""
                if subtitle_cues:
                    t = i / fps
                    while cue_idx < len(subtitle_cues) and subtitle_cues[cue_idx]["endSec"] <= t:
                        cue_idx += 1
                    if (
                        cue_idx < len(subtitle_cues)
                        and subtitle_cues[cue_idx]["startSec"] <= t < subtitle_cues[cue_idx]["endSec"]
                    ):
                        active_text = subtitle_cues[cue_idx]["text"]

                if active_text != last_sub_text:
                    ov_img = render_overlay_image(wm_img, wm_pos, active_text, font)
                    overlay_tex.write(ov_img.tobytes())
                    last_sub_text = active_text
                prog["u_has_overlay"].value = 1
            else:
                prog["u_has_overlay"].value = 0

            vao.render(moderngl.TRIANGLE_STRIP)
            # Flip vertically from OpenGL bottom-left origin to FFmpeg top-left origin
            raw = fbo.read(components=4)
            frame = np.frombuffer(raw, dtype=np.uint8).reshape((HEIGHT, WIDTH, 4))[::-1]
            proc.stdin.write(frame.tobytes())

        proc.stdin.close()
        ret = proc.wait()
        stderr_thread.join(timeout=5)
        stderr_data = b"".join(stderr_chunks).decode("utf-8", errors="replace")
        if ret != 0:
            sys.stderr.write(stderr_data[-600:])
            return ret
        return 0
    finally:
        if overlay_tex is not None:
            overlay_tex.release()
        scene_tex.release()
        fbo.release()
        vao.release()
        vbo.release()
        prog.release()
        ctx.release()


if __name__ == "__main__":
    sys.exit(main())
