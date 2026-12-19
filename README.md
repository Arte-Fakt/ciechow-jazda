# Ciechów – jazda próbna

Prototyp gry samochodowej z widokiem z góry (w duchu pierwszych gier GTA), osadzonej w prawdziwej wsi
**Ciechów** (gmina Środa Śląska, Dolny Śląsk). Mapa – ulice, budynki, pola, las i rzeczka – jest
wygenerowana automatycznie z danych [OpenStreetMap](https://www.openstreetmap.org/).

**Zagraj w przeglądarce:** https://arte-fakt.github.io/ciechow-jazda/

![Podgląd mapy z zaznaczonym obszarem grywalnym](map/ciechow_preview.png)

## Co jest w wersji 0.4

- **nowość:** ładniejsze dachy – dachówka, blachodachówka, blacha na rąbek, eternit i papa, z kalenicą i cieniowaniem połaci,
  kominy, okna dachowe, panele fotowoltaiczne, klimatyzatory na płaskich dachach, świetliki na halach,
- **nowość:** wyróżnione budynki z OpenStreetMap: kościół z wieżą i krzyżem, kaplica, szkoła, przedszkole, sklep Dino,
  świetlica, wiata, zakłady porcelany, paczkomat – z podpisami na mapie i ikonkami na minimapie,
- **nowość:** linie i bramki na boiskach, nagrobki na cmentarzu, figura św. Jana Nepomucena,
- **nowość:** przybliżanie i oddalanie – kółko myszy, klawisze + i −, na telefonie dwa palce; gdy ruszysz, widok wraca do domyślnego,
- **nowość:** pod nazwą ulicy widać, przy jakim miejscu jesteś (np. „przy: Kościół”).

## Wcześniej (0.1–0.3)

- **nowość:** ruch uliczny – 10 aut jeździ po wsi prawym pasem, zwalnia na zakrętach i hamuje przed przeszkodami,
- **nowość:** przechodnie spacerują poboczami, uskakują przed pędzącym autem, a potrąceni przewracają się i uciekają,
- **nowość:** ok. 870 drzew (ogrody, aleja wzdłuż głównej drogi) i ok. 100 latarni – latarnię można przewrócić,
- **nowość:** można przejąć jadące auto – kierowca wyskakuje i ucieka,
- wysiadanie z auta, chodzenie i bieganie ludzikiem, wsiadanie do innych aut,
- 11 zaparkowanych aut w różnych kolorach (zaznaczone na minimapie),
- jazda autem po całej wsi (obszar grywalny ok. 1,7 × 2,4 km, razem z Buczkami),
- różna przyczepność na asfalcie, drodze polnej, trawie, polu i w lesie,
- poślizg i hamulec ręczny, ślady opon,
- kolizje z budynkami, drzewami, autami i granica mapy,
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
| Chodzenie (jak autem: ↑ naprzód, ↓ cofanie, ← → obrót) | ↑↓←→ / WASD | ◀ ▶ ▲ ▼ |
| Bieg (pieszo) | Shift lub Spacja | BIEG |
| Powrót na najbliższą drogę | R | R |
| Minimapa | M | M |
| Dźwięk | N | ♪ |
| Przybliż / oddal | kółko myszy, + / − | dwa palce |

## Plany

- płoty, ławki i inne drobne obiekty,
- noc i światła latarni,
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
