#!/usr/bin/env python3
"""Exports map/ciechow_map.json into a compact game/map.json.
Keeps the playable area plus a scenery margin and rounds coordinates to 0.1 m."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(ROOT, "map", "ciechow_map.json")))
os.makedirs(os.path.join(ROOT, "game"), exist_ok=True)

P = src["playable"]
MARGIN = 400
X0, Y0, X1, Y1 = P["minX"] - MARGIN, P["minY"] - MARGIN, P["maxX"] + MARGIN, P["maxY"] + MARGIN


def keep(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return max(xs) >= X0 and min(xs) <= X1 and max(ys) >= Y0 and min(ys) <= Y1


def flat(pts):
    return [v for p in pts for v in (round(p[0], 1), round(p[1], 1))]


out = {
    "attribution": src["attribution"],
    "playable": {k: round(v, 1) for k, v in P.items()},
    "view": [X0, Y0, X1, Y1],
    "roads": [{"c": r["class"], "n": r["name"], "w": r["width"], "d": int(r["drivable"]), "p": flat(r["pts"])}
              for r in src["roads"] if keep(r["pts"])],
    "buildings": [{"t": b["type"], "l": b["levels"], "p": flat(b["poly"])}
                  for b in src["buildings"] if len(b["poly"]) >= 3 and keep(b["poly"])],
    "areas": [{"k": a["kind"], "p": flat(a["poly"])} for a in src["areas"] if "poly" in a and keep(a["poly"])],
    "lines": [{"k": a["kind"], "p": flat(a["line"])} for a in src["areas"] if "line" in a and keep(a["line"])],
    "water": [{"w": w["width"], "p": flat(w["pts"])} for w in src["water"] if keep(w["pts"])],
    "rails": [{"p": flat(r["pts"])} for r in src["rails"] if keep(r["pts"])],
    "stops": [[round(p["x"], 1), round(p["y"], 1)] for p in src["pois"] if p["kind"] == "bus_stop"],
}
path = os.path.join(ROOT, "game", "map.json")
json.dump(out, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, os.path.getsize(path) // 1024, "KB")
