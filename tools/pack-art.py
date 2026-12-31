"""Packs the original Java game's art (MazeGame/.../resources/game) into small pictures for the web.

The originals are blown up to 640 px. Read back at their real size they fit in two small PNGs. The
rats are drawn by src/ui/rats.js, so they can change clothes, and the maps by tools/draw-maps.py.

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


# The welcome picture, without its rat: the page draws the player's own there (src/ui/title.js). Eight
# more rows make room for one in a tall hat, and the cheese comes down four to sit level with it.
SAND = (177, 169, 131, 255)
ROOM = 8
old = native(SRC / "Welcome.png", 10)
cheese = old[22:44, 35:61].copy()
old[22:44, 35:61] = SAND
old[47:62, 5:24] = SAND
title = np.concatenate([old[:47], np.repeat(old[47:48], ROOM, 0), old[47:]])
title[26:48, 35:61] = cheese

OUT.mkdir(parents=True, exist_ok=True)
for name, a in {"cheese": native(SRC / "Cheese.png", 20), "title": title}.items():
    Image.fromarray(a).save(OUT / f"{name}.png", optimize=True)
    print(name, a.shape, (OUT / f"{name}.png").stat().st_size, "bytes")
