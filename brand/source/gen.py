"""Generate A.T. 3D Earth logo directions as outlined SVG."""
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
FONTS = {k: TTFont(os.path.join(HERE, "fonts", k + ".ttf")) for k in
         ["corm500", "corm600", "cormi500", "hank500", "hank400"]}


def text_path(text, font, size, x=0, y=0, track=0.0, anchor="start"):
    """Outline text. y is the baseline. track is in em. Returns (d, width)."""
    f = FONTS[font]
    upm = f["head"].unitsPerEm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    hmtx = f["hmtx"]
    s = size / upm
    names = [cmap[ord(c)] for c in text]
    adv = [hmtx[n][0] * s for n in names]
    width = sum(adv) + track * size * (len(text) - 1)
    if anchor == "middle":
        x -= width / 2
    elif anchor == "end":
        x -= width
    pen = SVGPathPen(gs)
    cx = x
    for n, a in zip(names, adv):
        tp = TransformPen(pen, (s, 0, 0, -s, cx, y))
        gs[n].draw(tp)
        cx += a + track * size
    return pen.getCommands(), width


def ring_text(text, font, size, cx, cy, r, track=0.0, start_deg=-90):
    """Text set around a circle (clockwise, upright on top). Returns d."""
    f = FONTS[font]
    upm = f["head"].unitsPerEm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    s = size / upm
    pen = SVGPathPen(gs)
    total = sum(f["hmtx"][cmap[ord(c)]][0] * s + track * size for c in text)
    ang = math.radians(start_deg) - (total / r) / 2
    for c in text:
        n = cmap[ord(c)]
        a = f["hmtx"][n][0] * s
        mid = ang + (a / 2) / r
        px, py = cx + r * math.cos(mid), cy + r * math.sin(mid)
        rot = mid + math.pi / 2
        co, si = math.cos(rot), math.sin(rot)
        # glyph local: x in [-a/2, a/2], baseline at 0, y up -> svg
        # matrix = T(px,py) R(rot) T(-a/2,0) S(s,-s)
        tx = px + co * (-a / 2)
        ty = py + si * (-a / 2)
        m = (s * co, s * si, s * si, -s * co, tx, ty)
        gs[n].draw(TransformPen(pen, m))
        ang += (a + track * size) / r
    return pen.getCommands()


def ring_full(text, font, size, cx, cy, r):
    """Ring text spread evenly around the whole circle."""
    f = FONTS[font]; s = size / f["head"].unitsPerEm; cmap = f.getBestCmap()
    raw = sum(f["hmtx"][cmap[ord(ch)]][0] * s for ch in text)
    track = (2 * math.pi * r - raw) / len(text) / size
    return ring_text(text, font, size, cx, cy, r, track=track, start_deg=-90 + math.degrees((track * size / 2) / r))


def layers(shape, pitch, bead, y0=None, y1=None, wobble=0.0):
    """Slice a shape into horizontal printed beads (round-capped lines)."""
    minx, miny, maxx, maxy = shape.bounds
    y0 = miny + bead / 2 if y0 is None else y0
    segs = []
    y = y0
    i = 0
    while y <= maxy - bead / 2 + 1e-6:
        ln = LineString([(minx - 5, y), (maxx + 5, y)])
        inter = shape.intersection(ln)
        geoms = getattr(inter, "geoms", [inter])
        for g in geoms:
            if g.is_empty or g.length < 0.01:
                continue
            (xa, _), (xb, _) = g.coords[0], g.coords[-1]
            xa, xb = min(xa, xb), max(xa, xb)
            xa += bead / 2
            xb -= bead / 2
            if xb < xa:
                xa = xb = (xa + xb) / 2
            segs.append((xa, y, xb))
        y += pitch
        i += 1
    return segs


def segs_to_d(segs):
    return " ".join(f"M{a:.2f} {y:.2f}H{b:.2f}" for a, y, b in segs)


# ---------------------------------------------------------------- marks

def mark_layers():
    """A and T joined: the T's bar grows out of the A's apex. Printed in beads."""
    w = 13.0
    def bar(p, q, cap=2):
        return LineString([p, q]).buffer(w / 2, cap_style=cap, join_style=2)
    A = unary_union([
        bar((34, -10), (2, 110)),
        bar((34, -10), (66, 110)),
        LineString([(14, 70), (54, 70)]).buffer(w / 2 * 0.85, cap_style=2),
    ])
    T = unary_union([
        box(26, 0, 104, w),
        box(84 - w / 2, 0, 84 + w / 2, 100),
    ])
    shape = unary_union([A, T]).intersection(box(-10, 0, 120, 100))
    pitch, bead = 100 / 20, 3.3
    segs = layers(shape, pitch, bead, y0=pitch / 2)
    vb = shape.bounds
    return segs_to_d(segs), bead, (vb[0] - bead / 2, 0, vb[2] - vb[0] + bead, 100)


