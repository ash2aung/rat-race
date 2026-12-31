"""Draws the map pieces, public/art/maps.png: six settings, each with floors, floor details, walls,
things that stand on walls, props and landmarks. src/ui/scene.js puts them together.

A square is 20 pixels, the size that makes a map pixel as big as a rat's. The rats have black
outlines, white caps and dark clothes, so floors are quiet and mid-toned, and whatever blocks the way
is outlined in black.

    python3 tools/draw-maps.py
"""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public/art/maps.png"
SQ, FACE = 20, 9
INK = "#120c10"


class Art:
    def __init__(self, w=SQ, h=SQ):
        self.w, self.h, self.px = w, h, {}

    def p(self, c, *points):
        for x, y in points:
            if 0 <= x < self.w and 0 <= y < self.h:
                self.px[x, y] = c
        return self

    def r(self, x, y, w, h, c):
        return self.p(c, *((i, j) for i in range(x, x + w) for j in range(y, y + h)))

    def e(self, cx, cy, rx, ry, c):  # centre and radii in half pixels are fine
        pts = [(x, y) for x in range(self.w) for y in range(self.h)
               if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1]
        return self.p(c, *pts)

    def ink(self, c=INK):  # a one-pixel outline round everything drawn so far
        edge = {(x + a, y + b) for x, y in self.px for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(self.px)
        return self.p(c, *edge)

    def box(self, x, y, w, top, front, tops, fronts):
        """A box seen from above and in front. tops and fronts are (light, base, dark)."""
        self.r(x, y, w, top, tops[1]).r(x, y, w, 1, tops[0]).r(x, y, 1, top, tops[0])
        self.r(x, y + top, w, front, fronts[1]).r(x, y + top, w, 1, tops[2]).r(x + w - 1, y + top, 1, front, fronts[2])
        return self.r(x, y + top + front - 1, w, 1, fronts[2])

    def cyl(self, cx, y, rx, ry, h, body, top):
        """An upright cylinder: y is the middle of its top. body is (light, base, dark), top (light, base)."""
        for x in range(self.w):
            t = (x + 0.5 - cx) / rx
            if abs(t) > 1:
                continue
            dip = ry * (1 - t * t) ** 0.5
            c = body[0] if -0.75 < t < -0.35 else body[2] if t > 0.45 else body[1]
            self.r(x, int(y), 1, int(round(h + dip)), c)
        self.e(cx, y, rx, ry, top[0])
        return self.e(cx, y, rx - 1, max(ry - 1, 0.6), top[1])

    def put(self, other, x, y):
        for (i, j), c in other.px.items():
            self.p(c, (x + i, y + j))
        return self


def tile(base, *marks):
    a = Art().r(0, 0, SQ, SQ, base)
    for c, x, y, w, h in marks:
        a.r(x, y, w, h, c)
    return a


def bricks(base, light, dark, size, rows, shift=0, h=SQ):
    a = Art(SQ, h).r(0, 0, SQ, h, base)
    tall = h // rows
    for n in range(rows):
        y = n * tall
        a.r(0, y + tall - 1, SQ, 1, dark)
        for x in range(((n + shift) % 2) * size // 2, SQ + size, size):
            a.r(x - 1, y, 1, tall, dark).r(x, y, 2, 1, light)
    return a


def dots(a, c, *pts):
    return a.p(c, *pts)


W = ("#b98556", "#96643f", "#6d4530")  # wood
WD = ("#8d5f42", "#6d4530", "#4a2d24")
ST = ("#a9a5b0", "#85808f", "#5f5a6b")  # stone and steel
RED = ("#d86a5c", "#b04444", "#7a2c38")
BLU = ("#7fb0cf", "#4f7fa8", "#355678")
GRN = ("#8cc474", "#578f4f", "#35633f")
CRM = ("#fff4d8", "#e6d3a8", "#b89a74")
PUR = ("#b79bd8", "#8566ad", "#59437c")
TEA = ("#8fd0c0", "#4f9c90", "#2f6a68")


# ---- Kitchen
def kitchen():
    a, b, d = "#a3bbb2", "#90aaa2", "#7f9a93"
    def slab(c, l):
        return tile(c, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19))
    floors = [slab(a, "#b1c7be"), slab(b, "#9cb5ad"), slab(a, "#b1c7be").p(d, (12, 5), (13, 6), (13, 7), (14, 8)), slab(b, "#9cb5ad").p(d, (4, 13), (5, 12), (6, 12))]
    crumbs = Art().p("#e6d3a8", (5, 8), (6, 8), (9, 11), (13, 7), (12, 13), (13, 13)).p("#b89a74", (6, 9), (13, 14), (9, 12))
    spill = Art().e(10, 11, 6, 3.5, "#d9e6e4").e(8.5, 10, 2, 1, "#ffffff").r(15, 6, 2, 2, "#d9e6e4")
    pea = Art().e(6, 7, 1.6, 1.6, "#578f4f").e(13, 12, 1.6, 1.6, "#578f4f").p("#8cc474", (5, 6), (12, 11))
    drain = Art().e(10, 10, 5, 5, "#6f8882").r(7, 8, 6, 1, "#4c615e").r(7, 10, 6, 1, "#4c615e").r(7, 12, 6, 1, "#4c615e")
    top = [tile(W[1], (W[0], 0, 4, 20, 1), (WD[1], 0, 9, 20, 1), (W[0], 0, 14, 20, 1), (WD[1], 0, 19, 20, 1), (WD[1], s, 0, 1, 9), (WD[1], (s + 9) % 20, 10, 1, 9)) for s in (4, 11, 16)]
    def door(knob):
        f = Art(SQ, FACE).r(0, 0, 20, FACE, CRM[1]).r(0, 8, 20, 1, CRM[2]).r(0, 0, 20, 1, CRM[2]).r(19, 0, 1, FACE, CRM[2])
        return f.r(2, 2, 15, 5, CRM[0]).r(3, 3, 14, 4, CRM[1]).r(knob, 4, 2, 2, "#b04444")
    drawer = Art(SQ, FACE).r(0, 0, 20, FACE, CRM[1]).r(0, 0, 20, 1, CRM[2]).r(0, 8, 20, 1, CRM[2]).r(19, 0, 1, FACE, CRM[2]).r(6, 3, 8, 1, "#5f5a6b").r(6, 4, 1, 1, "#5f5a6b").r(13, 4, 1, 1, "#5f5a6b")
    mug = Art().cyl(9, 11, 4, 1.8, 5, BLU, (CRM[0], "#6d4530")).r(14, 12, 2, 1, BLU[1]).r(15, 13, 1, 2, BLU[1]).r(14, 15, 1, 1, BLU[1]).ink()
    bottle = Art().r(9, 5, 3, 3, GRN[1]).r(9, 4, 3, 1, W[0]).r(7, 8, 7, 9, GRN[1]).r(8, 8, 1, 8, GRN[0]).r(13, 8, 1, 9, GRN[2]).r(7, 11, 7, 3, CRM[1]).ink()
    plate = Art().e(10, 13, 7, 3.6, CRM[2]).e(10, 12, 7, 3.6, CRM[0]).e(10, 12, 4, 2, CRM[1]).ink()
    pot = Art(20, 24).cyl(10, 11, 7, 3, 8, RED, (RED[0], RED[2])).e(10, 10, 6.5, 2.6, RED[1]).e(9, 9.4, 4, 1.2, RED[0]).r(9, 6, 2, 2, INK).r(1, 14, 2, 2, ST[1]).r(17, 14, 2, 2, ST[1]).ink()
    jar = Art(20, 24).cyl(10, 9, 6, 2.4, 11, ("#f2d9d9", "#c96a78", "#93404f"), ("#ffffff", "#f2d9d9")).e(10, 7, 6, 2.6, RED[1]).e(9, 6.4, 4, 1.4, RED[0]).r(6, 13, 8, 5, CRM[0]).r(8, 15, 4, 1, RED[1]).ink()
    flour = Art(20, 24).r(4, 7, 12, 14, CRM[1]).r(4, 7, 3, 13, CRM[0]).r(14, 7, 2, 14, CRM[2]).r(3, 5, 14, 3, CRM[0]).r(3, 7, 14, 1, CRM[2]).e(10, 14, 3.4, 3.4, "#7fb0cf").r(9, 12, 2, 5, CRM[0]).ink()
    crate = Art(20, 24).box(2, 9, 16, 5, 7, W, W).r(2, 17, 16, 1, WD[2]).e(6, 9, 3, 3, RED[1]).e(12, 8, 3.4, 3.2, RED[1]).e(16, 10, 2, 2.4, GRN[1]).e(9, 11, 3, 2.6, RED[1]).p(RED[0], (5, 7), (11, 6), (8, 10)).p(GRN[1], (6, 5), (12, 4)).ink()
    shaker = Art(20, 24).cyl(10, 9, 5, 2, 11, ("#ffffff", "#d9e6e4", "#9db3b5"), (ST[0], ST[1])).e(10, 7.5, 5, 3, ST[1]).p(INK, (8, 7), (10, 6), (12, 7), (10, 8)).r(8, 14, 4, 1, BLU[1]).r(8, 16, 4, 1, BLU[1]).ink()
    bin_ = Art(20, 24).cyl(10, 9, 6.5, 2.6, 11, TEA, (TEA[0], TEA[1])).e(10, 8, 6.5, 2.6, TEA[1]).r(8, 6, 4, 1, INK).e(8, 7.4, 3, 1, TEA[0]).ink()
    stove = Art(60, 64).box(2, 8, 56, 34, 19, ("#f4f1ea", "#d7d3cb", "#a5a09c"), ("#f4f1ea", "#c4bfb8", "#85808f"))
    for x, y in ((17, 17), (43, 17), (17, 32), (43, 32)):
        stove.e(x, y, 9, 6.5, "#5f5a6b").e(x, y, 7, 5, INK).e(x, y, 4, 2.8, "#5f5a6b").e(x, y, 2.4, 1.6, INK)
    stove.r(12, 47, 36, 11, INK).r(14, 49, 32, 7, "#7a2c38").r(16, 52, 28, 3, "#e8862e").r(12, 44, 36, 2, ST[2])
    stove.put(Art(24, 24).cyl(12, 9, 9, 4, 8, BLU, (BLU[0], BLU[2])).e(12, 9, 7, 2.8, "#c96a3a").e(10, 8.4, 2, 0.9, "#f0b070").ink(), 5, 5).ink()
    table = Art(60, 64).r(6, 50, 5, 11, WD[1]).r(49, 50, 5, 11, WD[1]).r(2, 8, 56, 46, CRM[0])
    for i in range(14):
        for j in range(12):
            c = RED[1] if i % 2 and j % 2 else RED[0] if (i + j) % 2 else None
            if c:
                table.r(2 + i * 4, 8 + j * 4, 4, 4 if j < 11 else 2, c)
    table.r(2, 47, 56, 1, RED[2]).e(30, 29, 17, 12, CRM[2]).e(30, 27, 17, 12, "#ffffff").e(30, 27, 12, 8, CRM[1]).e(30, 27, 11, 7, CRM[0])
    table.put(Art(26, 20).e(13, 12, 11, 6, W[1]).e(13, 9, 11, 6, "#e0b070").e(10, 7.5, 5, 2.4, "#f2d49a").r(8, 6, 2, 5, W[1]).r(13, 5, 2, 6, W[1]).r(18, 7, 2, 4, W[1]).ink(), 17, 15).ink()
    return floors, [crumbs, spill, pea, drain], top, [door(15), drawer, door(3)], [mug, bottle, plate], [pot, jar, flour, crate, shaker, bin_], [stove, table]


# ---- Cellar
def cellar():
    a, d, l = "#938a9b", "#7c7286", "#a29aa9"
    f1 = tile(a, (d, 0, 9, 20, 1), (d, 0, 19, 20, 1), (d, 11, 0, 1, 9), (d, 5, 10, 1, 9), (l, 0, 0, 11, 1), (l, 12, 0, 8, 1), (l, 6, 10, 14, 1))
    f2 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (d, 9, 0, 1, 12), (d, 0, 12, 19, 1), (l, 0, 13, 19, 1))
    f3 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1)).p(d, (5, 6), (6, 7), (7, 7), (8, 8), (8, 9), (9, 10))
    f4 = tile("#8b8294", (d, 0, 9, 20, 1), (d, 0, 19, 20, 1), (d, 7, 0, 1, 9), (d, 14, 10, 1, 9), (l, 0, 0, 7, 1), (l, 0, 10, 14, 1))
    straw = Art().r(4, 7, 5, 1, "#d8bd78").r(8, 9, 5, 1, "#d8bd78").r(6, 12, 4, 1, "#b8965a").p("#d8bd78", (12, 6), (13, 5), (14, 13), (15, 12)).p("#b8965a", (5, 9), (6, 10))
    puddle = Art().e(10, 11, 6, 3.4, "#6f7f9e").e(8.5, 10, 2.4, 1, "#9fb2cc")
    grate = Art().r(4, 5, 12, 10, "#4b4256").r(5, 6, 10, 8, "#2a2233")
    for x in (6, 9, 12):
        grate.r(x, 6, 1, 8, "#6b6078")
    cork = Art().r(8, 9, 4, 3, "#c49a68").r(8, 9, 4, 1, "#e0bc88").r(12, 9, 1, 3, "#7d5636")
    tops = [bricks("#57485f", "#665670", "#44374c", 10, 2, s) for s in (0, 1)] + [bricks("#57485f", "#665670", "#44374c", 20, 2, 0).p("#578f4f", (3, 3), (4, 3), (4, 4), (5, 3), (12, 13), (13, 13))]
    fronts = [bricks("#7d6675", "#917a88", "#54424f", 10, 2, s, FACE - 1) for s in (0, 1)] + [bricks("#7d6675", "#917a88", "#54424f", 10, 2, 0, FACE - 1).r(8, 0, 1, 6, "#578f4f").r(10, 0, 1, 4, "#578f4f").r(12, 0, 1, 7, "#35633f")]
    for f in fronts:
        f.h = FACE
        f.r(0, 8, 20, 1, "#54424f")
    candle = Art().r(8, 9, 4, 8, CRM[0]).r(11, 9, 1, 8, CRM[2]).r(6, 16, 8, 1, ST[1]).r(9, 5, 2, 3, "#ffb122").r(9, 4, 1, 1, "#ffe26d").p(CRM[1], (7, 11), (7, 12)).ink()
    wine = Art().r(9, 4, 3, 4, "#7a2c38").r(7, 8, 7, 9, "#4b6b4a").r(8, 8, 1, 8, "#7f9f6a").r(13, 8, 1, 9, "#2f4836").r(7, 11, 7, 4, CRM[1]).r(9, 12, 3, 1, "#7a2c38").ink()
    skull = Art().e(10, 11, 5, 4.4, CRM[0]).r(7, 14, 6, 3, CRM[0]).r(7, 11, 2, 2, INK).r(11, 11, 2, 2, INK).p(CRM[2], (9, 15), (11, 15), (9, 16), (11, 16)).ink()
    barrel = Art(20, 24).cyl(10, 7, 7, 2.8, 13, W, (W[0], WD[1])).ink()
    for y in (11, 17):
        for x in range(3, 17):
            dip = int(round(2.4 * (1 - ((x + 0.5 - 10) / 7) ** 2) ** 0.5))
            barrel.p(ST[2] if x > 12 else ST[1], (x, y - 1 + dip))
    crate = Art(20, 24).box(2, 7, 16, 6, 9, W, W).r(2, 9, 16, 1, W[2]).r(4, 14, 12, 6, W[2]).p(W[0], *[(4 + i, 14 + i // 2) for i in range(12)]).p(W[1], *[(4 + i, 15 + i // 2) for i in range(12)]).ink()
    wheel = Art(20, 24).cyl(10, 15, 8, 3, 4, ("#d86a5c", "#b04444", "#7a2c38"), (RED[0], RED[1])).cyl(10, 9, 7, 2.8, 4, GRN, (GRN[0], GRN[1])).r(8, 8, 4, 2, CRM[0]).ink()
    sack = Art(20, 24).e(10, 15, 7.5, 6, "#c9ab7c").e(8, 14, 4, 4, "#dcc395").r(7, 7, 6, 4, "#c9ab7c").r(6, 10, 8, 1, "#7d5636").e(10, 6.5, 4, 1.6, "#dcc395").r(15, 14, 2, 5, "#a08056").ink()
    urn = Art(20, 24).e(10, 14, 6.5, 6, TEA[1]).e(7.6, 12, 2, 3, TEA[0]).r(6, 6, 8, 3, TEA[1]).r(6, 6, 8, 1, TEA[0]).r(14, 12, 2, 5, TEA[2]).r(7, 19, 6, 2, TEA[2]).r(5, 14, 10, 1, CRM[1]).ink()
    chest = Art(20, 24).box(2, 7, 16, 6, 8, W, WD).r(5, 7, 2, 14, ST[1]).r(13, 7, 2, 14, ST[1]).r(9, 12, 3, 4, "#f2c14a").p(INK, (10, 14)).ink()
    vat = Art(60, 64).cyl(30, 20, 28, 12, 30, W, (W[0], WD[1])).e(30, 20, 25, 10, "#5e2742").e(30, 21, 24, 9, "#8a3a5e").e(22, 18, 7, 2, "#b8688a")
    for y in (28, 44):
        for x in range(2, 58):
            dip = int(round(12 * max(0, 1 - ((x + 0.5 - 30) / 28) ** 2) ** 0.5))
            vat.p(ST[0] if 9 < x < 20 else ST[2] if x > 42 else ST[1], (x, y - 6 + dip), (x, y - 5 + dip), (x, y - 4 + dip))
    vat.r(27, 50, 7, 5, ST[0]).r(29, 55, 3, 5, ST[1]).ink()
    rack = Art(60, 64).box(2, 6, 56, 16, 39, W, WD)
    for i in range(5):
        for j in range(3):
            x, y = 5 + i * 10, 25 + j * 12
            rack.r(x, y, 9, 10, "#2c1a18")
            c = (("#4b6b4a", "#7f9f6a"), ("#7a2c38", "#b04444"), ("#4f7fa8", "#7fb0cf"))[(i * 2 + j) % 3]
            if (i + j * 3) % 7:
                rack.e(x + 4.5, y + 5.5, 3.6, 3.6, c[0]).e(x + 4, y + 5, 1.6, 1.6, c[1])
    rack.put(crate, 6, -4).put(candle, 32, 0).ink()
    return [f1, f2, f3, f4], [straw, puddle, grate, cork], tops, fronts, [candle, wine, skull], [barrel, crate, wheel, sack, urn, chest], [vat, rack]


# ---- Sewer
def sewer():
    a, d, l = "#8aa39d", "#718b87", "#99b1aa"
    f1 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19))
    f2 = tile(a, (d, 0, 9, 20, 1), (d, 0, 19, 20, 1), (d, 9, 0, 1, 9), (d, 15, 10, 1, 9), (l, 0, 0, 9, 1), (l, 0, 10, 15, 1))
    f3 = tile("#829b95", (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1)).p(d, (4, 14), (5, 13), (6, 13), (7, 12), (14, 4), (15, 5))
    f4 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19)).p("#6d9468", (2, 17), (3, 17), (3, 16), (16, 2), (17, 3), (17, 2), (4, 17))
    puddle = Art().e(10, 10, 7, 4, "#5f93a0").e(8, 9, 3, 1.2, "#93c3c8")
    slime = Art().e(9, 11, 5.5, 3, "#7fb35a").e(14, 8, 2, 1.4, "#7fb35a").e(7.6, 10, 2, 0.9, "#b4dc84")
    cover = Art().e(10, 10, 7, 6.4, "#5d706f").e(10, 9.6, 6, 5.4, "#7c918e").r(6, 7, 8, 1, "#5d706f").r(5, 9, 10, 1, "#5d706f").r(6, 12, 8, 1, "#5d706f")
    bone = Art().r(6, 10, 8, 2, CRM[0]).e(6, 9.6, 1.6, 1.6, CRM[0]).e(6, 12.4, 1.6, 1.6, CRM[0]).e(14, 9.6, 1.6, 1.6, CRM[0]).e(14, 12.4, 1.6, 1.6, CRM[0])
    B = ("#4c6a66", "#5b7b75", "#3a5452")
    tops = [bricks(B[0], B[1], B[2], 10, 2, 0), bricks(B[0], B[1], B[2], 10, 2, 1), bricks(B[0], B[1], B[2], 10, 2, 0).p("#7fb35a", (6, 4), (7, 4), (7, 5), (8, 4), (15, 14), (16, 14), (16, 15))]
    def face(shift):
        f = bricks("#6f8f7f", "#86a693", "#42605a", 10, 2, shift, FACE - 1)
        f.h = FACE
        return f.r(0, 8, 20, 1, "#42605a")
    fronts = [face(0), face(1).r(4, 0, 2, 5, "#7fb35a").r(6, 0, 1, 3, "#7fb35a").r(13, 0, 2, 7, "#7fb35a").p("#b4dc84", (4, 1), (13, 1)), face(0).e(10, 4.5, 4.6, 4.2, "#42605a").e(10, 4.5, 3.4, 3, INK).r(9, 6, 2, 3, "#7fb35a")]
    pipe = Art().r(2, 9, 16, 6, ST[1]).r(2, 9, 16, 2, ST[0]).r(2, 14, 16, 1, ST[2]).r(4, 8, 3, 8, ST[1]).r(4, 8, 1, 8, ST[0]).r(13, 8, 3, 8, ST[1]).r(13, 8, 1, 8, ST[0]).ink()
    fish = Art().e(9, 12, 5, 1, CRM[0]).r(5, 12, 10, 1, CRM[0]).r(7, 9, 1, 7, CRM[0]).r(9, 9, 1, 7, CRM[0]).r(11, 10, 1, 5, CRM[0]).e(4.5, 12.5, 2.6, 2.6, CRM[0]).p(INK, (4, 12)).r(15, 10, 2, 5, CRM[0]).ink()
    moss = Art().e(8, 13, 5, 2.6, "#578f4f").e(13, 12, 3.6, 2.4, "#578f4f").e(7, 12, 2.6, 1.2, "#8cc474").ink()
    can = Art(20, 24).cyl(10, 8, 6, 2.4, 12, ST, (ST[0], ST[2])).r(4, 12, 12, 6, RED[1]).r(5, 12, 3, 6, RED[0]).r(13, 12, 3, 6, RED[2]).r(7, 14, 6, 2, CRM[0]).ink()
    valve = Art(20, 24).cyl(10, 13, 5, 2, 7, TEA, (TEA[0], TEA[2])).r(9, 9, 2, 5, ST[1]).e(10, 8, 7, 4, RED[1]).e(10, 8, 5, 2.4, "#42605a").r(4, 7, 12, 2, RED[1]).r(9, 5, 2, 6, RED[1]).e(6, 6, 1.5, 0.9, RED[0]).ink()
    drum = Art(20, 24).cyl(10, 7, 7, 2.8, 13, ("#a8d06a", "#6f9c48", "#456a38"), ("#c8ea8c", "#4c7a3c")).r(3, 13, 14, 1, "#456a38").r(7, 15, 6, 4, INK).p("#ffe26d", (9, 16), (10, 16), (9, 17), (10, 17)).ink()
    bucket = Art(20, 24).cyl(10, 11, 6.5, 2.6, 8, BLU, (BLU[0], "#5f93a0")).e(9, 10.6, 2.4, 0.8, "#93c3c8").p(ST[1], (4, 9), (4, 8), (5, 7), (6, 6), (7, 5), (8, 5), (9, 5), (10, 5), (11, 5), (12, 5), (13, 6), (14, 7), (15, 8), (15, 9)).ink()
    boot = Art(20, 24).r(5, 6, 7, 12, "#6d5a8a").r(5, 6, 2, 12, "#8f7bb0").r(5, 5, 7, 2, "#a998c8").r(5, 16, 12, 4, "#6d5a8a").r(13, 15, 3, 2, "#6d5a8a").r(5, 20, 12, 1, "#3d3252").ink()
    stub = Art(20, 24).cyl(10, 8, 7, 3, 12, ("#c98a62", "#a0623f", "#6d3f2c"), ("#d9a27a", INK)).r(3, 11, 14, 2, "#6d3f2c").e(10, 9, 4, 1.6, "#2f4a3a").ink()
    pool = Art(60, 64).r(2, 8, 56, 54, B[1]).r(2, 53, 56, 9, B[0]).r(2, 8, 56, 1, "#86a693")
    for x in range(2, 58, 8):
        pool.r(x, 8, 1, 45, B[2]).r(x + 3, 53, 1, 9, B[2])
    pool.r(2, 53, 56, 1, B[2]).r(8, 14, 44, 33, INK).r(9, 16, 42, 30, "#4d8794").r(9, 16, 42, 4, "#38697a")
    for x, y, w in ((13, 25, 9), (34, 22, 11), (40, 38, 8), (14, 40, 7), (27, 43, 6)):
        pool.r(x, y, w, 1, "#93c3c8")
    duck = Art(24, 22).e(12, 14, 8, 5, "#ffd84a").e(9, 13, 3, 2, "#fff0a8").e(17, 8, 4.4, 4.4, "#ffd84a").r(20, 8, 3, 2, "#e8862e").p(INK, (17, 7), (18, 7)).r(5, 17, 14, 1, "#d09a24").ink()
    pool.put(duck, 18, 18).ink()
    tank = Art(60, 64).cyl(30, 20, 27, 11, 30, ("#a8b8a0", "#7c9484", "#4f6a62"), ("#bccab0", "#8fa594"))
    for y in (27, 47):
        for x in range(3, 57):
            dip = int(round(11 * max(0, 1 - ((x + 0.5 - 30) / 27) ** 2) ** 0.5))
            tank.p("#4f6a62", (x, y - 5 + dip))
            if x % 6 == 0:
                tank.p("#bccab0", (x, y - 3 + dip))
    tank.e(30, 19, 9, 4, RED[1]).e(30, 19, 6.4, 2.4, "#8fa594").r(22, 18, 16, 2, RED[1]).r(29, 16, 2, 7, RED[1])
    tank.e(30, 45, 7, 7, CRM[0]).e(30, 45, 6, 6, "#fffdf2").r(30, 41, 1, 5, RED[1]).r(30, 45, 4, 1, INK)
    tank.r(44, 40, 4, 16, "#7fb35a").r(48, 38, 3, 9, "#7fb35a").r(44, 40, 1, 12, "#b4dc84").ink()
    return [f1, f2, f3, f4], [puddle, slime, cover, bone], tops, fronts, [pipe, fish, moss], [can, valve, drum, bucket, boot, stub], [pool, tank]


