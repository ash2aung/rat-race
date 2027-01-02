"""Packs the original Java game's cheese (MazeGame/.../resources/game) into a small picture for the web.

The original is blown up to 640 px; this reads it back at its real size. The rats are drawn by
src/ui/rats.js, so they can change clothes, the maps by tools/draw-maps.py and the title by
tools/draw-title.py.

    python3 tools/pack-art.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "MazeGame/src/main/resources/game"
OUT = ROOT / "public/art"


def native(path, k):
    a = np.array(Image.open(path).convert("RGBA"))
    small = a[k // 2 :: k, k // 2 :: k]
    # Refuse to pack anything that isn't really pixel art at this scale.
    assert (np.abs(small.repeat(k, 0).repeat(k, 1).astype(int) - a).max() <= 24), path
    return small


OUT.mkdir(parents=True, exist_ok=True)
cheese = native(SRC / "Cheese.png", 20)
Image.fromarray(cheese).save(OUT / "cheese.png", optimize=True)
print(cheese.shape, (OUT / "cheese.png").stat().st_size, "bytes")
