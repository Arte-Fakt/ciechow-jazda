# Ciechów – jazda próbna

Prototyp gry samochodowej z widokiem z góry (w duchu pierwszych gier GTA), osadzonej w prawdziwej wsi
**Ciechów** (gmina Środa Śląska, Dolny Śląsk). Mapa – ulice, budynki, pola, las i rzeczka – jest
wygenerowana automatycznie z danych [OpenStreetMap](https://www.openstreetmap.org/).

**Zagraj w przeglądarce:** https://arte-fakt.github.io/ciechow-jazda/

![Podgląd mapy z zaznaczonym obszarem grywalnym](map/ciechow_preview.png)

## Co jest w wersji 0.2

- **nowość:** wysiadanie z auta, chodzenie i bieganie ludzikiem, wsiadanie do innych aut,
- **nowość:** 11 zaparkowanych aut w różnych kolorach rozstawionych po wsi (zaznaczone na minimapie),
- jazda autem po całej wsi (obszar grywalny ok. 1,7 × 2,4 km, razem z Buczkami),
- różna przyczepność na asfalcie, drodze polnej, trawie, polu i w lesie,
- poślizg i hamulec ręczny, ślady opon,
- kolizje z budynkami i granica mapy,
- nazwa ulicy, po której jedziesz, licznik km/h i minimapa,
- sterowanie klawiaturą albo przyciskami na ekranie telefonu,
- prosty dźwięk silnika.

### Sterowanie

| Akcja | Klawiatura | Telefon |
|---|---|---|
| Gaz | ↑ / W | ▲ |
| Hamulec i wsteczny | ↓ / S | ▼ |
| Skręt | ← → / A D | ◀ ▶ |
| Hamulec ręczny | Spacja | RĘCZNY |
| Wsiądź / wysiądź | E | WSIĄDŹ / WYSIĄDŹ |
| Chodzenie | ↑↓←→ / WASD | gałka |
| Bieg (pieszo) | Shift | gałka wychylona do końca |
| Powrót na najbliższą drogę | R | R |
| Minimapa | M | M |
| Dźwięk | N | ♪ |

## Plany

- przechodnie i ruch uliczny,
- misje.

## Struktura repozytorium

```
game/                 gra (statyczna strona: index.html, game.js, map.json)
tools/fetch_osm.sh    pobiera surowe dane OSM do data/osm_big.json
tools/build_map.py    zamienia dane OSM na mapę w metrach (map/ciechow_map.json) i podgląd SVG
tools/export_game_data.py  tworzy lekki game/map.json dla gry
tools/render.js       renderuje SVG do PNG (Playwright)
data/osm_big.json     surowe dane OpenStreetMap
map/                  mapa w metrach i podgląd
```

## Uruchomienie lokalnie

Gra to zwykła strona bez budowania – wystarczy dowolny serwer plików:

```bash
cd game
python3 -m http.server 8000
# otwórz http://localhost:8000
```

Odświeżenie mapy z aktualnych danych OSM:

```bash
tools/fetch_osm.sh
python3 tools/build_map.py
python3 tools/export_game_data.py
```

Każdy push na gałąź `main` automatycznie publikuje katalog `game/` na GitHub Pages.

## Licencje

- Dane mapy: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licencja
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/). Dotyczy plików w `data/`, `map/` i `game/map.json`.
