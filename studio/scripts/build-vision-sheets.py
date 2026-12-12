#!/usr/bin/env python3
"""
studio/scripts/build-vision-sheets.py

Read-only AI Vision Contact-Sheet Builder & Local Red-Circle Issue Annotator.
Zero AI quota cost for annotation (100% local Pillow drawing).

Modes:
  1. Build 3x4 (12 scenes/sheet @ 640x360) labeled contact sheets:
     python studio/scripts/build-vision-sheets.py --src "<images_dir>" --out "<scratch_dir>" [--prefix sheet_B]

  2. Annotate flagged scenes with crisp red circles (originals untouched):
     python studio/scripts/build-vision-sheets.py --annotate --src "<images_dir>" --out "<annotated_dir>" --issues "<issues.json>"

     issues.json schema (normalized 0.0-1.0 coordinates):
     [
       { "id": "IMG_073", "issue": "Solid boss instead of cyan wireframe", "circles": [[0.72, 0.48, 0.24]] }
     ]
"""

import argparse
import glob
import io
import json
import os
import re
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont


VIDEO_EXTS = (".mp4", ".webm", ".mov")


def is_video_file(fp):
    return os.path.splitext(fp)[1].lower() in VIDEO_EXTS


def load_scene_pil_image(fp):
    if not is_video_file(fp):
        return Image.open(fp).convert("RGB")
    # Extract a crisp representative frame via FFmpeg for action video scenes
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", "0.5", "-i", fp, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    if proc.returncode != 0 or not proc.stdout:
        proc = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", fp, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=15,
        )
    return Image.open(io.BytesIO(proc.stdout)).convert("RGB")


def find_scene_files(src_dir):
    img_patterns = ("*.jpg", "*.jpeg", "*.png", "*.webp")
    vid_patterns = ("*.mp4", "*.webm", "*.mov")
    by_num = {}

    for pat in img_patterns:
        for fp in glob.glob(os.path.join(src_dir, pat)):
            m = re.search(r"IMG_(\d+)", os.path.basename(fp), re.IGNORECASE)
            if m:
                num = int(m.group(1))
                by_num[num] = (num, f"IMG_{num:03d}", fp)

    # Prefer native action video clips in images/ or sibling clips/
    search_vid_dirs = [src_dir, os.path.join(os.path.dirname(os.path.normpath(src_dir)), "clips")]
    for vdir in search_vid_dirs:
        if not os.path.isdir(vdir):
            continue
        for pat in vid_patterns:
            for fp in glob.glob(os.path.join(vdir, pat)):
                m = re.search(r"IMG_(\d+)", os.path.basename(fp), re.IGNORECASE)
                if m:
                    num = int(m.group(1))
                    by_num[num] = (num, f"IMG_{num:03d}", fp)

    indexed = list(by_num.values())
    indexed.sort(key=lambda t: t[0])
    return indexed


