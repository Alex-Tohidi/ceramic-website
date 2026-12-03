"""Business card front/back (90 x 55 mm) for each logo direction."""
import os, re, json
import gen
from gen import text_path

W, H = 90.0, 55.0
DARK, BONE = "#12110f", "#e9e3d8"
INK_D, INK_L, MUTED_L, MUTED_D = "#ebe5da", "#16140f", "#6d665b", "#8d877c"


def split(svg):
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    inner = svg.split(">", 1)[1].rsplit("</svg>", 1)[0]
    return vb, inner


def place(svg, x, y, h):
    vb, inner = split(svg)
    s = h / vb[3]
    return f'<g transform="translate({x:.3f} {y:.3f}) scale({s:.5f}) translate({-vb[0]:.3f} {-vb[1]:.3f})">{inner}</g>', vb[2] * s


def wordmark_block(x, y, size, ink, anchor="end"):
    """A.T. over a justified 3D EARTH. (x, y) = right edge / A.T. baseline."""
    _, wat = text_path("A.T.", "corm500", size, 0, 0)
    x0 = x - wat if anchor == "end" else x
    at, _ = text_path("A.T.", "corm500", size, x0, y)
    sub = size * 0.17
    _, raw = text_path("3D EARTH", "hank500", sub, 0, 0)
    trk = (wat - sub * 0.5 - raw) / sub / 7
    sd, _ = text_path("3D EARTH", "hank500", sub, x0 + sub * 0.25, y + size * 0.33, track=trk)
    return f'<path d="{at}" fill="{ink}"/><path d="{sd}" fill="{ink}"/>'


BLEED = 0.0


def card(body, bg):
    b = BLEED
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-b} {-b} {W + 2 * b} {H + 2 * b}" '
            f'width="{W + 2 * b}mm" height="{H + 2 * b}mm">'
            f'<rect x="{-b}" y="{-b}" width="{W + 2 * b}" height="{H + 2 * b}" fill="{bg}"/>{body}</svg>')


def front(key, marks):
    m = marks
    if key == "vault":
        # the vault stands on the bottom edge of the card, like a building on its ground
        g, mw = place(m["vault_mark"], 9, 19, 37.2)
        body = g
    elif key == "layers":
        g, mw = place(m["layers_mark"], 9, 21.5, 26)
        body = g
    elif key == "seal":
        g, mw = place(m["seal_mark"], 8, 21, 27)
        body = g
    else:
        body = ""
    tag, _ = text_path("DESIGN · BUILD · SUSTAIN", "hank500", 1.45, 82, 47.6, track=0.24, anchor="end")
    if key == "wordmark":
        body += wordmark_block(8, 33, 15, INK_D, anchor="start")
        tag, _ = text_path("DESIGN · BUILD · SUSTAIN", "hank500", 1.45, 8, 47.6, track=0.24)
    else:
        body += wordmark_block(82, 17, 9.5, INK_D)
    body += f'<path d="{tag}" fill="{MUTED_D}"/>'
    return card(body, DARK)


def back(key, marks, web="your-domain.com.au"):
    b = []
    name, _ = text_path("Alexander Tohidi", "corm500", 6.4, 8, 15.2)
    b.append(f'<path d="{name}" fill="{INK_L}"/>')
    for i, line in enumerate(["CERAMIC 3D PRINTING SCULPTOR", "EARTHEN ARCHITECTURE"]):
        d, _ = text_path(line, "hank500", 1.6, 8.2, 20.6 + i * 2.9, track=0.2)
        b.append(f'<path d="{d}" fill="{MUTED_L}"/>')
    b.append(f'<line x1="8" y1="28.2" x2="82" y2="28.2" stroke="{INK_L}" stroke-width="0.12" opacity=".45"/>')
    rows = [("PHONE", "+61 434 990 931"), ("EMAIL", "alex.tohidi@outlook.com"),
            ("INSTAGRAM", "@alexandertohid"), ("WEB", web), ("STUDIO", "Sydney, Australia")]
    for i, (lab, val) in enumerate(rows):
        y = 33.6 + i * 4.25
        ld, _ = text_path(lab, "hank500", 1.3, 8.2, y, track=0.22)
        vd, _ = text_path(val, "hank400", 2.15, 25, y)
        b.append(f'<path d="{ld}" fill="{MUTED_L}"/><path d="{vd}" fill="{INK_L}"/>')
    lm = gen.build(INK_L)
    small = {"vault": ("vault_mark", 11), "layers": ("layers_mark", 9),
             "seal": ("seal_mark", 12), "wordmark": ("wordmark", 7.5)}[key]
    svg = lm[small[0]]
    vb, _ = split(svg)
    w = vb[2] * small[1] / vb[3]
    g, _ = place(svg, 82 - w, 7.2, small[1])
    b.append(g)
    return card("".join(b), BONE)


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cards")
    os.makedirs(out, exist_ok=True)
    marks = gen.build(INK_D)
    for k in ["vault", "layers", "seal", "wordmark"]:
        open(os.path.join(out, f"{k}_front.svg"), "w").write(front(k, marks))
        open(os.path.join(out, f"{k}_back.svg"), "w").write(back(k, marks))
    print(sorted(os.listdir(out)))
