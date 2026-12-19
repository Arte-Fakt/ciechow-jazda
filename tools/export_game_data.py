#!/usr/bin/env python3
"""Exports map/ciechow_map.json into a compact game/map.json.
Keeps the playable area plus a scenery margin and rounds coordinates to 0.1 m."""
import json, math, os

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


# ---------------------------------------------------------------- building kinds, labels, landmarks
osm = json.load(open(os.path.join(ROOT, "data", "osm_big.json")))
onodes = {e["id"]: e for e in osm["elements"] if e["type"] == "node"}
oways = {e["id"]: e for e in osm["elements"] if e["type"] == "way"}
LON0, LAT0 = src["origin_lonlat"]
MLAT = 111_320.0; MLON = 111_320.0 * math.cos(math.radians((51.114 + 51.142) / 2))
proj = lambda lon, lat: ((lon - LON0) * MLON, -(lat - LAT0) * MLAT)


def poly_of(w):
    return [proj(onodes[n]["lon"], onodes[n]["lat"]) for n in w["nodes"] if n in onodes]


def inside(pts, x, y):
    c = False; j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]; xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
        j = i
    return c


def area(pts):
    return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2


def centroid(pts):
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


zones = []   # (kind, name, polygon)
for w in oways.values():
    t = w.get("tags", {})
    k = None
    if t.get("amenity") in ("school", "kindergarten"): k = t["amenity"]
    elif t.get("landuse") == "education": k = "school"
    elif t.get("landuse") == "industrial": k = "industrial"
    elif t.get("landuse") == "cemetery" or t.get("amenity") == "grave_yard": k = "cemetery"
    elif t.get("leisure") == "pitch": k = "pitch"
    if k and w["nodes"][0] == w["nodes"][-1]:
        zones.append((k, t.get("name"), poly_of(w), t.get("sport")))
poi_nodes = [(proj(n["lon"], n["lat"]), n["tags"]) for n in onodes.values() if n.get("tags", {}).get("amenity") == "community_centre"]

HOUSE = {"house", "detached", "residential", "semidetached_house", "terrace", "bungalow"}
FARM = {"outbuilding", "sty", "barn", "farm_auxiliary", "shed", "cowshed", "stable", "greenhouse"}


def kind_of(b):
    t = oways.get(b["id"], {}).get("tags", {})
    bt = t.get("building", b["type"]); pts = b["poly"]; cx, cy = centroid(pts); a = area(pts)
    if bt == "chapel": return "chapel"
    if bt == "church" or t.get("amenity") == "place_of_worship": return "church"
    if t.get("shop") or bt == "supermarket": return "shop"
    if t.get("amenity") == "kindergarten": return "kindergarten"
    if t.get("amenity") == "school" or bt == "school": return "school"
    if t.get("amenity") == "shelter": return "shelter"
    for (px, py), nt in poi_nodes:
        if inside(pts, px, py): return "community"
    for k, _, zp, _ in zones:
        if k in ("school", "kindergarten", "industrial", "cemetery") and inside(zp, cx, cy):
            return {"cemetery": "chapel"}.get(k, k)
    if bt in HOUSE: return "house"
    if bt == "apartments": return "apartments"
    if bt in ("garages", "garage"): return "garage"
    if bt in FARM: return "farm" if a > 30 else "shed"
    if bt in ("warehouse", "industrial"): return "industrial"
    if bt in ("retail", "commercial"): return "retail"
    if bt == "transformer_tower": return "transformer"
    if bt == "construction": return "construction"
    if bt == "service": return "shed"
    return "shed" if a < 30 else "house" if a < 260 else "farm"


LABEL = {"church": "Kościół", "chapel": "Kaplica", "kindergarten": "Przedszkole", "community": "Świetlica Wiejska", "shelter": "Wiata"}
kinds = {}
for b in src["buildings"]:
    b["kind"] = kind_of(b); kinds[b["kind"]] = kinds.get(b["kind"], 0) + 1
    t = oways.get(b["id"], {}).get("tags", {})
    if b["kind"] == "shop": b["label"] = t.get("name") or "Sklep"
    elif b["kind"] in LABEL: b["label"] = LABEL[b["kind"]]