def load_font(size=18):
    for candidate in (
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ):
        if os.path.exists(candidate):
            try:
                return ImageFont.truetype(candidate, size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_sheets(src_dir, out_dir, prefix="sheet_B", cols=3, rows=4, tw=640, th=360, pad=6):
    items = find_scene_files(src_dir)
    if not items:
        print(f"[ERROR] No IMG_XXX images found in: {src_dir}", file=sys.stderr)
        sys.exit(1)

    os.makedirs(out_dir, exist_ok=True)
    per_sheet = cols * rows
    font = load_font(16)
    written = []

    for sheet_idx in range(0, len(items), per_sheet):
        chunk = items[sheet_idx : sheet_idx + per_sheet]
        actual_rows = (len(chunk) + cols - 1) // cols
        w = cols * tw + (cols + 1) * pad
        h = actual_rows * th + (actual_rows + 1) * pad
        canvas = Image.new("RGB", (w, h), (18, 18, 22))
        draw = ImageDraw.Draw(canvas)

        for idx, (_, label, fp) in enumerate(chunk):
            r, c = divmod(idx, cols)
            x = pad + c * (tw + pad)
            y = pad + r * (th + pad)
            try:
                im = load_scene_pil_image(fp).resize((tw, th), Image.Resampling.LANCZOS)
                canvas.paste(im, (x, y))
            except Exception:
                draw.rectangle([x, y, x + tw, y + th], fill=(80, 20, 20))
            if is_video_file(fp):
                draw.rectangle([x + 4, y + 4, x + 150, y + 28], fill=(16, 110, 65))
                draw.text((x + 10, y + 7), f"{label} [VID]", fill=(255, 255, 255), font=font)
            else:
                draw.rectangle([x + 4, y + 4, x + 98, y + 28], fill=(0, 0, 0))
                draw.text((x + 10, y + 7), label, fill=(255, 240, 80), font=font)

        num = (sheet_idx // per_sheet) + 1
        out_path = os.path.join(out_dir, f"{prefix}{num:02d}.jpg")
        canvas.save(out_path, "JPEG", quality=88)
        written.append(out_path)
        print(f"[SHEET] {out_path} ({len(chunk)} scenes: {chunk[0][1]}..{chunk[-1][1]})")

    print(f"[OK] Built {len(written)} sheet(s) from {len(items)} image(s) (read-only on source).")


def annotate_issues(src_dir, out_dir, issues_path):
    items = find_scene_files(src_dir)
    by_id = {label.upper(): fp for _, label, fp in items}

    with open(issues_path, "r", encoding="utf-8") as f:
        issues = json.load(f)

    os.makedirs(out_dir, exist_ok=True)
    font = load_font(24)
    results = []

    for entry in issues:
        img_id = str(entry.get("id", "")).upper().strip()
        issue_text = str(entry.get("issue", "Visual defect")).strip()
        circles = entry.get("circles") or []
        fp = by_id.get(img_id)
        if not fp:
            print(f"[WARN] Source image not found for {img_id}", file=sys.stderr)
            continue

        im = load_scene_pil_image(fp)
        w, h = im.size
        draw = ImageDraw.Draw(im)
        stroke = max(6, int(min(w, h) * 0.009))

        for circle in circles:
            if len(circle) == 3:
                cx, cy, rad = circle
                px, py = int(cx * w), int(cy * h)
                pr = int(rad * min(w, h))
                bbox = [px - pr, py - pr, px + pr, py + pr]
            elif len(circle) == 4:
                x1, y1, x2, y2 = circle
                bbox = [int(x1 * w), int(y1 * h), int(x2 * w), int(y2 * h)]
            else:
                continue
            # Dark outer halo + crisp bright red circle for instant visibility
            halo = [bbox[0] - 2, bbox[1] - 2, bbox[2] + 2, bbox[3] + 2]
            draw.ellipse(halo, outline=(0, 0, 0), width=stroke + 4)
            draw.ellipse(bbox, outline=(255, 40, 40), width=stroke)

        # Compact red banner at top-left naming scene + issue
        banner = f"{img_id}: {issue_text}"
        tb = draw.textbbox((0, 0), banner, font=font)
        bw = min(w - 20, (tb[2] - tb[0]) + 24)
        bh = (tb[3] - tb[1]) + 18
        draw.rectangle([10, 10, 10 + bw, 10 + bh], fill=(20, 0, 0), outline=(255, 40, 40), width=3)
        draw.text((22, 16), banner, fill=(255, 235, 235), font=font)

        out_path = os.path.join(out_dir, f"{img_id}_issue.jpg")
        im.save(out_path, "JPEG", quality=90)
        results.append({"id": img_id, "issue": issue_text, "annotated_path": out_path})
        print(f"[ANNOTATED] {img_id} -> {out_path}")

    print(f"[OK] Annotated {len(results)} image(s) locally (zero AI quota, originals untouched).")


def main():
    parser = argparse.ArgumentParser(description="Build 12-scene (3x4 @ 640x360) Vision contact sheets or draw local red-circle annotations.")
    parser.add_argument("--src", required=True, help="Source directory containing IMG_XXX renders (read-only)")
    parser.add_argument("--out", required=True, help="Output directory (e.g. conversation scratch dir)")
    parser.add_argument("--prefix", default="sheet_B", help="Contact sheet filename prefix")
    parser.add_argument("--annotate", action="store_true", help="Annotate flagged scenes with red circles instead of building sheets")
    parser.add_argument("--issues", help="Path to JSON file with flagged scene coordinates for --annotate")
    args = parser.parse_args()

    if args.annotate:
        if not args.issues:
            print("[ERROR] --issues <file.json> is required with --annotate", file=sys.stderr)
            sys.exit(1)
        annotate_issues(args.src, args.out, args.issues)
    else:
        build_sheets(args.src, args.out, prefix=args.prefix)


if __name__ == "__main__":
    main()
