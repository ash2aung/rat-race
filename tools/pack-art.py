"""Packs the original Java game's art (MazeGame/.../resources/game) into small sheets for the web.

The originals are blown up to 640 px (rats, cheese) and 320 px (walls). Read back at their real
32x32 grid they fit in three small PNGs. Nothing is redrawn, except one tile the original lacks:
the four-way wall crossing, joined from the horizontal and vertical walls.

    python3 tools/pack-art.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "MazeGame/src/main/resources/game"
OUT = ROOT / "public/art"
CELL = 32


def native(path, k):
    a = np.array(Image.open(path).convert("RGBA"))
    small = a[k // 2 :: k, k // 2 :: k]
    # Refuse to pack anything that isn't really pixel art at this scale.
    assert (np.abs(small.repeat(k, 0).repeat(k, 1).astype(int) - a).max() <= 24), path
    return small


rats = np.zeros((4 * CELL, 9 * CELL, 4), np.uint8)
for p in range(4):
    for f in range(9):
        rats[p * CELL : (p + 1) * CELL, f * CELL : (f + 1) * CELL] = native(
            SRC / f"player_sprites/{p + 1}-{f + 1}.png", 20
        )

# Sheet order is the wall's neighbours as bits: up 1, right 2, down 4, left 8. 16 is the floor.
BY_NEIGHBOURS = [
    "Single_block", "verti", "hori", "L-1", "verti", "verti", "L-4", "T-4",
    "hori", "L-2", "hori", "T-1", "L-3", "T-2", "T-3", None,
]
walls = {n: native(SRC / f"wall_sprites/{n}.png", 10) for n in BY_NEIGHBOURS if n}
floor = native(SRC / "Floor.png", 10)
cross = np.concatenate([walls["T-1"][:21], walls["T-3"][21:]])
tiles = np.concatenate([cross if n is None else walls[n] for n in BY_NEIGHBOURS] + [floor], axis=1)

OUT.mkdir(parents=True, exist_ok=True)
for name, a in {"rats": rats, "tiles": tiles, "cheese": native(SRC / "Cheese.png", 20), "title": native(SRC / "Welcome.png", 10)}.items():
    Image.fromarray(a).save(OUT / f"{name}.png", optimize=True)
    print(name, a.shape, (OUT / f"{name}.png").stat().st_size, "bytes")