# the biggest building of the school and of the named factory gets the label
for k, name, zp, _ in zones:
    if k not in ("school", "industrial") or (k == "industrial" and not name): continue
    inz = [b for b in src["buildings"] if inside(zp, *centroid(b["poly"]))]
    if inz:
        big = max(inz, key=lambda b: area(b["poly"]))
        big["label"] = "Szkoła Podstawowa" if k == "school" else "Zakłady Porcelany"
# game fiction (not from OSM): the car workshop "Grzechu Serwis" by the Dojazd road, chosen by the author
WORKSHOP = (396346024, 396346057)
for b in src["buildings"]:
    if b["id"] in WORKSHOP:
        kinds[b["kind"]] -= 1; b["kind"] = "workshop"; kinds["workshop"] = kinds.get("workshop", 0) + 1
        if b["id"] == WORKSHOP[0]: b["label"] = "Grzechu Serwis"
print("building kinds:", kinds)

landmarks, pitches = [], []
for k, name, zp, sport in zones:
    cx, cy = centroid(zp)
    if k == "cemetery": landmarks.append({"k": "cemetery", "x": round(cx, 1), "y": round(cy, 1), "lb": "Cmentarz"})
    if k == "pitch":
        pitches.append({"s": sport or "", "p": flat(zp[:-1] if zp[0] == zp[-1] else zp)})
        if name: landmarks.append({"k": "pitch", "x": round(cx, 1), "y": round(cy, 1), "lb": "Boisko " + name})
for n in onodes.values():
    t = n.get("tags", {})
    if t.get("tourism") == "artwork" or t.get("historic") in ("wayside_shrine", "memorial"):
        x, y = proj(n["lon"], n["lat"])
        landmarks.append({"k": "statue", "x": round(x, 1), "y": round(y, 1), "lb": {"św. Jan Nepomucen": "Figura św. Jana Nepomucena"}.get(t.get("name"), t.get("name") or "Figura")})
for w in oways.values():
    t = w.get("tags", {})
    if t.get("amenity") == "parcel_locker" and "building" not in t:
        pts = poly_of(w)
        src["buildings"].append({"id": w["id"], "type": "locker", "levels": 1, "kind": "locker", "label": "Paczkomat",
                                 "poly": pts[:-1] if pts[0] == pts[-1] else pts})
landmarks = [l for l in landmarks if P["minX"] < l["x"] < P["maxX"] and P["minY"] < l["y"] < P["maxY"]]

out = {
    "attribution": src["attribution"],
    "playable": {k: round(v, 1) for k, v in P.items()},
    "view": [X0, Y0, X1, Y1],
    "roads": [{"c": r["class"], "n": r["name"], "w": r["width"], "d": int(r["drivable"]), "p": flat(r["pts"])}
              for r in src["roads"] if keep(r["pts"])],
    "buildings": [{"t": b["type"], "l": b["levels"], "k": b["kind"], **({"lb": b["label"]} if b.get("label") else {}), "p": flat(b["poly"])}
                  for b in src["buildings"] if len(b["poly"]) >= 3 and keep(b["poly"])],
    "areas": [{"k": a["kind"], "p": flat(a["poly"])} for a in src["areas"] if "poly" in a and keep(a["poly"])],
    "lines": [{"k": a["kind"], "p": flat(a["line"])} for a in src["areas"] if "line" in a and keep(a["line"])],
    "water": [{"w": w["width"], "p": flat(w["pts"])} for w in src["water"] if keep(w["pts"])],
    "rails": [{"p": flat(r["pts"])} for r in src["rails"] if keep(r["pts"])],
    "landmarks": landmarks,
    "pitches": [q for q in pitches if keep(list(zip(q["p"][::2], q["p"][1::2])))],
    "stops": [[round(p["x"], 1), round(p["y"], 1)] for p in src["pois"] if p["kind"] == "bus_stop"],
}
path = os.path.join(ROOT, "game", "map.json")
json.dump(out, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, os.path.getsize(path) // 1024, "KB")