# ---- Garden
def garden():
    a, d, l = "#a3bd78", "#8fac66", "#b3ca8a"
    def turf(*marks):
        g = tile(a)
        for x, y in marks:
            g.p(d, (x, y), (x + 2, y), (x + 1, y + 1), (x, y + 1)).p(l, (x + 1, y - 1))
        return g
    floors = [turf((4, 5), (13, 13)), turf((9, 9), (3, 15)), turf((14, 4), (6, 12)), turf((8, 3), (15, 11), (2, 9))]
    daisy = Art()
    for x, y in ((6, 7), (13, 12)):
        daisy.p("#ffffff", (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)).p("#f2c14a", (x, y))
    stones = Art().e(6, 8, 3.4, 2.6, "#8b9a86").e(6, 7.4, 2.6, 1.6, "#b3bfa8").e(13, 13, 4, 2.8, "#8b9a86").e(13, 12.4, 3, 1.8, "#b3bfa8")
    leaf = Art().p("#c96a3a", (6, 9), (7, 8), (7, 9), (8, 8), (8, 9)).p("#8a3d18", (9, 10)).p("#d8a04a", (13, 13), (14, 12), (14, 13), (12, 14))
    soil = Art().e(10, 11, 6, 3.4, "#9a7a56").e(10, 10.4, 4.6, 2.2, "#7d5f42").p("#578f4f", (10, 9), (9, 8), (11, 8), (10, 10))
    H = ("#4f8a4e", "#396f42", "#265236")
    def hedge(seed):
        t = Art().r(0, 0, 20, 20, H[1])
        n = seed
        for y in range(0, 20, 4):
            for x in range(0, 20, 5):
                n = (n * 73 + 41) % 251
                i, j = x + n % 3, y + n % 2
                t.p(H[0], (i, j), (i + 1, j), (i, j + 1)).p(H[2], ((i + 2) % 20, (j + 2) % 20), ((i + 3) % 20, (j + 2) % 20), ((i + 3) % 20, (j + 1) % 20))
        return t
    def side(seed, bloom=None):
        t = Art(SQ, FACE).r(0, 0, 20, FACE, H[2])
        n = seed
        for x in range(0, 20, 4):
            n = (n * 73 + 41) % 251
            t.p(H[1], (x + n % 3, 1 + n % 4), (x + 1 + n % 3, 1 + n % 4), (x + n % 3, 5), (x + 1, 4))
        t.r(0, 8, 20, 1, "#1b3a2a")
        for x, y in bloom or ():
            t.p("#f08aa0", (x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)).p("#ffd0d8", (x, y))
        return t
    rose = Art().e(7, 12, 3, 2.6, "#d8506c").e(13, 13, 2.6, 2.2, "#d8506c").p("#f8a8b8", (6, 11), (12, 12)).p(H[0], (10, 14), (4, 14), (10, 11)).ink()
    bird = Art().e(10, 12, 4.4, 3.4, BLU[1]).e(13, 9, 2.8, 2.6, BLU[1]).e(9.6, 13, 2.6, 1.6, BLU[0]).r(16, 9, 2, 1, "#e8862e").p(INK, (14, 8)).r(4, 11, 3, 2, BLU[2]).ink()
    berries = Art().e(6, 12, 2, 2, PUR[1]).e(10, 14, 2, 2, PUR[1]).e(13, 11, 2, 2, PUR[1]).p(PUR[0], (5, 11), (9, 13), (12, 10)).ink()
    pot = Art(20, 24).cyl(10, 14, 5.5, 2, 6, ("#d98a5c", "#b5623e", "#7f3f2c"), ("#d98a5c", "#5a3a2a")).r(9, 8, 2, 6, GRN[1]).p(GRN[1], (7, 11), (8, 12), (12, 11), (11, 12)).e(10, 6, 4, 4, "#f08aa0").e(10, 6, 1.6, 1.6, "#f2c14a").p("#ffd0d8", (8, 4), (7, 5)).ink()
    shroom = Art(20, 24).r(7, 12, 6, 8, CRM[0]).r(11, 12, 2, 8, CRM[2]).e(10, 10, 8, 5.4, RED[1]).e(7, 8, 3, 2, RED[0]).e(12, 8, 1.6, 1.3, "#ffffff").e(6.5, 11.6, 1.4, 1.1, "#ffffff").e(14.6, 12, 1.4, 1.1, "#ffffff").r(5, 14, 10, 1, RED[2]).ink()
    stump = Art(20, 24).cyl(10, 11, 7.5, 3.4, 8, W, (WD[1], "#dcb482")).e(10, 11, 4, 1.8, W[0]).e(10, 11, 2, 0.8, "#dcb482").p(GRN[1], (3, 19), (4, 20), (16, 19)).ink()
    gnome = Art(20, 24).r(6, 14, 8, 6, BLU[1]).r(12, 14, 2, 6, BLU[2]).e(10, 12, 4, 3, "#f4cca5").r(6, 13, 8, 3, "#ffffff").r(8, 16, 4, 2, "#ffffff").r(6, 9, 8, 2, RED[1]).r(7, 7, 6, 2, RED[1]).r(8, 5, 4, 2, RED[1]).r(9, 3, 2, 2, RED[1]).r(8, 6, 1, 3, RED[0]).p(INK, (8, 11), (11, 11)).r(5, 20, 4, 1, INK).r(11, 20, 4, 1, INK).ink()
    canw = Art(20, 24).cyl(9, 11, 5, 2, 8, TEA, (TEA[0], TEA[2])).p(TEA[1], (14, 15), (15, 14), (15, 13), (16, 12), (17, 11), (14, 14), (16, 13)).r(16, 9, 3, 2, TEA[0]).p(TEA[2], (5, 8), (6, 7), (7, 6), (8, 6), (9, 6), (10, 6), (11, 7), (12, 8)).ink()
    melon = Art(20, 24).e(10, 14.5, 8, 6.5, GRN[1]).r(5, 10, 1, 9, GRN[2]).r(9, 8, 2, 13, GRN[2]).r(14, 10, 1, 9, GRN[2]).e(7, 11, 1.4, 2, GRN[0]).r(10, 5, 1, 3, WD[1]).p(WD[1], (11, 5)).ink()
    fountain = Art(60, 64).cyl(30, 28, 28, 15, 16, ST, (ST[0], ST[1])).e(30, 28, 24, 12, "#4d8794").e(30, 29, 23, 11, "#69a8b4")
    for x, y, w in ((12, 26, 7), (39, 24, 9), (17, 34, 8), (36, 35, 7)):
        fountain.r(x, y, w, 1, "#c2e4e6")
    fountain.put(Art(28, 34).cyl(14, 18, 4, 2, 11, ST, (ST[0], ST[1])).cyl(14, 13, 12, 5, 3, ST, (ST[0], "#69a8b4")).e(11, 12, 5, 1.4, "#c2e4e6").r(13, 3, 2, 9, "#c2e4e6").p("#c2e4e6", (11, 4), (10, 5), (9, 7), (16, 4), (17, 5), (18, 7), (9, 8), (18, 8)).ink("#3a3644"), 16, 2).ink()
    patch = Art(60, 64).box(2, 8, 56, 45, 8, W, W).r(6, 12, 48, 37, "#6b4a34")
    for j in range(3):
        patch.r(6, 21 + j * 12, 48, 2, "#523626")
        for i in range(4):
            x, y = 12 + i * 12, 17 + j * 12
            if j == 1:
                patch.put(Art(14, 14).e(7, 7, 5.4, 5, GRN[1]).e(6, 6, 3.4, 3, GRN[0]).e(7, 7.4, 1.6, 1.4, "#c4e6a0").ink(H[2]), x - 7, y - 6)
            else:
                c = ("#e8862e", "#f0b070") if j == 0 else ("#d8506c", "#f8a8b8")
                patch.put(Art(14, 14).r(5, 7, 4, 4, c[0]).r(5, 7, 1, 3, c[1]).p(GRN[0], (4, 3), (5, 4), (6, 5), (7, 3), (7, 4), (7, 5), (8, 5), (9, 4), (10, 3)).p(GRN[1], (6, 6), (7, 6)).ink("#3a241a"), x - 7, y - 6)
    patch.ink()
    return floors, [daisy, stones, leaf, soil], [hedge(7), hedge(90), hedge(33)], [side(5), side(80), side(5, ((4, 2), (13, 4)))], [rose, bird, berries], [pot, shroom, stump, gnome, canw, melon], [fountain, patch]


