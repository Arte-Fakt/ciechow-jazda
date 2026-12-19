#!/usr/bin/env python3
"""Converts raw OSM data (data/osm.json) into a game map:
  - map/ciechow_map.json : geometry in local metres (origin = map centre, +x east, +y south)
  - map/ciechow_preview.svg : stylised top-down preview
Map data (c) OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "osm_big.json")
OUT = os.path.join(ROOT, "map")
os.makedirs(OUT, exist_ok=True)

# Game area (lon/lat) – centre of the village with some fields around it
MIN_LON, MIN_LAT, MAX_LON, MAX_LAT = 16.548, 51.114, 16.590, 51.142
# Playable area (lon/lat): whole built-up area of Ciechow incl. Buczki + ~150 m margin
PLAY = (16.5555, 51.1168, 16.5795, 51.1385)
LAT0 = (MIN_LAT + MAX_LAT) / 2
LON0 = (MIN_LON + MAX_LON) / 2
M_PER_DEG_LAT = 111_320.0
M_PER_DEG_LON = 111_320.0 * math.cos(math.radians(LAT0))


def proj(lon, lat):
    return (round((lon - LON0) * M_PER_DEG_LON, 2), round(-(lat - LAT0) * M_PER_DEG_LAT, 2))


W = (MAX_LON - MIN_LON) * M_PER_DEG_LON
H = (MAX_LAT - MIN_LAT) * M_PER_DEG_LAT

data = json.load(open(SRC))
nodes, ways, rels = {}, {}, []
for e in data["elements"]:
    if e["type"] == "node":
        nodes[e["id"]] = e
    elif e["type"] == "way":
        ways[e["id"]] = e
    else:
        rels.append(e)


def way_pts(w):
    pts = [proj(nodes[n]["lon"], nodes[n]["lat"]) for n in w["nodes"] if n in nodes]
    return pts


ROAD_WIDTH = {  # metres
    "primary": 10, "secondary": 9, "tertiary": 8, "unclassified": 6.5,
    "residential": 6.5, "living_street": 5.5, "service": 4.5,
    "track": 3.5, "footway": 2, "path": 1.8, "cycleway": 2.2, "steps": 2,
    "pedestrian": 4,
}
DRIVABLE = {"primary", "secondary", "tertiary", "unclassified", "residential",
            "living_street", "service", "track"}

AREA_KIND = {
    ("landuse", "forest"): "forest", ("natural", "wood"): "forest",
    ("natural", "scrub"): "scrub", ("natural", "grassland"): "grass",
    ("landuse", "meadow"): "grass", ("landuse", "grass"): "grass",
    ("landuse", "farmland"): "farmland", ("landuse", "allotments"): "allotments",
    ("landuse", "residential"): "residential", ("landuse", "industrial"): "industrial",
    ("landuse", "brownfield"): "industrial", ("landuse", "cemetery"): "cemetery",
    ("landuse", "education"): "residential", ("amenity", "parking"): "parking",
    ("leisure", "pitch"): "pitch", ("natural", "water"): "water",
    ("leisure", "park"): "grass",
}


def area_kind(tags):
    for (k, v), kind in AREA_KIND.items():
        if tags.get(k) == v:
            return kind
    return None


roads, buildings, areas, water_lines, rails, pois = [], [], [], [], [], []

for w in ways.values():
    t = w.get("tags", {})
    pts = way_pts(w)
    if len(pts) < 2:
        continue
    if "building" in t:
        lv = t.get("building:levels")
        try:
            levels = int(float(lv))
        except (TypeError, ValueError):
            levels = {"house": 2, "apartments": 3, "church": 4, "outbuilding": 1,
                      "garages": 1, "warehouse": 1, "industrial": 1, "sty": 1}.get(t["building"], 1)
        buildings.append({"id": w["id"], "type": t["building"], "levels": levels,
                          "name": t.get("name"), "poly": pts[:-1] if pts[0] == pts[-1] else pts})
    elif "highway" in t and t["highway"] in ROAD_WIDTH:
        hw = t["highway"]
        roads.append({"id": w["id"], "class": hw, "name": t.get("name"),
                      "width": ROAD_WIDTH[hw], "drivable": hw in DRIVABLE,
                      "surface": t.get("surface", "unpaved" if hw == "track" else "asphalt"),
                      "pts": pts})
    elif "waterway" in t:
        water_lines.append({"id": w["id"], "class": t["waterway"], "name": t.get("name"),
                            "width": 4 if t["waterway"] in ("stream", "river") else 1.5, "pts": pts})
    elif "railway" in t:
        rails.append({"id": w["id"], "class": t["railway"], "pts": pts})
    else:
        k = area_kind(t)
        if k and pts[0] == pts[-1]:
            areas.append({"id": w["id"], "kind": k, "poly": pts[:-1]})
        elif t.get("barrier") in ("hedge", "wall", "fence"):
            areas.append({"id": w["id"], "kind": "barrier_" + t["barrier"], "line": pts})

# multipolygon relations: take outer rings (merge member ways into rings)
for r in rels:
    t = r.get("tags", {})
    if t.get("type") != "multipolygon":
        continue
    k = area_kind(t)
    if not k:
        continue
    segs = [list(w["nodes"]) for m in r["members"]
            if m["type"] == "way" and m.get("role", "outer") == "outer" and (w := ways.get(m["ref"]))]
    rings = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]: ring += s[1:]
                elif s[-1] == ring[-1]: ring += s[::-1][1:]
                elif s[-1] == ring[0]: ring = s[:-1] + ring
                elif s[0] == ring[0]: ring = s[::-1][:-1] + ring
                else: continue
                segs.pop(i); changed = True; break
        rings.append(ring)
    for ring in rings:
        pts = [proj(nodes[n]["lon"], nodes[n]["lat"]) for n in ring if n in nodes]
        if len(pts) > 3:
            areas.append({"id": r["id"], "kind": k, "poly": pts})

for n in nodes.values():
    t = n.get("tags", {})
    if not t:
        continue
    if t.get("highway") in ("bus_stop", "crossing", "traffic_signals") or "amenity" in t or "place" in t:
        x, y = proj(n["lon"], n["lat"])
        pois.append({"id": n["id"], "x": x, "y": y,
                     "kind": t.get("highway") or t.get("amenity") or t.get("place"),
                     "name": t.get("name")})

game_map = {
    "name": "Ciechów (gm. Środa Śląska)",
    "attribution": "Map data © OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright)",
    "units": "metres; origin = map centre; +x east, +y south",
    "origin_lonlat": [LON0, LAT0],
    "bounds": {"minX": round(-W / 2, 1), "minY": round(-H / 2, 1), "maxX": round(W / 2, 1), "maxY": round(H / 2, 1)},
    "playable": dict(zip(("minX","maxY","maxX","minY"), proj(PLAY[0],PLAY[1])+proj(PLAY[2],PLAY[3]))),
    "roads": roads, "buildings": buildings, "areas": areas,
    "water": water_lines, "rails": rails, "pois": pois,
}
json.dump(game_map, open(os.path.join(OUT, "ciechow_map.json"), "w"), ensure_ascii=False)

# ---------------------------------------------------------------- SVG preview
AREA_STYLE = {
    "farmland": "#c9c98a", "grass": "#86b35a", "scrub": "#6f9a4a", "forest": "#3f6b34",
    "allotments": "#a3bd6a", "residential": "#9dbb76", "industrial": "#a8a39a",
    "cemetery": "#7d9a6a", "parking": "#8a8a8a", "pitch": "#5fae4e", "water": "#3f7fbf",
}
AREA_ORDER = ["farmland", "grass", "residential", "allotments", "scrub", "cemetery",
              "industrial", "forest", "pitch", "parking", "water"]
ROAD_ORDER = ["path", "footway", "cycleway", "steps", "track", "service", "living_street",
              "residential", "unclassified", "tertiary", "secondary", "primary"]
ROOF = {"house": "#b5533c", "apartments": "#8e8e96", "church": "#7a5b45", "chapel": "#7a5b45",
        "outbuilding": "#9a7a5c", "garages": "#6e6e6e", "warehouse": "#7f8790",
        "industrial": "#7f8790", "supermarket": "#c0392b", "school": "#a26b3f",
        "sty": "#9a7a5c", "retail": "#b84b3a", "construction": "#c2b280"}


def path_d(pts, close=False):
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return d + (" Z" if close else "")


minx, miny = -W / 2, -H / 2
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{minx:.0f} {miny:.0f} {W:.0f} {H:.0f}" '
       f'width="{W*1.2:.0f}" height="{H*1.2:.0f}">',
       '<defs><pattern id="field" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">'
       '<rect width="6" height="6" fill="#c9c98a"/><rect width="6" height="1.2" fill="#b8b878"/></pattern>'
       '<pattern id="tree" width="9" height="9" patternUnits="userSpaceOnUse">'
       '<rect width="9" height="9" fill="#3f6b34"/><circle cx="4.5" cy="4.5" r="3.6" fill="#335a2b"/></pattern></defs>',
       f'<rect x="{minx}" y="{miny}" width="{W}" height="{H}" fill="#7fae55"/>']
for kind in AREA_ORDER:
    fill = {"farmland": "url(#field)", "forest": "url(#tree)"}.get(kind, AREA_STYLE[kind])
    for a in areas:
        if a["kind"] == kind and "poly" in a:
            out.append(f'<path d="{path_d(a["poly"], True)}" fill="{fill}"/>')
for a in areas:
    if "line" in a:
        col = "#2f5a26" if a["kind"] == "barrier_hedge" else "#777"
        out.append(f'<path d="{path_d(a["line"])}" stroke="{col}" stroke-width="1.5" fill="none"/>')
for wl in water_lines:
    out.append(f'<path d="{path_d(wl["pts"])}" stroke="#3f7fbf" stroke-width="{wl["width"]}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
for rl in rails:
    out.append(f'<path d="{path_d(rl["pts"])}" stroke="#8b7d6b" stroke-width="3" stroke-dasharray="4 3" fill="none"/>')
# roads: curb/outline pass then fill pass then markings
sorted_roads = sorted(roads, key=lambda r: ROAD_ORDER.index(r["class"]))
for r in sorted_roads:
    if r["class"] in ("footway", "path", "cycleway", "steps", "track"):
        continue
    out.append(f'<path d="{path_d(r["pts"])}" stroke="#555" stroke-width="{r["width"]+2}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
for r in sorted_roads:
    col = {"track": "#a88a5e", "footway": "#d8cfb8", "path": "#c8b48a", "cycleway": "#c96b5a",
           "steps": "#bbb"}.get(r["class"], "#3c3c3c")
    out.append(f'<path d="{path_d(r["pts"])}" stroke="{col}" stroke-width="{r["width"]}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
for r in sorted_roads:
    if r["class"] in ("tertiary", "secondary", "primary", "residential", "unclassified"):
        out.append(f'<path d="{path_d(r["pts"])}" stroke="#e8e2b0" stroke-width="0.35" stroke-dasharray="3 3" fill="none"/>')
# buildings: shadow + roof + ridge highlight
for b in buildings:
    sh = 1.5 + b["levels"] * 1.2
    shifted = [(x + sh, y + sh) for x, y in b["poly"]]
    out.append(f'<path d="{path_d(shifted, True)}" fill="#000" fill-opacity="0.28"/>')
for b in buildings:
    col = ROOF.get(b["type"], "#a65a42")
    out.append(f'<path d="{path_d(b["poly"], True)}" fill="{col}" stroke="#2a2a2a" stroke-width="0.6"/>')
for p in pois:
    if p["kind"] == "bus_stop":
        out.append(f'<rect x="{p["x"]-2.5}" y="{p["y"]-2.5}" width="5" height="5" fill="#ffd400" stroke="#000" stroke-width="0.6"/>')
# street labels (once per name, on longest segment)
best = {}
for r in roads:
    if r["name"] and r["drivable"]:
        L = sum(math.dist(a, b) for a, b in zip(r["pts"], r["pts"][1:]))
        if L > best.get(r["name"], (0,))[0]:
            best[r["name"]] = (L, r)
for name, (L, r) in best.items():
    pts = r["pts"]; i = len(pts) // 2
    a, b = pts[max(i - 1, 0)], pts[i] if len(pts) > 1 else pts[0]
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    if ang > 90: ang -= 180
    if ang < -90: ang += 180
    out.append(f'<text x="{mx:.1f}" y="{my:.1f}" transform="rotate({ang:.1f} {mx:.1f} {my:.1f})" '
               f'font-family="sans-serif" font-size="9" font-weight="bold" fill="#fff" stroke="#000" '
               f'stroke-width="2" paint-order="stroke" text-anchor="middle" dy="3">{name}</text>')
# scale bar + attribution
sx, sy = minx + 30, miny + H - 30
out.append(f'<rect x="{sx-6}" y="{sy-18}" width="120" height="26" fill="#fff" fill-opacity="0.8"/>'
           f'<rect x="{sx}" y="{sy}" width="100" height="4" fill="#000"/>'
           f'<text x="{sx}" y="{sy-4}" font-family="sans-serif" font-size="10">100 m</text>')
out.append(f'<text x="{minx+W-8}" y="{miny+H-8}" font-family="sans-serif" font-size="11" text-anchor="end" '
           f'fill="#000" stroke="#fff" stroke-width="3" paint-order="stroke">© OpenStreetMap contributors (ODbL)</text>')
pb = game_map["playable"]
px0, py0, px1, py1 = pb["minX"], pb["minY"], pb["maxX"], pb["maxY"]
out.append(f'<path fill-rule="evenodd" fill="#000" fill-opacity="0.45" d="M{minx},{miny} h{W} v{H} h{-W} Z M{px0},{py0} H{px1} V{py1} H{px0} Z"/>')
out.append(f'<rect x="{px0}" y="{py0}" width="{px1-px0}" height="{py1-py0}" fill="none" stroke="#ff2a2a" stroke-width="5" stroke-dasharray="18 10"/>')
out.append(f'<text x="{px0+10}" y="{py0-12}" font-family="sans-serif" font-size="26" font-weight="bold" fill="#fff" stroke="#000" stroke-width="4" paint-order="stroke">OBSZAR GRYWALNY  {px1-px0:.0f} x {py1-py0:.0f} m</text>')
out.append("</svg>")
open(os.path.join(OUT, "ciechow_preview.svg"), "w").write("\n".join(out))

print(f"area {W:.0f} x {H:.0f} m | roads {len(roads)} | buildings {len(buildings)} | areas {len(areas)} | "
      f"water {len(water_lines)} | pois {len(pois)}")
print("drivable road length: %.1f km" % (sum(sum(math.dist(a, b) for a, b in zip(r['pts'], r['pts'][1:]))
                                          for r in roads if r['drivable']) / 1000))
