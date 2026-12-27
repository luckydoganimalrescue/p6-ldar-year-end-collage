#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["psd-tools[composite]>=1.29", "pillow>=10"]
# ///
"""Headless year-end collage filler.

Same algorithm as filler.jsx, without Photoshop: open a PSD template, find the
photo slots, place one photo per slot as a layer clipped to the slot, composite
the whole document, save PNG. Repeat in groups of <slot count> photos.

Slots are the top-level shape layers whose name starts with ``Ellipse`` (the
"New EOY Slide Size-{5,8,10}.psd" templates). Slots are filled in reading
order: top to bottom, then left to right.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from PIL import Image, ImageOps
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer

IMAGE_RE = re.compile(r"\.(jpe?g|png|tiff?|psd)$", re.IGNORECASE)
ELLIPSE_RE = re.compile(r"^Ellipse\b")


def find_slots(psd: PSDImage) -> list:
    slots = [lyr for lyr in psd if lyr.kind == "shape" and ELLIPSE_RE.match(lyr.name)]
    return sort_reading_order(slots)


def sort_reading_order(slots: list) -> list:
    """Sort by row (centers within half a slot height share a row), then by x."""
    def center(lyr):
        left, top, right, bottom = lyr.bbox
        return (left + right) / 2, (top + bottom) / 2, bottom - top

    remaining = sorted(slots, key=lambda s: center(s)[1])
    ordered = []
    while remaining:
        _, row_y, row_h = center(remaining[0])
        row = [s for s in remaining if abs(center(s)[1] - row_y) <= row_h / 2]
        ordered += sorted(row, key=lambda s: center(s)[0])
        remaining = [s for s in remaining if s not in row]
    return ordered


def fit_photo(photo: Image.Image, bbox: tuple[int, int, int, int], fit: str, margin: float):
    """Return (image, left, top) for the photo fitted to the slot bbox."""
    left, top, right, bottom = bbox
    slot_w, slot_h = right - left, bottom - top
    scale_x, scale_y = slot_w / photo.width, slot_h / photo.height
    scale = max(scale_x, scale_y) if fit == "cover" else min(scale_x, scale_y) * margin
    w, h = max(1, round(photo.width * scale)), max(1, round(photo.height * scale))
    resized = photo.resize((w, h), Image.Resampling.LANCZOS)
    x, y = left + (slot_w - w) // 2, top + (slot_h - h) // 2
    if fit == "cover":
        # Crop to the slot; anything outside is clipped away anyway.
        resized = resized.crop((left - x, top - y, left - x + slot_w, top - y + slot_h))
        x, y = left, top
    return resized, x, y


def load_photo(path: Path) -> Image.Image:
    with Image.open(path) as im:
        return ImageOps.exif_transpose(im).convert("RGB")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", type=Path, help="folder of animal photos")
    ap.add_argument("template", type=Path, help="PSD template")
    ap.add_argument("output", type=Path, help="output folder for Animal_Set_N.png")
    ap.add_argument("--fit", choices=["cover", "contain"], default="cover",
                    help="cover fills the slot (default); contain fits inside it")
    ap.add_argument("--margin", type=float, default=0.80, help="contain-mode safety margin (default 0.80)")
    args = ap.parse_args()

    if not args.input.is_dir():
        sys.exit(f"Input folder not found: {args.input}")
    if not args.template.is_file():
        sys.exit(f"Template PSD not found: {args.template}")
    args.output.mkdir(parents=True, exist_ok=True)

    psd = PSDImage.open(args.template)
    slots = find_slots(psd)
    if not slots:
        sys.exit("No 'Ellipse*' shape layers found in the template.")
    files = sorted((p for p in args.input.iterdir() if p.is_file() and IMAGE_RE.search(p.name)),
                   key=lambda p: p.name.lower())
    print(f"{args.template.name}: {psd.width}x{psd.height}, {len(slots)} slots, {len(files)} photos")

    sets = 0
    for start in range(0, len(files), len(slots)):
        added = []
        for slot, path in zip(slots, files[start:start + len(slots)]):
            image, x, y = fit_photo(load_photo(path), slot.bbox, args.fit, args.margin)
            layer = PixelLayer.frompil(image, psd, name=path.stem, top=y, left=x)
            psd.insert(psd.index(slot) + 1, layer)
            layer.clipping = True
            added.append(layer)
        sets += 1
        out = args.output / f"Animal_Set_{sets}.png"
        psd.composite(force=True).convert("RGB").save(out, optimize=True)
        print(f"  {out}: {', '.join(lyr.name for lyr in added)}")
        for layer in added:
            psd.remove(layer)

    print(f"Batch Complete! Generated {sets} images.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