# ---- Toy room
def toys():
    a, d, l = "#c0a0a6", "#ad8d95", "#ceb1b5"
    def rug(*pts):
        t = tile(a)
        for x, y in pts:
            t.p(l, (x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)).p(d, (x, y))
        return t
    floors = [rug((5, 5), (15, 15)), rug((15, 5), (5, 15)), rug((5, 5), (15, 15), (10, 10)), rug((10, 10))]
    marbles = Art().e(6, 8, 2, 2, BLU[1]).e(13, 13, 2, 2, GRN[1]).p("#ffffff", (5, 7), (12, 12))
    star = Art().p("#f2e0a0", (10, 6), (10, 7), (9, 8), (10, 8), (11, 8), (6, 9), (7, 9), (8, 9), (9, 9), (10, 9), (11, 9), (12, 9), (13, 9), (14, 9), (8, 10), (9, 10), (10, 10), (11, 10), (12, 10), (8, 11), (9, 11), (11, 11), (12, 11), (7, 12), (8, 12), (12, 12), (13, 12))
    track = Art().r(0, 7, 20, 1, "#7a6470").r(0, 12, 20, 1, "#7a6470")
    for x in (2, 7, 12, 17):
        track.r(x, 6, 2, 8, "#94707a")
    chalk = Art().p("#f4ecec", (5, 6), (6, 7), (7, 8), (8, 9), (9, 10), (10, 9), (11, 8), (12, 7), (13, 6)).p("#f4ecec", (6, 13), (8, 14), (10, 14), (12, 13))
    N = ("#5c6ca0", "#46548a", "#343f6b")
    def top(s):
        t = tile(N[1], (N[0], 0, 0, 20, 1), (N[2], 0, 19, 20, 1), (N[2], 9, 0, 1, 20), (N[0], 10, 0, 1, 20))
        for x, y in ((4, 5), (14, 5), (4, 14), (14, 14)):
            t.e(x + 0.5, y + 0.5, 2.6, 2.6, N[2]).e(x + 0.3, y, 2.4, 2.2, N[0])
        return t
    def face(cs):
        f = Art(SQ, FACE)
        for i, c in enumerate(cs):
            f.r(i * 10, 0, 10, FACE, c[1]).r(i * 10, 1, 9, 1, c[0]).r(i * 10 + 9, 0, 1, FACE, c[2]).r(i * 10, 8, 10, 1, c[2]).r(i * 10 + 3, 3, 4, 3, c[0])
        return f.r(0, 0, 20, 1, N[2])
    Y = ("#f0cc7a", "#cf9c48", "#8f6630")
    book = Art().r(3, 13, 14, 3, RED[1]).r(4, 14, 13, 1, CRM[0]).r(5, 9, 12, 3, GRN[1]).r(5, 10, 11, 1, CRM[0]).r(3, 12, 14, 1, RED[0]).ink()
    ted = Art().e(10, 12, 4.4, 4, W[1]).e(6.4, 8.6, 1.8, 1.8, W[1]).e(13.6, 8.6, 1.8, 1.8, W[1]).e(10, 13.4, 2.2, 1.6, "#e0bc88").p(INK, (8, 11), (12, 11), (10, 13)).ink()
    plane = Art().r(3, 11, 14, 3, RED[1]).r(3, 11, 14, 1, RED[0]).r(8, 8, 3, 9, CRM[1]).r(3, 8, 2, 3, RED[1]).r(17, 9, 1, 7, ST[0]).ink()
    yarn = Art(20, 24).e(10, 14, 7.4, 7, "#d8608a").e(8, 11.6, 3, 2.4, "#f0a0bc").p("#93365c", *[(4 + i, 11 + i // 2) for i in range(12)]).p("#93365c", *[(5 + i, 17 - i // 2) for i in range(11)]).p("#93365c", *[(8 + i // 3, 8 + i) for i in range(12)]).r(15, 20, 4, 1, "#d8608a").ink()
    block = Art(20, 24).box(2, 7, 16, 5, 9, Y, Y).r(5, 14, 10, 6, CRM[0]).r(9, 14, 2, 1, RED[1]).r(8, 15, 1, 2, RED[1]).r(11, 15, 1, 2, RED[1]).r(7, 17, 6, 1, RED[1]).r(7, 18, 1, 2, RED[1]).r(12, 18, 1, 2, RED[1]).ink()
    robot = Art(20, 24).r(5, 6, 10, 6, ST[0]).r(13, 6, 2, 6, ST[1]).r(7, 8, 2, 2, TEA[2]).r(11, 8, 2, 2, TEA[2]).r(9, 3, 2, 3, RED[1]).r(4, 13, 12, 6, ST[1]).r(4, 13, 3, 6, ST[0]).r(8, 15, 4, 2, RED[1]).r(2, 13, 2, 5, ST[2]).r(16, 13, 2, 5, ST[2]).r(5, 19, 4, 2, ST[2]).r(11, 19, 4, 2, ST[2]).ink()
    ball = Art(20, 24).e(10, 14, 7.4, 7.2, CRM[0]).ink()
    for (x, y) in list(ball.px):
        if ball.px[x, y] == INK:
            continue
        t = (x - 10) + (y - 14) * 0.5
        ball.px[x, y] = RED[1] if -9 < t < -3 else BLU[1] if t > 4 else CRM[0]
    ball.e(7, 10, 2, 1.4, "#ffffff")
    drumlet = Art(20, 24).cyl(10, 9, 7, 2.8, 9, RED, (CRM[1], CRM[0])).r(3, 10, 1, 9, Y[0]).p(Y[0], *[(3 + i, 13 + abs(4 - i % 8)) for i in range(14)]).ink()
    rocket = Art(20, 24).r(7, 9, 6, 10, CRM[0]).r(11, 9, 2, 10, CRM[2]).r(8, 6, 4, 3, RED[1]).r(9, 4, 2, 2, RED[1]).e(10, 12, 2, 2, BLU[1]).r(4, 15, 3, 5, RED[1]).r(13, 15, 3, 5, RED[2]).r(8, 19, 4, 2, "#ffb122").ink()
    castle = Art(60, 64).box(6, 20, 48, 14, 27, PUR, PUR)
    for x in range(8, 52, 8):
        castle.box(x, 16, 5, 3, 4, PUR, PUR)
    castle.r(24, 45, 12, 16, WD[1]).e(30, 45, 6, 5, WD[1]).r(29, 41, 1, 20, WD[2]).r(16, 42, 4, 7, INK).r(40, 42, 4, 7, INK)
    for x in (3, 43):
        castle.put(Art(16, 60).cyl(7, 20, 6.5, 2.6, 36, PUR, (PUR[0], PUR[2])).r(5, 32, 3, 6, INK).p(RED[1], *[(7 + s * i // 2, 4 + j) for j in range(14) for i in range(j + 1) for s in (-1, 1)]).p(RED[0], *[(6 - j // 3, 6 + j) for j in range(11)]).ink(), x, 3)
    castle.ink()
    bed = Art(60, 64).r(4, 6, 52, 10, W[1]).r(4, 6, 52, 2, W[0]).r(4, 16, 52, 37, CRM[0]).r(4, 53, 52, 9, W[1]).r(4, 53, 52, 1, WD[1]).r(4, 61, 52, 1, WD[1])
    bed.r(10, 14, 17, 10, "#ffffff").r(33, 14, 17, 10, "#ffffff").r(10, 23, 17, 1, CRM[2]).r(33, 23, 17, 1, CRM[2]).r(4, 28, 52, 27, BLU[1]).r(4, 28, 52, 4, BLU[0])
    for i in range(6):
        for j in range(3):
            bed.put(Art(5, 5).p(CRM[0], (2, 0), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (2, 4)), 7 + i * 9 - (j % 2) * 3, 34 + j * 7)
    bed.put(ted, 20, 10).ink()
    return floors, [marbles, star, track, chalk], [top(0), top(1), top(2)], [face((RED, GRN)), face((Y, BLU)), face((TEA, PUR))], [book, ted, plane], [yarn, block, robot, ball, drumlet, rocket], [castle, bed]


# ---- Back street
def street():
    a, d, l = "#8f929c", "#7b7e8a", "#9da0a9"
    f1 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19))
    f2 = tile("#888b96", (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19)).p(d, (6, 5), (13, 9), (9, 14))
    f3 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1)).p("#6c6f7c", (3, 4), (4, 5), (5, 5), (6, 6), (6, 7), (7, 8), (8, 8), (9, 9), (9, 10))
    f4 = tile(a, (d, 0, 19, 20, 1), (d, 19, 0, 1, 20), (l, 0, 0, 19, 1), (l, 0, 0, 1, 19)).p("#578f4f", (18, 16), (17, 17), (18, 17), (16, 18), (18, 18))
    man = Art().e(10, 10, 7.4, 6.6, "#5a5d6a").e(10, 9.6, 6.2, 5.4, "#747785").r(6, 7, 8, 1, "#5a5d6a").r(5, 9, 10, 1, "#5a5d6a").r(5, 11, 10, 1, "#5a5d6a").r(7, 13, 6, 1, "#5a5d6a")
    paper = Art().r(5, 6, 9, 8, "#e8e4da").r(6, 7, 7, 1, "#8f929c").r(6, 9, 3, 3, "#b5b2ac").r(10, 9, 3, 1, "#b5b2ac").r(10, 11, 3, 1, "#b5b2ac")
    puddle = Art().e(10, 11, 6.4, 3.6, "#6884a0").e(8, 10, 2.6, 1, "#a8c2d6")
    arrow = Art().r(9, 6, 2, 9, "#d8d6d0").r(7, 8, 6, 1, "#d8d6d0").r(8, 7, 4, 1, "#d8d6d0").r(9, 5, 2, 1, "#d8d6d0")
    tops = [tile("#5b4450", ("#6c5360", 0, 0, 20, 1), ("#493541", 0, 19, 20, 1), ("#493541", s, 0, 1, 20), ("#6c5360", s + 1, 0, 1, 20)) for s in (0, 10)] + [tile("#5b4450", ("#6c5360", 0, 0, 20, 1), ("#493541", 0, 19, 20, 1)).p("#493541", (5, 6), (6, 6), (12, 13), (13, 12), (14, 4))]
    def face(shift):
        f = bricks("#a35450", "#bf6e62", "#66323a", 10, 2, shift, FACE - 1)
        f.h = FACE
        return f.r(0, 8, 20, 1, "#66323a")
    fronts = [face(0), face(1), face(0).r(5, 1, 10, 7, INK).r(6, 2, 8, 5, "#ffd98a").r(9, 2, 1, 5, INK).r(6, 4, 8, 1, INK)]
    vent = Art().box(4, 6, 12, 4, 6, ST, ST).r(6, 12, 8, 1, INK).r(6, 14, 8, 1, INK).ink()
    dish = Art().e(9, 10, 5, 5, ST[0]).e(10, 11, 3.6, 3.6, ST[1]).r(12, 7, 3, 1, ST[2]).r(8, 15, 3, 2, ST[2]).ink()
    pigeon = Art().e(9, 12, 4.6, 3.2, "#8a8fa8").e(13.4, 9, 2.4, 2.4, "#6a7a8a").r(16, 9, 1, 1, "#e8862e").p("#ffffff", (14, 8)).r(3, 11, 3, 2, "#5f6480").r(12, 11, 2, 1, "#5f9c80").r(8, 15, 1, 2, RED[1]).r(11, 15, 1, 2, RED[1]).ink()
    can = Art(20, 24).cyl(10, 9, 6.5, 2.6, 11, ST, (ST[0], ST[1])).e(10, 8, 7, 2.8, ST[1]).e(8.4, 7.4, 3.4, 1.2, ST[0]).r(8, 5, 4, 1, ST[2])
    for x in (6, 10, 14):
        can.r(x, 13, 1, 7, ST[2])
    can.ink()
    cone = Art(20, 24).r(3, 18, 14, 3, "#c4562a")
    for i in range(12):
        w = 2 + i * 8 // 12
        cone.r(10 - w // 2 - w % 2, 6 + i, w + w % 2, 1, "#ffffff" if i in (4, 5, 8, 9) else "#ea7034")
    cone.r(3, 18, 14, 1, "#ea7034").ink()
    hydrant = Art(20, 24).r(6, 9, 8, 10, RED[1]).r(6, 9, 2, 10, RED[0]).r(12, 9, 2, 10, RED[2]).e(10, 8.6, 4, 3.4, RED[1]).r(9, 4, 2, 2, ST[0]).r(3, 12, 3, 3, ST[1]).r(14, 12, 3, 3, ST[1]).e(10, 13.4, 2, 2, ST[0]).r(5, 19, 10, 2, RED[2]).ink()
    tyre = Art(20, 24).cyl(10, 15, 8, 4, 4, ("#5a5866", "#3f3d4a", "#2a2833"), ("#5a5866", "#3f3d4a")).cyl(10, 11, 8, 4, 3, ("#5a5866", "#3f3d4a", "#2a2833"), ("#6c6a78", "#4c4a58")).e(10, 11, 4, 1.8, INK).ink()
    bags = Art(20, 24).e(7, 16, 5.4, 5, "#4a5a52").e(14, 16.6, 4.4, 4.4, "#3a4842").e(10.6, 11, 4.4, 4.4, "#5a6c62").r(9, 5, 3, 3, "#5a6c62").r(8, 7, 5, 1, "#e6d3a8").e(5.6, 14, 1.6, 1.4, "#7a8e82").e(9.4, 9.8, 1.4, 1.2, "#7a8e82").ink()
    post = Art(20, 24).r(5, 8, 10, 12, BLU[1]).r(5, 8, 2, 12, BLU[0]).r(13, 8, 2, 12, BLU[2]).e(10, 8, 5, 3.6, BLU[1]).e(8.4, 6.8, 2.4, 1.2, BLU[0]).r(7, 10, 6, 1, INK).r(8, 13, 4, 3, CRM[0]).r(6, 20, 2, 1, BLU[2]).r(12, 20, 2, 1, BLU[2]).ink()
    van = Art(60, 64).e(12, 58, 6, 4.6, INK).e(48, 58, 6, 4.6, INK).box(3, 8, 54, 30, 21, TEA, TEA).r(7, 11, 46, 24, "#6fb8aa").r(9, 13, 42, 1, TEA[0])
    for y in (18, 24, 30):
        van.r(9, y, 42, 1, TEA[1])
    van.r(7, 40, 46, 9, INK).r(8, 41, 44, 7, "#a8d4e6").r(12, 41, 4, 7, "#d6eef6").r(18, 41, 2, 7, "#d6eef6").r(29, 40, 2, 9, INK)
    van.r(3, 50, 54, 2, CRM[0]).r(6, 53, 7, 4, "#ffe9a0").r(47, 53, 7, 4, "#ffe9a0").r(22, 53, 16, 4, INK).r(24, 54, 12, 1, ST[1]).r(3, 58, 54, 2, ST[1]).ink()
    skip = Art(60, 64).box(3, 18, 54, 16, 26, GRN, GRN).r(6, 21, 48, 12, "#22302a")
    skip.put(bags, 7, 7).put(Art(22, 20).r(2, 5, 17, 12, "#c49a68").r(2, 5, 17, 3, "#e0bc88").r(9, 5, 3, 12, "#e6d3a8").ink(), 21, 10).put(fish_bone(), 38, 14)
    skip.r(3, 33, 54, 3, GRN[0]).r(3, 36, 54, 1, GRN[2])
    for x in (11, 22, 37, 48):
        skip.r(x, 38, 2, 20, GRN[2]).r(x + 2, 38, 1, 20, GRN[0])
    skip.r(26, 42, 9, 9, CRM[0]).p(GRN[1], (30, 44), (29, 45), (31, 45), (28, 47), (32, 47), (29, 49), (30, 49), (31, 49)).r(8, 59, 6, 3, INK).r(46, 59, 6, 3, INK).ink()
    return [f1, f2, f3, f4], [man, paper, puddle, arrow], tops, fronts, [vent, dish, pigeon], [can, cone, hydrant, tyre, bags, post], [van, skip]


def fish_bone():
    return Art(18, 14).r(4, 7, 10, 1, CRM[0]).r(6, 4, 1, 7, CRM[0]).r(9, 4, 1, 7, CRM[0]).r(12, 5, 1, 5, CRM[0]).e(3.6, 7.5, 2.4, 2.4, CRM[0]).p(INK, (3, 7)).r(14, 5, 2, 5, CRM[0]).ink()


# Each setting is a block 340 by 108: small pieces, then props, then landmarks.
BLOCK = 108
settings = [kitchen, cellar, sewer, garden, toys, street]
sheet = Image.new("RGBA", (17 * SQ, BLOCK * len(settings)))
for n, make in enumerate(settings):
    floors, details, tops, fronts, toppers, props, landmarks = make()
    row = [*floors, *details, *tops, *fronts, *toppers]
    assert len(row) == 17 and len(props) == 6 and len(landmarks) == 2
    places = [(a, i * SQ, 0) for i, a in enumerate(row)] + [(a, i * SQ, 20) for i, a in enumerate(props)] + [(a, i * 60, 44) for i, a in enumerate(landmarks)]
    for a, x, y in places:
        for (i, j), c in a.px.items():
            sheet.putpixel((x + i, n * BLOCK + y + j), tuple(int(c[k : k + 2], 16) for k in (1, 3, 5)) + (255,))
sheet.save(OUT, optimize=True)
print(OUT.name, sheet.size, OUT.stat().st_size, "bytes")
