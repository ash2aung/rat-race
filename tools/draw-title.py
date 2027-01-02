"""Draws the title lettering, public/art/title.png: RAT RACE cut out of cheese, for src/ui/poster.js.

    python3 tools/draw-title.py
"""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public/art/title.png"
TALL, DEEP = 20, 3  # a letter's face, and the cheese's side below it
INK, SHINE, FACE, SIDE, EDGE, HOLE, RIM = "#17100f", "#ffe26d", "#fbb600", "#d98200", "#a85a00", "#c97a00", "#ffcf3f"


def letter(name, w):
    """The squares of a letter's face, w wide."""
    s, right = (w + 1) // 3, w - (w + 1) // 3  # how thick an upright is, and where the right one starts
    bars = {
        "R": [(0, 0, s, 20), (0, 0, w - 1, 4), (right, 1, s, 9), (0, 9, w - 2, 4), (right - 2, 12, s, 2), (right - 1, 13, s, 2), (right, 15, s, 5)],
        "A": [(0, 3, s, 17), (3, 0, w - 6, 5), (right, 3, s, 17), (1, 1, w - 2, 3), (0, 11, w, 4)],
        "T": [(0, 0, w, 6), ((w - s) // 2, 0, s, 20)],
        "C": [(0, 1, s, 18), (1, 0, w - 2, 5), (1, 15, w - 2, 5), (right, 1, s, 6), (right, 13, s, 6)],
        "E": [(0, 0, s, 20), (0, 0, w, 4), (0, 8, w - 3, 4), (0, 16, w, 4)],
    }[name]
    return {(i, j) for x, y, a, b in bars for i in range(x, x + a) for j in range(y, y + b)}


# Each line: its letters, how wide they are, and the holes (x, y, across) in each. The last E has been bitten.
LINES = [("RAT", 25, [[(2, 14, 3), (19, 3, 2)], [(20, 14, 3), (3, 6, 2)], [(11, 12, 3), (3, 2, 2), (20, 1, 2)]]),
         ("RACE", 18, [[(2, 4, 2), (14, 16, 2)], [(2, 15, 3), (13, 5, 2)], [(1, 8, 3), (13, 15, 2)], [(1, 5, 2), (2, 12, 3)]])]
GAP = 3
BITE = [(18, 0, 3.4), (14.5, -0.5, 2.2)]

W = 4 * 18 + 3 * GAP + 2
px = {}
for n, (word, w, holes) in enumerate(LINES):
    top = 1 + n * (TALL + DEEP + 3)
    for i, name in enumerate(word):
        left = 1 + i * (w + GAP)
        face = letter(name, w)
        if (n, i) == (1, 3):
            face = {(x, y) for x, y in face if all((x + 0.5 - a) ** 2 + (y + 0.5 - b) ** 2 > r * r for a, b, r in BITE)}
        side = {(x, y + d) for x, y in face for d in range(1, DEEP + 1)} - face
        both = face | side
        for x, y in {(x + a, y + b) for x, y in both for a in (-1, 0, 1) for b in (-1, 0, 1)}:
            px.setdefault((left + x, top + y), INK)
        for x, y in side:
            px[left + x, top + y] = EDGE if (x, y + 1) not in both else SIDE
        for x, y in face:
            px[left + x, top + y] = SHINE if (x, y - 1) not in face else FACE
        for hx, hy, d in holes[i]:
            for x in range(hx, hx + d):
                for y in range(hy, hy + d):
                    if (x, y) in face:
                        px[left + x, top + y] = HOLE if y < hy + d - 1 else RIM

H = 2 * (TALL + DEEP + 3) - 1
img = Image.new("RGBA", (W, H))
for (x, y), c in px.items():
    if 0 <= x < W and 0 <= y < H:
        img.putpixel((x, y), tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,))
img.save(OUT, optimize=True)
print(img.size, OUT.stat().st_size, "bytes")
