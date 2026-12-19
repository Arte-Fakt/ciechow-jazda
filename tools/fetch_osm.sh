#!/usr/bin/env bash
# Downloads raw OpenStreetMap data for Ciechów (and surroundings) into data/osm_big.json
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
curl -sS -A "ciechow-game/0.1" \
  "https://api.openstreetmap.org/api/0.6/map.json?bbox=16.548,51.114,16.590,51.142" \
  -o data/osm_big.json
echo "saved data/osm_big.json"
