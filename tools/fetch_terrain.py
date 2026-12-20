#!/usr/bin/env python3
"""Real ground heights for the 3D mode: Terrarium elevation tiles (Mapzen/AWS open data, derived from SRTM and others)
sampled every STEP metres over the playable map -> game/terrain.json (heights in metres above the lowest point)."""
import json, math, os, io, urllib.request
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(ROOT, "map", "ciechow_map.json")))
game = json.load(open(os.path.join(ROOT, "game", "map.json")))
LON0, LAT0 = src["origin_lonlat"]
MLAT = 111_320.0; MLON = 111_320.0 * math.cos(math.radians((51.114 + 51.142) / 2))
Z, STEP, M = 15, 8, 400
P = game["playable"]
x0, y0, x1, y1 = P["minX"] - M, P["minY"] - M, P["maxX"] + M, P["maxY"] + M
tiles = {}
def tile(tx, ty):
    if (tx, ty) not in tiles:
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png"
        tiles[(tx, ty)] = Image.open(io.BytesIO(urllib.request.urlopen(url).read())).convert("RGB")
    return tiles[(tx, ty)]
def height(lon, lat):
    n = 2 ** Z; fx = (lon + 180) / 360 * n
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    px, py = fx * 256 - 0.5, fy * 256 - 0.5
    def at(X, Y):
        im = tile(X // 256, Y // 256); r, g, b = im.getpixel((X % 256, Y % 256)); return r * 256 + g + b / 256 - 32768
    X, Y = int(math.floor(px)), int(math.floor(py)); ax, ay = px - X, py - Y
    return (at(X, Y) * (1 - ax) * (1 - ay) + at(X + 1, Y) * ax * (1 - ay) + at(X, Y + 1) * (1 - ax) * ay + at(X + 1, Y + 1) * ax * ay)
nx, ny = int((x1 - x0) / STEP) + 1, int((y1 - y0) / STEP) + 1
h = []
for j in range(ny):
    for i in range(nx):
        x, y = x0 + i * STEP, y0 + j * STEP
        h.append(height(LON0 + x / MLON, LAT0 - y / MLAT))
base = min(h)
json.dump({"x0": x0, "y0": y0, "step": STEP, "nx": nx, "ny": ny, "base": round(base, 1),
           "src": "Terrarium elevation tiles (AWS Open Data: SRTM, EU-DEM and others)", "h": [round(v - base, 1) for v in h]},
          open(os.path.join(ROOT, "game", "terrain.json"), "w"), separators=(",", ":"))
print(nx, ny, "tiles", len(tiles), "range", round(base, 1), round(max(h), 1))