def mark_vault():
    """A catenary vault, the strongest shape for an earth arch, built in layers."""
    def cat(span, height, n=200):
        a = solve_a(span / 2, height)
        pts = []
        for i in range(n + 1):
            x = -span / 2 + span * i / n
            y = height - a * (math.cosh(x / a) - 1)
            pts.append((x, y))
        return pts
    outer = cat(92, 100)
    inner = cat(54, 60)
    o = Polygon(outer + [(46, 0), (-46, 0)])
    i_ = Polygon(inner + [(26, -1), (-26, -1)])
    shape = o.difference(i_)
    pitch, bead = 100 / 22, 3.0
    segs = layers(shape, pitch, bead, y0=pitch / 2)
    # flip y (svg down)
    segs = [(a + 50, 100 - y, b + 50) for a, y, b in segs]
    return segs_to_d(segs), bead, (2 - bead / 2, 0, 96 + bead, 100)


def solve_a(half, h):
    lo, hi = 0.5, 1000.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if mid * (math.cosh(half / mid) - 1) > h:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def mark_seal():
    """A potter's chop: the mark pressed into the foot of every piece."""
    c = 50
    parts = []
    letters, _ = text_path("A.T.", "corm600", 30, c, 59.5, track=-0.01, anchor="middle")
    ring = ring_full("3D EARTH \u00b7 CERAMIC \u00b7 ARCHITECTURE \u00b7 ", "hank500", 6.0, c, c, 37.4)
    return letters, ring


# ------------------------------------------------------------- lockups

def wordmark(x, y, size, anchor="start", sub_track=0.42, sub_scale=0.205):
    at, wat = text_path("A.T.", "corm500", size, x, y, track=0.0, anchor=anchor)
    sub_size = size * sub_scale
    sub, wsub = text_path("3D EARTH", "hank500", sub_size, x, 0, track=sub_track,
                          anchor=anchor)
    return at, wat, sub, wsub, sub_size


def svg(w, h, body, bg=None):
    rect = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}">'
            f"{rect}{body}</svg>")


def build(ink):
    res = {}
    # 1 layers
    d, bead, vb = mark_layers()
    res["layers_mark"] = svg(vb[2], vb[3],
        f'<g transform="translate({-vb[0]:.2f} 0)"><path d="{d}" fill="none" stroke="{ink}" '
        f'stroke-width="{bead}" stroke-linecap="round"/></g>')
    # 2 vault
    d2, bead2, vb2 = mark_vault()
    res["vault_mark"] = svg(vb2[2], vb2[3],
        f'<g transform="translate({-vb2[0]:.2f} 0)"><path d="{d2}" fill="none" stroke="{ink}" '
        f'stroke-width="{bead2}" stroke-linecap="round"/></g>')
    # 3 seal
    letters, ring = mark_seal()
    res["seal_mark"] = svg(100, 100,
        f'<circle cx="50" cy="50" r="48" fill="none" stroke="{ink}" stroke-width="2.2"/>'
        f'<circle cx="50" cy="50" r="32" fill="none" stroke="{ink}" stroke-width="0.7"/>'
        f'<path d="{ring}" fill="{ink}"/><path d="{letters}" fill="{ink}"/>')
    # wordmark alone
    at, wat, sub, wsub, ss = wordmark(0, 60, 80)
    W = max(wat, wsub)
    res["wordmark"] = svg(W, 92,
        f'<path d="{at}" fill="{ink}"/>'
        f'<path d="{sub}" fill="{ink}" transform="translate({(wat - wsub) / 2 if wat > wsub else 0:.2f} 86)"/>')
    # horizontal lockups: mark (100 tall) + wordmark
    for key, mk in (("layers", res["layers_mark"]), ("vault", res["vault_mark"]),
                    ("seal", res["seal_mark"])):
        inner = mk.split(">", 1)[1].rsplit("</svg>", 1)[0]
        mvb = [float(v) for v in mk.split('viewBox="')[1].split('"')[0].split()]
        mw = mvb[2]
        gap = 30
        at, wat, sub, wsub, ss = wordmark(0, 0, 74)
        tx = mw + gap
        body = (f"{inner}<g transform='translate({tx:.2f} 0)'>"
                f'<path d="{at}" fill="{ink}" transform="translate(0 58)"/>'
                f'<line x1="2" y1="72" x2="{wat - 2:.2f}" y2="72" stroke="{ink}" stroke-width="0.8" opacity=".55"/>'
                f'<path d="{text_path("3D EARTH", "hank500", 13.2, 0, 0, track=(wat - 4 - 0) / 13.2 / 7 * 0 + 0.0, anchor="start")[0]}" '
                f'fill="none"/></g>')
        # justify sub under A.T.
        sub_size = 12.6
        _, raw = text_path("3D EARTH", "hank500", sub_size, 0, 0)
        trk = (wat - 6 - raw) / sub_size / 7
        sub_d, _ = text_path("3D EARTH", "hank500", sub_size, 3, 0, track=trk)
        body += f"<g transform='translate({tx:.2f} 96)'><path d=\"{sub_d}\" fill=\"{ink}\"/></g>"
        res[f"{key}_lockup"] = svg(tx + wat, 100, body)
    return res


if __name__ == "__main__":
    for theme, ink in (("dark", "#ebe5da"), ("light", "#16140f")):
        for k, v in build(ink).items():
            open(os.path.join(OUT, f"{k}_{theme}.svg"), "w").write(v)
    print(sorted(os.listdir(OUT)))
