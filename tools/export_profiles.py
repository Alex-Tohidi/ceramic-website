"""Export pendant profile curves from a Rhino .3dm file for the configurator.

Each profile is a revolved surface (a Brep with one face) in the .3dm.
This samples its generating curve from the apex (top, radius 0) down to
the rim (bottom, z = 0), measured from the revolve axis, and prints a
JavaScript entry ready to paste into data/profiles.js.

Usage:
    pip install rhino3dm
    python tools/export_profiles.py "Kepper Mokarnas.3dm" --object 523 --name "Ogive dome" --id ogive
    python tools/export_profiles.py file.3dm --list        # list Breps with index and size

Only the shape matters: the site scales the curve to the customer's
diameter, so any units work as long as the curve is a true section of the
surface (rim at the bottom, apex on the axis).
"""
import argparse
import json
import math

import rhino3dm


def find_axis(surface):
    """Centre of the revolve axis: the centroid of a full u-loop."""
    du, dv = surface.Domain(0), surface.Domain(1)
    best = None
    for v_frac in (0.0, 0.5):
        v = dv.T0 + (dv.T1 - dv.T0) * v_frac
        pts = [surface.PointAt(du.T0 + (du.T1 - du.T0) * i / 64, v) for i in range(64)]
        cx = sum(p.X for p in pts) / 64
        cy = sum(p.Y for p in pts) / 64
        best = (cx, cy)
    return best


def sample(brep, count):
    face = brep.Faces[0]
    s = face.UnderlyingSurface()
    cx, cy = find_axis(s)
    du, dv = s.Domain(0), s.Domain(1)
    # The direction along which radius changes is the profile direction.
    a = s.PointAt(du.T0, dv.T0)
    b = s.PointAt(du.T0, dv.T1)
    along_v = abs(a.Z - b.Z) > 1e-6
    pts = []
    for i in range(count + 1):
        f = i / count
        if along_v:
            p = s.PointAt(du.T0, dv.T0 + (dv.T1 - dv.T0) * f)
        else:
            p = s.PointAt(du.T0 + (du.T1 - du.T0) * f, dv.T0)
        pts.append((math.hypot(p.X - cx, p.Y - cy), p.Z))
    zmin = min(z for _, z in pts)
    pts = [(r, z - zmin) for r, z in pts]
    pts.sort(key=lambda q: -q[1])          # apex (highest) first
    if pts[0][0] < 1e-3:
        pts[0] = (0.0, pts[0][1])
    return pts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--object", type=int)
    ap.add_argument("--name", default="New profile")
    ap.add_argument("--id", default="new-profile")
    ap.add_argument("--samples", type=int, default=48)
    args = ap.parse_args()

    model = rhino3dm.File3dm.Read(args.file)
    if args.list:
        for i, obj in enumerate(model.Objects):
            g = obj.Geometry
            if isinstance(g, rhino3dm.Brep):
                bb = g.GetBoundingBox()
                print(i, "Brep", round(bb.Max.X - bb.Min.X, 2), "x", round(bb.Max.Z - bb.Min.Z, 2))
        return

    pts = sample(model.Objects[args.object].Geometry, args.samples)
    entry = {
        "id": args.id,
        "name": args.name,
        "enabled": True,
        "curve": [[round(r, 4), round(z, 4)] for r, z in pts],
    }
    print(json.dumps(entry, indent=2))


if __name__ == "__main__":
    main()
