# Ciechów – jazda próbna

Prototyp gry samochodowej z widokiem z góry (w duchu pierwszych gier GTA), osadzonej w prawdziwej wsi
**Ciechów** (gmina Środa Śląska, Dolny Śląsk). Mapa – ulice, budynki, pola, las i rzeczka – jest
wygenerowana automatycznie z danych [OpenStreetMap](https://www.openstreetmap.org/).

**Zagraj w przeglądarce:** https://arte-fakt.github.io/ciechow-jazda/

![Podgląd mapy z zaznaczonym obszarem grywalnym](map/ciechow_preview.png)

## Co jest w wersji 0.17 – nowa duża mapa i losowy start

- **Duża mapa (M)** na cały ekran, ostra: przeciąganie, kółko/szczypanie, przyciski + − ◎. Dotknięcie punktu pokazuje co to jest (budynek, ulica, budka, szał, radiowóz…) i odległość; stąd też stawiasz pinezkę.
- Przesuwanie widoku w grze sięga teraz do granic całej mapy.
- **Losowy start**: nowa gra zaczyna się w losowym miejscu wsi, w aucie albo pieszo obok auta. Pozycja zapisuje się – po odświeżeniu jesteś tam, gdzie skończyłeś.
- Policja: blokady mają włączone koguty, a radiowóz, który cię zgubi na ~9 s, odpuszcza i odjeżdża.

## Co jest w wersji 0.16 – rozdział 3, szał, paczki i mieszkańcy

- **Rozdział 3** po drugim celu (300 000 pkt): pizza na zebranie dla sołtysa, piłki na orlik dla pana Roberta, wyścig polnymi drogami i gorący towar z Leśnej 33 (trzy gwiazdki od razu – zgub policję, potem jedź do Grzechu).
- **Szał**: 4 czerwone żetony „!” przy drogach. Podejdź pieszo: przez 60 s masz broń z nieskończoną amunicją i trzeba zniszczyć 6–10 aut. Za wygraną 25 000 pkt × mnożnik.
- **Mocniejsza policja**: od 3 gwiazdek blokady radiowozów na drodze przed tobą, przy 4 gwiazdkach strzelają w opony. Przebita opona = gorsza przyczepność i prędkość, naprawa u Grzechu albo kluczem.
- **15 ukrytych paczek** (za stodołami, w lesie, przy rowach, w polu). Każda daje stały bonus: życie, tańszą amunicję albo punkty; za komplet 200 000 pkt.
- **Mieszkańcy z imionami**: pani kierowniczka przy Dino, pani dyrektor przy szkole, pan Robert (WF) z gwizdkiem na orliku, pan sołtys przy świetlicy, listonosz na rowerze i rolnik na traktorze. Podejdź – zagadają.
- **Duża mapa (M)**: kliknij, żeby postawić pinezkę; strzałka poprowadzi. Gra stoi, kiedy mapa jest otwarta. Minimapa też ją otwiera.
- **Statystyki i ustawienia (⚙ albo O)**: rekordy (prędkość, poślizg, dystans, zniszczone auta…) oraz głośność, czułość gałki, krzyki i minimapa.

## Co jest w wersji 0.15 – logo i sklep z bronią

![Logo gry](game/logo.png)

- Nowe **logo** na ekranie startowym: „CIECHÓW – jazda po wsi”.
- **Sklep z bronią na Leśnej 33.** Podejdź pieszo pod drzwi (pomarańczowe kółko, tablica „BROŃ”) i wciśnij E (na telefonie WEJDŹ). Otwiera się okno z bronią; kupić możesz to, na co starcza punktów, potem dokupujesz amunicję.
  - Pistolet 8000 pkt, strzelba 20 000, pistolet maszynowy 35 000, granatnik 80 000.
  - Strzał: Ctrl albo X, zmiana broni: Q. Na telefonie przyciski STRZAŁ i BROŃ.
  - Lekkie automatyczne celowanie w najbliższy cel przed tobą.
  - Za zniszczone auto i potwory są punkty. Dorośli trafieni przewracają się i wstają, bez punktów, za to rośnie poziom poszukiwania.
  - Dzieci nigdy nie są trafiane, a przy szkole, przedszkolu i obok dzieci broń nie strzela.
  - Broń i amunicja zapisują się razem z postępem.

## Co jest w wersji 0.14 – rowery, ulice i rozdział 2

- **Rowerzyści** jeżdżą skrajem dróg, a co jakiś czas przemykają **kukiriniarze** na elektrycznych hulajnogach. Potrącenie: rowerzysta 2000 pkt, hulajnoga 3000 pkt (× mnożnik).
- **Nazwy ulic** półprzezroczyście na jezdni, mniej więcej co 100 m, jak na mapach.
- **Płoty** przed częścią domów (drewniane, metalowe, białe) i **ławki** przy kościele, Dino, szkole, świetlicy i przystankach. Auto rozwala je przy szybszej jeździe.
- Gdy jedziesz wolno albo stoisz, widok się **przybliża**.
- Przycisk **Nowa gra** na ekranie startowym kasuje zapisany postęp.
- Kolor i tuning auta z warsztatu Grzechu **zostają po odświeżeniu strony**.
- **Rozdział 2** zaczyna się po pierwszym celu (100 000 pkt). Budki dają nowe zlecenia od mieszkańców:
  - zielona: ksiądz na kolędę, pan Zdzisiu spod Dino do domu;
  - żółta: pościg za złodziejem torebki na rowerze, szkolny autobus spod świetlicy pod szkołę;
  - czerwona: egzorcyzmy w Nawiedzarce (8 potworów), pościg za kukiriniarzem.

## Wersja 0.13 – Nawiedzarka
- Przy samotnym domu na wschód od skrzyżowania (ul. Leśna) stoi wbita tablica **NAWIEDZARKA**, a na mapie jest podpis.
- Kiedy podjedziesz, mniej więcej **raz na 5 odwiedzin** dom się budzi: świeci na fioletowo i wyłazi z niego 14 potworów. Są wśród nich zombiaki czołgające się po ziemi, dwugłowe węże, zielone gluty i wielkie pająki. Wszystkie pełzną w twoją stronę. Przy innych odwiedzinach jest cisza, czasem coś skrzypnie albo w oknie mignie cień.
- Potwory zabijasz, rozjeżdżając je albo ostrzeliwując z pojazdów bonusowych. Za każdego są punkty (1500–2500 × mnożnik).
- Gdy dopadną cię pieszo, przewracasz się, a przy kolejnym razie tracisz życie. Stojące auto podgryzają.
- Kiedy wybijesz wszystkie albo odjedziesz daleko na dłużej, dom znowu cichnie. Zburzyć go nie można.

## Wersja 0.12 – pojazdy, bonusy i wojsko
- **Rodzaje aut:**
  - osobówka;
  - **sportowe**: najszybsze, ale tylko na asfalcie, poza nim mocno zwalnia;
  - **terenówka**: wszędzie jedzie tak samo, ale na drodze jest wolniejsza od osobówki i sportowego;
  - **bus** i **ciężarówka**: jeżdżą w ruchu ulicznym, są długie, ciężkie i rozpychają auta. Można je zatrzymać (stań przed nimi) i ukraść.
- **Bonus za punkty:** pierwszy przy 60 000 pkt, potem co 120 000 pkt. Pod Dino pojawia się wtedy pojazd specjalny, a strzałka i minimapa prowadzą do niego. Pojazdy przychodzą po kolei: czołg, Monster Truck, czołg, śmigłowiec, czołg, artyleria.
  - **Czołg** jedzie wszędzie i przejeżdża przez domy, które się walą. Strzela z armaty (Spacja, na telefonie OGIEŃ), łamie drzewa i latarnie, a auta, w które wjedzie, zostają zmiażdżone.
  - **Monster Truck** jest szybki w terenie i miażdży auta.
  - **Śmigłowiec** lata nad wszystkim i odpala rakiety.
  - **Artyleria** strzela pociskami daleko przed siebie.
  - Za zniszczenia są punkty: budynek 500, auto 300 (razy mnożnik).
- **Wojsko:** od chwili wejścia do pojazdu specjalnego leci odliczanie (od 55 do 75 s, zależnie od pojazdu), potem przylatują samoloty i bombardują. Pojazd zostaje rozwalony, a ty lądujesz obok. Na następny pojazd trzeba znowu uzbierać punkty.
- **Granice:** szkoły, przedszkola, kościoła, kaplicy i warsztatu Grzechu nie da się zburzyć. Dzieci zawsze uciekają: pociski ani wybuchy nic im nie robią. Inni ludzie po wybuchu przewracają się i wstają, za nich nie ma punktów. Zburzone domy odbudowują się, kiedy nikt nie patrzy.
- **Rozglądanie się:** mapę można przeciągać myszką albo jednym palcem. Widok wraca do postaci, kiedy naciśniesz sterowanie albo „R”.

## Wersja 0.11 – noc
- **Dzień i noc:** po ok. 7 minutach dnia zapada zmrok, a potem przez **5 minut** jest noc. Godzinę widać pod życiami.
- Nocą świecą latarnie i reflektory aut, a przy hamowaniu tylne światła. Oświetlone są też okolice Dino, kościoła, świetlicy, szkoły i warsztatu.
- **Pijaczki:** nocą spod Dino wychodzi 9 pijaczków. Zataczają się, przystają i przewracają, część trzyma butelkę. Za potrącenie pijaczka jest **1000 × mnożnik** punktów, najwyżej 3 razy za jednego na noc. Nie dostajesz za to gwiazdek policji. O świcie pijaczki się rozchodzą.
- **Krzyki:** potrącony przechodzień krzyczy. Dzieci krzyczą wysoko, ksiądz nisko, pijaczek bełkocze, a pani zombi charczy.
- **Silnik:** gdy auto stoi, silnika nie słychać. Odzywa się dopiero, gdy ruszasz.
- **Gałka na telefonie wróciła:** pieszo idziesz tam, gdzie ją pchasz, a pchnięta do końca oznacza bieg. W aucie zostają przyciski. Na komputerze strzałki działają jak dotąd.

## Wersja 0.10 – mieszkańcy
- **Ksiądz** – gruby, w czarnej sutannie, z krzyżem w rękach, przechadza się powoli wokół kościoła.
- **Dzieci na boisku** pod szkołą grają w piłkę, na dwóch boiskach, w dwóch drużynach. Piłkę można kopnąć, podchodząc do niej, albo potrącić autem.
- **Szkoła Podstawowa** – po placu wokół szkoły chodzą dzieci z tornistrami i nauczyciele z teczkami.
- Dzieci uskakują przed autami i nigdy nie da się ich przejechać. Przy zderzeniu odskakują i uciekają, a auto zwalnia.
- **Pani zombi** przy Dino. Chodzi powoli i buja się na boki, ręce ma wyciągnięte przed siebie. Wokół niej unosi się zielony smród i krążą muchy. Przechodnie omijają ją szerokim łukiem. Kiedy podejdziesz pieszo, człapie za tobą.

## Wersja 0.9 – znajdźki

- **nowość:** po wsi leży 49 świecących skrzynek – wystarczy przez nie przejechać albo przejść:
  - zielona **+** – bonus 5 000 pkt × mnożnik (26 sztuk, część schowana poza drogami),
  - pomarańczowa z kluczem – naprawa auta (8),
  - niebieska **★** – łapówka: jedna gwiazdka policji mniej (8),
  - żółta **×** – mnożnik +1 (4, jednorazowe),
  - czerwona **♥** – dodatkowe życie (3, jednorazowe).
- Bonusy, naprawy i łapówki odnawiają się po 1,5–2 minutach; mnożniki i życia znikają na stałe (zapisane w przeglądarce).

## Wersja 0.8 – warsztat Grzechu działa

- **nowość:** podjedź autem pod bramę Grzechu Serwis (pomarańczowe kółka) i stań – otwiera się warsztat. Płacisz punktami:
  - naprawa – 1 000 pkt,
  - lakierowanie na jeden z 9 kolorów – 2 000 pkt; **nowy lakier gubi policję** (jak w GTA),
  - silnik (3 poziomy: 5 000 / 12 000 / 25 000) – szybsze przyspieszenie i wyższa prędkość maksymalna,
  - opony sportowe (2 poziomy) – lepsza przyczepność, wzmocnienie (2 poziomy) – mniej uszkodzeń,
  - wygląd: spojler, paski rajdowe, przyciemniane szyby (od 2. poziomu silnika wlot powietrza na masce).
- Tuning zostaje w tym aucie, którym przyjechałeś.

## Wersja 0.7 – policja

- **nowość:** poziom poszukiwania (gwiazdki pod punktami). Gwiazdkę dostajesz za przejęcie auta z kierowcą,
  potrącenie przechodnia, wjechanie w radiowóz, a pół za przewróconą latarnię lub mocną stłuczkę; kradzież radiowozu to +2.
- **nowość:** radiowozy (tyle, ile gwiazdek, maks. 4) ścigają cię po drogach, z kogutem i syreną.
  Gdy przez 15 s żaden cię nie widzi, tracisz jedną gwiazdkę.
- **nowość:** ZŁAPANY – gdy stoisz, a radiowóz jest tuż obok: tracisz życie, mnożnik spada o połowę, misja przepada.
- **nowość:** 5 żyć (♥). Życie tracisz też, gdy pieszo wpadniesz pod rozpędzone auto. Po stracie wszystkich:
  punkty i mnożnik od zera, odblokowane budki zostają.
- **nowość:** uszkodzenia aut – pasek stanu pod licznikiem, dym przy słabym aucie, a rozbite auto już nie pojedzie.

## Wersja 0.6 – misje jak w pierwszych GTA

- **nowość:** punkty, mnożnik ×1–×5 (każda wykonana misja podnosi go o 1) i kolejne cele punktowe: 100 000, 300 000, 750 000…
- **nowość:** dzwoniące budki telefoniczne – podejdź pieszo, żeby odebrać zlecenie:
  - **zielona** pod kościołem (łatwe, 10 000 pkt × mnożnik): Paczka do świetlicy, Na mszę (taksówka), Zakupy z Dino,
  - **żółta** u Grzechu (średnie, 25 000 pkt, dzwoni po pierwszej zielonej misji): Części dla Grzechu, Jazda próbna, Opony na Buczki,
  - **czerwona** przy przystanku przy Zakładach Porcelany (trudne, 50 000 pkt, dzwoni po dwóch żółtych): Na zamówienie (przejmij jadące auto), Wielki wyścig Ciechowa, Kurier ekspres.
- strzałka na krawędzi ekranu z odległością do celu, znacznik na minimapie, licznik czasu, punkty kontrolne w wyścigach,
- kwadraciki budek na minimapie (szary – jeszcze milczy), dźwięk dzwonka w pobliżu,
- +100 pkt × mnożnik za przewróconą latarnię,
- postęp zapisuje się w przeglądarce.

## Wersja 0.5

- warsztat samochodowy **„Grzechu Serwis”** przy drodze dojazdowej (podpis na mapie, ikonka „W” na minimapie,
  szyld nad bramą). Dookoła plac pełen złomu: 9 rozbebeszonych wraków na bloczkach, bez kół, z otwartymi maskami,
  bez drzwi i z rozbitymi szybami, stosy opon, bloki silników, beczki, a na ziemi felgi, drzwi, maski, zderzaki,
  tłumiki, kanistry, akumulatory i plamy oleju. Wraki i ciężki złom są przeszkodami.
  Plac warsztatu jest jedynym fikcyjnym miejscem na mapie; budynek pochodzi z OpenStreetMap.
- W planach: tuning aut w warsztacie.

## Wersja 0.4

- ładniejsze dachy – dachówka, blachodachówka, blacha na rąbek, eternit i papa, z kalenicą i cieniowaniem połaci,
  kominy, okna dachowe, panele fotowoltaiczne, klimatyzatory na płaskich dachach, świetliki na halach,
- wyróżnione budynki z OpenStreetMap: kościół z wieżą i krzyżem, kaplica, szkoła, przedszkole, sklep Dino,
  świetlica, wiata, zakłady porcelany, paczkomat – z podpisami na mapie i ikonkami na minimapie,
- linie i bramki na boiskach, nagrobki na cmentarzu, figura św. Jana Nepomucena,
- przybliżanie i oddalanie – kółko myszy, klawisze + i −, na telefonie dwa palce; gdy ruszysz, widok wraca do domyślnego,
- pod nazwą ulicy widać, przy jakim miejscu jesteś (np. „przy: Kościół”).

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
| Odbierz zlecenie | podejdź pieszo do dzwoniącej budki | to samo |
| Chodzenie (jak autem: ↑ naprzód, ↓ cofanie, ← → obrót) | ↑↓←→ / WASD | ◀ ▶ ▲ ▼ |
| Bieg (pieszo) | Shift lub Spacja | BIEG |
| Powrót na najbliższą drogę | R | R |
| Minimapa | M | M |
| Dźwięk | N | ♪ |
| Przybliż / oddal | kółko myszy, + / − | dwa palce |

## Plany

- płoty, ławki i inne drobne obiekty,
- noc i światła latarni,
- więcej misji i kolejne „rozdziały” po osiągnięciu celów punktowych.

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
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/). Dotyczy plików w `data/`, `map/` i `game/map.json`.## 0.18 – komis na Leśnej

- Obok domu przy Leśnej (nr 365) działa komis kradzionych aut: wyścigówki, sportowe, terenówki i motory.
- Do aut na placu nie wsiądziesz – podejdź pieszo do budki komisu, wciśnij E i kup z listy (ceny w punktach).
- Co jakiś czas ktoś kupuje auto i odjeżdża, a na plac przyjeżdża nowy towar.
- Nowe pojazdy: Wyścigówka i Motor.

## 0.93 – mysz rusza kamerą w 3D

W 3D ruch myszą (po złapaniu kliknięciem) obraca kamerę wokół postaci lub auta – w bok, wyżej, niżej – bez zmiany kierunku jazdy czy marszu. Działa też w aucie. Środkowy przycisk wraca kamerą za plecy.

## 0.92 – większy zasięg sklepów, wyraźniejsze zdjęcie lotnicze

Sklep z bronią, komis, MFC, lotnisko: do 8 m; czarny rynek, przebieralnie, górka, stok, skocznia: 6 m; mini-gry 5 m. Gdy tuż obok stoi auto, E nadal do niego wsiada. Mniej „śniegu” na zdjęciu lotniczym.

## 0.91 – prawdziwe zdjęcie lotnicze w 3D

Ortofotomapa Ciechowa z Geoportalu (GUGiK) jako ziemia w trybie 3D, zimą przyprószona śniegiem. Źródłowe ćwiartki w `geo/`, złożona mapa w `game/tex/orto.jpg`. Przełącznik w ustawieniach: „3D: prawdziwe zdjęcie lotnicze Ciechowa”.

## 0.90 – szybsza postać

Chód +50% (1,9 → 2,85 m/s), bieg +20% (5,2 → 6,24 m/s).

## 0.89 – lepsze modele 3D (etap 2)

Drzewa we wsi: bujne korony z kilku brył, ciemniejsze od spodu; w lesie piętrowe świerki. Ludzie: zaokrąglone ciało, ręce i nogi, szyja, oczy, buty. Drzewa i pnie rzucają cienie.

## 0.88 – lepsza grafika 3D (etap 1)

Zdjęciowe tekstury (asfalt, śnieg, trawa, ściółka leśna, beton, tynk, dachówka) – CC0 z Poly Haven (polyhaven.com), w `game/tex/`. Prawdziwe miękkie cienie od słońca (budynki, drzewa, auta, latarnie) i niebo z chmurami. W ustawieniach: „3D: tekstury ziemi i dróg” oraz „3D: cienie i chmury” (na telefonach domyślnie wyłączone).

## 0.87 – atomówka niszczy wszystkie auta

Fala uderzeniowa bomby atomowej z B-52 niszczy każde auto na mapie (nie tylko w promieniu 160 m). Ludzie jak wcześniej: dorośli się przewracają, dzieci uciekają.

## 0.86 – baza wojskowa

W losowym pustym miejscu daleko od wsi: ogrodzona baza z hangarami, koszarami i wieżą, 4 czołgi, 4 wojskowe auta, Apache, pas startowy z A-10, F-35 i F-16. 24 żołnierzy w zielonych mundurach (bardzo celni), 5 wyrzutni przeciwlotniczych z rakietami samonaprowadzającymi (5 trafień = zestrzelenie). Po 2 minutach z dala od bazy wszystko wraca.

## 0.85 – zdrowie i głód

Paski zdrowia i głodu w HUD. Po utracie zdrowia odrodzenie na lotnisku. Głód spada z ruchem, przy zerze zabiera zdrowie; dania w MFC go uzupełniają.

## 0.84 – większe wybuchy Lancastera

Wybuch bomby z Lancastera ma 29 m średnicy zamiast 22 m.

## 0.83 – samoloty na płycie lotniska

E przy samolocie wystawionym na sprzedaż otwiera sklep lotniska (wcześniej nic się nie działo).

## 0.82 – poprawka: podchodzenie do samolotów

Samoloty z dużą rozpiętością skrzydeł odpychały pieszego z kilkunastu metrów. Teraz zderzenie liczy się po kadłubie.

## 0.81 – Avro Lancaster

Nowy bombowiec na lotnisku (1 000 000). Trzymasz Spację – bomba co 0,5 s spada prosto spod kadłuba; lewy przycisk myszy – karabin.

## 0.80 – karabin pod lewym przyciskiem myszy

W każdym samolocie lewy przycisk myszy strzela z karabinu, także w widoku 3D.

## 0.79 – nowe samoloty bojowe

Na lotnisku do kupienia: Spitfire, P-51 (karabiny), MiG-29, A-10, Typhoon, Su-57, F-35 (rakiety + karabin), AC-130 (bomby + karabin). Spacja – broń główna, Ctrl/X/LPM – karabin.

## 0.78 – bunkier bez wyrzutni

Usunięte wyrzutnie rakiet przy bunkrze; zostali strażnicy z pistoletami.

## 0.77 – MFC

Lokal MFC między ulicami Dębową, Malinową i Jagodową: menu (spaghetti cuponesa, box mix, frytki z serem, zestaw szefa) z efektami w grze, trzech kucharzy do poznania (przed wejściem i w środku), szyld w 2D i 3D. Budynek jest niezniszczalny.

## 0.76 – bunkier w lesie

Polana w lesie z bunkrem: 15 strażników z pistoletami (10 na zewnątrz, 5 w środku), 3 wyrzutnie rakiet, ogrodzenie z bramą. W bunkrze 2 wojskowe łaziki i czołg do zabrania, skarbiec (500 000 pkt, kamizelka, kody: milion, gwiazdki, tesla, czolg, zycie, bunkier) i limitowany SR-70 Blackbird w malowaniu piernikowym z porożem i czerwonym nosem renifera – do zdobycia do 31 grudnia, potem do odebrania na lotnisku. Strażnicy wracają po 2 minutach, gdy odejdziesz daleko. 2D i 3D.

## 0.75 – zjazdy i skoki w pełnym 3D

Zjazd na sankach, nartach i snowboardzie oraz skok narciarski są renderowane w 3D (three.js): stok z choinkami, bramkami i skoczniami, skocznia z wieżą 2000 m, rozbiegiem, zeskokiem i kibicami. Kamera jedzie za zawodnikiem.

## 0.74 – stok i skocznia w 3D

Stok leży między górką a skocznią. Skocznia w 3D: wieża startowa, rozbieg na podporach z barierkami, wyprofilowany zeskok z znacznikami.

## 0.72 – stok narciarski i skocznia

Obok górki saneczkowej: stok (5000 m wysokości, 3 km zjazdu) z 8 parami nart i snowboardów do kupienia i ulepszania oraz skocznia z wieżą 2000 m i mini-grą skoku (odbicie, sylwetka, telemark).

## 0.71 – górka saneczkowa

Na północnym skraju wsi: górka 2000 m wysokości i 2 km zjazdu. 6 rodzajów sanek do wypożyczenia lub kupienia (3 z napędem), ulepszenia płóz, aerodynamiki i napędu, punkty za każdy zjazd (bramki, skoki, prędkość, czas).

## 0.70 – Tesla wyróżnia się

Własny wygląd Tesli Roadster: czerwony lakier, czarny szklany dach, listwy LED, logo T i niebieska poświata pod autem (2D i 3D).

## 0.69 – płomienie z kół Tesli

W locie z kół Tesli Roadster buchają płomienie (2D i 3D).

## 0.68 – kamera za latającą Teslą

W 3D kamera leci tuż za Teslą i nad nią, bez opóźnienia przy wznoszeniu.

## 0.67 – Tesla lata wysoko

Trzymanie Spacji wznosi Teslę na wysokość samolotów, Q – w dół i lądowanie.

## 0.66 – latająca Tesla Roadster

U Franka (Leśna 39) można kupić Teslę Roadster za 2 000 000 pkt. Spacja – start w powietrze, Q/F – wyżej/niżej, Spacja – lądowanie.

## 0.65 – szybszy Ratte

Landkreuzer P.1000 Ratte jeździ do 70 km/h.

## 0.64 – czarny rynek w 3D

- Polana w lesie bez drzew, namiot moro, lada ze sprzedawcą, skrzynki, beczki, siatka maskująca i migające ognisko ze światłem.

## 0.63 – czarny rynek

- Głęboko w lesie (punkt najdalej od dróg) obozowisko z namiotem i ogniskiem – czarny rynek (E).
- Landkreuzer P.1000 Ratte (15 000 000 pkt): 35 m, dwa działa 280 mm (Spacja), karabin (Ctrl/X), miażdży wszystko, przy przejechaniu kogoś – policja.
- Wojskowy łazik z karabinem (400 000), RPG-7 (300 000, 6 rakiet), dynamit (200 000, 5 lasek, ogromny wybuch), kamizelka kuloodporna (250 000, połowa trafień od wojska).

## 0.62 – prezent na Boże Narodzenie

- 25 grudnia (według daty na urządzeniu gracza) każdy dostaje raz 10 000 000 pkt z napisem „Wesołych Świąt!” od twórców. W inne dni nic.

## 0.61 – helikoptery wojskowe

- Przy wszystkich gwiazdkach przylatują wojskowe helikoptery (do 2 naraz, kolejne co ok. 14 s): krążą nad tobą, strzelają z karabinu i rakietami. Auto się psuje, pieszo po kilku trafieniach – „ZESTRZELONY!”, tracisz życie i budzisz się pod kościołem.
- Można je zestrzelić (broń, działo czołgu, rakiety) – 10 000 pkt. Przy szkole, przedszkolu i dzieciach nie strzelają. Gdy gwiazdki spadną, odlatują.

## 0.60 – czołg a policja

- Przejechanie kogoś czołgiem = od razu 3 gwiazdki policji (nawet gdy nikt nie patrzy), kolejne ofiary dokładają gwiazdki.

## 0.59 – czołg u Franka

- W komisie u Franka czołg za 5 000 000 pkt. Kupiony zostaje w zapisie gry – potem „Wyprowadź czołg”, Franek podstawia go na ulicę (zawsze tylko jeden).

## 0.58 – przebieralnia

- Dwie przebieralnie (przy Dino i przy świetlicy, różowa budka z wieszakiem, E).
- Stroje: Święty Mikołaj (czapka, broda, pas), elf, renifer Rudolf (rogi, czerwony nos), bałwan (cylinder, marchewka), garnitur, dres z paskami, strażak. Kupujesz raz, zakładasz kiedy chcesz.
- Dowolny kolor koszulki i spodni, buty (3000 pkt) w dowolnym kolorze albo boso. Widać w 2D i 3D, zapisuje się w grze.

## 0.57 – lądowanie śmigłowcem, jeden samolot

- Śmigłowiec: Q – w górę, F – w dół. Można wylądować na płaskim terenie (na budynku się nie da). Za szybkie przyziemienie = twarde lądowanie.
- Na lotnisku stoi tylko jedna twoja maszyna: gdy wyprowadzasz nowy samolot lub śmigłowiec, poprzedni wraca do hangaru.

## 0.55 – B-52 z bombą atomową

- Na lotnisku B-52 Stratofortress za 5 000 000 pkt. Spacja zrzuca bombę atomową (raz na 30 s).
- Błysk, grzyb, fala uderzeniowa przez całą wieś: wszystkie budynki, które da się zniszczyć, padają (szkoła, przedszkole, kościół, kaplica, warsztat Grzechu i inne chronione stoją). Dorośli przewracają się i wstają, dzieci uciekają. Przy szkole i dzieciach zrzut jest zablokowany.
- Budynki powoli odbudowują się poza zasięgiem wzroku.

## 0.52 – święta

- Śnieg na całej mapie (pola, łąki, las, dachy, korony drzew), padające płatki śniegu.
- Co czwarte drzewo we wsi to choinka z bombkami, migającymi lampkami i gwiazdą.
- W nocy w domach palą się światła, a na krawędziach dachów migają kolorowe lampki.
- Auta mają girlandy z lampkami i wieniec na masce (w nocy świecą).
- Potwory z Nawiedzarki noszą czapki Mikołaja.
- Wszystko w 2D i 3D. Przełącznik `XMAS` w game.js.

## 0.50 – twórcy

- W lewym górnym rogu mapy, namalowane na ziemi: „Twórcy gry: Filip K · Franek H” (widać w 2D i 3D).

## 0.49 – paintball

- Pole do paintballa między torem kartingowym a lotniskiem: nadmuchiwane bunkry, siatka, bazy drużyn.
- Co 3 minuty mecz 5 na 5 (niebiescy kontra czerwoni), 2 minuty. Stań pieszo na boisku przed startem, a grasz w niebieskich: strzelasz farbą, trafiony = odpadasz. Wygrana 5000 pkt + 800 za trafienie.

## 0.48 – nowe misje

- „Pieniądze z tacy” (ksiądz): kukiriniarz ukradł tacę – potrąć go, zbierz pieniądze i oddaj pod kościół.
- „Paliwo na lotnisko” (Grzechu → terminal) i „Rower ministranta” (pościg za złodziejem roweru).

## 0.47 – Apache i B-2

- Na lotnisku: śmigłowiec szturmowy AH-64 Apache (350 000 pkt; startuje z lądowiska H, Spacja – rakiety, Ctrl/X/LPM – karabin) i bombowiec B-2 Spirit (800 000 pkt; latające skrzydło, Spacja – bomby).
- Przy szkole, przedszkolu i dzieciach broń jest zablokowana.

## 0.46 – Lotnisko Ciechów

- Lotnisko na polu na zachód od wsi: pas 600 m (oznaczenia 18/36, światła krawędziowe nocą, rękaw wiatru), płyta postojowa, terminal i hangar (nie do zniszczenia).
- W terminalu (E) salon samolotów: Cessna 172 (50 000), Boeing 737 (200 000), F-16 (300 000), F-22 Raptor (500 000). Kupione samoloty zostają w zapisie – można je wyprowadzać na pas.
- Lot: rozbieg do prędkości startu, potem samolot sam się wznosi; ↓ – zniżanie i hamowanie, ←/→ – skręt z przechyłem, Shift – dopalacz; za wolno = przeciągnięcie. Lądowanie za szybko, w lesie, na wodzie albo w budynek = katastrofa; udane lądowanie na pasie daje punkty. Myśliwce strzelają rakietami (Spacja).
- Modele 2D i 3D (kadłub, skrzydła, usterzenie, silniki 737, podwójne stateczniki F-22, chowane podwozie, płomień silnika); kamera 3D oddala się i podnosi razem z samolotem.

## 0.45 – dopalacz

- Każdy pojazd gracza ma dopalacz: Shift (na telefonie przycisk 🔥) przy wciśniętym gazie – 2× wyższa prędkość maksymalna i dużo mocniejsze przyspieszenie, płomień z wydechu.
- Starcza na 4 s, potem ładuje się 8 s (pasek nad prędkościomierzem). Działa też w śmigłowcu, a ogranicznik Surrona na asfalcie rośnie do 300 km/h.

## 0.44 – bike park pod lasem

- Bike park przy skrzyżowaniu Leśnej i Dębowej, pod lasem: pętla z ubitej ziemi, 7 drewnianych hop i duża skocznia.
- W bike parku Spacja = skok na każdym pojeździe (oprócz czołgu, armaty, autobusu, ciężarówki i śmigłowca); hopy wybijają wyżej, Spacja na krawędzi hopy – jeszcze wyżej.
- W powietrzu ←/→ obraca pojazd; 360° daje mnożnik punktów, krzywe lądowanie = gleba.
- Punkty za czas lotu i wysokość; w 2D pojazd w powietrzu rośnie i rzuca odsunięty cień, w 3D leci nad skoczniami.

## 0.43 – tor kartingowy

- Asfaltowy tor (ok. 310 m) z krawężnikami, oponami i szachownicą startu na polu na południe od jeziora; budynek toru i wypożyczalnia gokartów (2 darmowe gokarty).
- Pięciu kierowców NPC jeździ po torze cały czas (treningowo), każdy z innym stylem.
- Co 5 minut wyścig na 3 okrążenia: odliczanie, pola startowe, licznik okrążeń, pozycji i czasu. Gracz dołącza, jeśli siedzi w gokarcie przy torze, gdy rusza odliczanie; nagrody 15 000 / 7 000 / 3 000 pkt.
- Gokart w 2D i 3D (niska rama, boczne osłony, kierownica, kierowca w kasku).

## 0.42 – płonące wraki

- Zniszczone pojazdy naprawdę płoną: płomienie, czarny dym, po ok. pół minuty przygasają i dymią coraz jaśniej (w 2D i 3D).
- Pojazdy na baterię (Surron Ultra Bee T, Kukirin, hulajnogi) przy zniszczeniu wybuchają snopem iskier, a w ogniu co chwilę strzelają ogniwa baterii.
- Rozbity Kukirin (powyżej 160 km/h) zostaje na miejscu jako płonący wrak.
- W 3D rozbite jednoślady przewracają się na bok.

## 0.41 – Surron Ultra Bee T u Franka

- W komisie u Franka zawsze stoi elektryczny cross Surron Ultra Bee T (55 000 pkt).
- Poza drogą (pole, las, łąka, droga polna) rozpędza się do ok. 300 km/h; na asfalcie ogranicznik trzyma 150 km/h.
- Własny wygląd w 2D (wąski cross, terenowe opony, tablica startowa) i w 3D (bateria, wysokie widelce, błotniki); jeździec siedzi na siodle.

## 0.40 – stanowisko spinningowe

- Drugie stanowisko na Jeziorze Ciechowskim: drewniany podest na południowym brzegu, tylko na spinning.
- Wędka spinningowa za darmo w przystani. E – rzut przynętą, klikanie E prowadzi przynętę do brzegu; w trakcie może uderzyć drapieżnik – E i hol.
- Drapieżniki: szczupak, okoń, sum oraz nowe – sandacz (ciemne pręgi) i boleń (srebrny); czasem zaczepiona gałąź. Sandacz i boleń tylko na spinning.

## 0.39 – Jezioro Ciechowskie i wędkowanie

- Nowe jezioro na polu na zachód od wsi, przy lesie, z pomostem i przystanią wędkarską (budka nie do zniszczenia).
- W przystani darmowa wędka; łowi się z brzegu lub pomostu: E – zarzut, spławik nurkuje → E – zacięcie, potem klikanie E – holowanie. Ruszenie się zrywa żyłkę.
- 10 gatunków o różnym wyglądzie (płoć, okoń, karaś, leszcz, karp, lin, szczupak, pstrąg tęczowy, sum, złota rybka) + stary kalosz; ceny wg wagi; nocą częściej sumy.
- Siatka na 25 ryb, skup w przystani, atlas ryb z rekordami.
- 3D: niecka jeziora w terenie, błyszcząca tafla wody, drewniany pomost, wędka w rękach, żyłka i spławik.

## 0.38 – realistyczne trzymanie broni w 3D

- Modele 3D pistoletu, strzelby, pistoletu maszynowego i granatnika w rękach postaci.
- Pistolet trzymany oburącz na wyprostowanych rękach, broń długa przyłożona do ramienia (prawa ręka na chwycie, lewa pod lufą).
- Odrzut przy strzale; schowana broń: pistolet przy biodrze, długa na plecach.
- Postacie mają dłonie.

## 0.37 – jeźdźcy siedzą na siodełku

- W 3D rowerzyści, motocykliści i kierowcy quada siedzą nisko na siodełku (już nie „lewitują”); na hulajnogach i Kukirinie stoją na podeście.

## 0.36 – realistyczne pojazdy w 3D

- Auta mają prawdziwe sylwetki (sedan, terenówka, sportowe, wyścigówka z lotką, autobus, ciężarówka z kontenerem, monster truck), szyby, słupki, zderzaki, grill, tablice, lusterka, reflektory i tylne światła (świecą nocą, stop przy hamowaniu).
- Koła z oponą i felgą kręcą się w czasie jazdy. Lakier metaliczny odbija niebo, wraki są matowe i ciemne.
- Radiowóz: biały z niebieskim pasem i kogutem. Nowe modele traktora, kładu, motocykla, roweru, hulajnóg, czołgu i helikoptera.

## 0.35 – cmentarz i las w 3D

- Cmentarz w 3D: rzędy grobów z płytą, pomnikiem albo krzyżem i zniczem/kwiatami, z alejkami co kilka rzędów, ustawione wzdłuż muru.
- Lasy w 3D gęsto zarośnięte drzewami iglastymi (co ok. 6,5 m, rysowane do 280 m od gracza). Drzewa w lesie są tylko ozdobą – nie zatrzymują auta.

## 0.33 – prawdziwy teren w 3D

- Tryb 3D ma rzeźbę terenu z prawdziwych danych wysokościowych (Terrarium / AWS Open Data: SRTM, EU-DEM i inne), siatka co 8 m, lekko wygładzona. Na mapie różnica wysokości to ok. 32 m (118–150 m n.p.m.), najwyżej na wschodnim skraju.
- Ziemia, drogi, budynki, drzewa, latarnie, auta (przechylają się na zboczach), ludzie i kamera idą za terenem. Fizyka jazdy zostaje płaska.
- Dane: `game/terrain.json`, skrypt `tools/fetch_terrain.py`.

## 0.32 – Ewa Makowiec

- Na dachu Dino, od strony Średzkiej, stoi Ewa Makowiec i co minutę śpiewa swoją piosenkę (`sounds/ewa1.mp3`, głośniej im bliżej, słychać do ok. 90 m). Widać ją w 2D i 3D, z podpisem nad głową.

## 0.31 – tryb 3D (test)

- Przycisk „TRYB 3D” na ekranie startowym albo klawisz `T` w grze. Symulacja zostaje ta sama, zmienia się tylko obraz (three.js, `game/game3d.js`, biblioteka w `game/vendor/`).
- Budynki z mapy OSM jako bryły z oknami i dachami (dwuspadowe, kopertowe, płaskie), kościół z wieżą, drzewa, latarnie, budki telefoniczne, auta, autobusy, ciągniki, rowery i hulajnogi, ludzie z animacją chodu, piłki, wybuchy.
- Podłoże (drogi, znaczniki misji, ślady opon, światła nocą) rysowane tak samo jak w 2D, więc wszystkie znaczniki działają.
- Noc: zapalone okna i latarnie. Kamery (`V` albo 🎥): za autem/postacią, dalej, z góry. Na telefonie gałka kieruje względem kamery.
- Słabsze urządzenia: automatycznie mniejsza rozdzielczość i rzadsze odświeżanie podłoża.

## 0.30 – mądrzejsi mieszkańcy

- Boisko: drużyny grają w ustawieniu – bramkarz w bramce, do piłki biegnie 1 zawodnik z drużyny (drugi asekuruje), reszta trzyma pozycje i przesuwa się z akcją. Strzały na bramkę przeciwnika i podania do przodu.
- Auta mają cele (dom, Dino, kościół, szkoła, przedszkole, zakłady, wyjazd ze wsi) i jadą najkrótszą trasą; parkują przy domach, zatrzymują się przy krawężniku, wyjeżdżają ze wsi.
- Skrzyżowania: pierwszeństwo drogi głównej i prawej ręki. Wyprzedzanie zaparkowanych / stojących aut, gdy przeciwny pas wolny.
- Zajechanie drogi graczowi → klakson i czasem okrzyk kierowcy. Auta zjeżdżają na bok przed radiowozem na sygnale; uciekają od strzałów i wybuchów.
- Piesi chodzą w konkretne miejsca i „wchodzą” do budynków, przechodzą przez ulicę po sprawdzeniu, czy nic nie jedzie, uciekają przed bronią w ręku i strzałami.
- Świadkowie: poszukiwanie rośnie tylko, gdy ktoś to widział. Ludzie pamiętają gracza; ksiądz, nauczycielka, żul i dzieci komentują.
- Rytm dnia i tygodnia: liczba ludzi i aut zależy od godziny, w niedzielę rano do kościoła; zegar pokazuje dzień tygodnia.

## 0.29 – cztery mini gry w Dino

- Kasjerka usunięta. Przy Dino stoją 4 znaczki 🎮: Układanie na półkach (produkt → właściwy dział, 1–4), Łap promocje (koszyk łapie produkty z metką PROMOCJA, omija zgniłe jajka i przeterminowany jogurt), Wydaj resztę (monety i banknoty, 1–8, WYDAJ/COFNIJ), Kolejka do kasy (kierowanie klientów do 3 kas, 1–3).

## 0.28 – nagrane dźwięki

- Gra wczytuje własne nagrania z `game/sounds/` (losuje wersję, lekko zmienia ton, ścisza z odległością; brak pliku = stary dźwięk syntetyczny):
  - `kierowca1-2` – „Jak jeździsz, baranie!” / „Jak jeździsz, wariacie!”, tylko przy wykroczeniach drogowych: gdy uderzysz autem w auto innego kierowcy,
  - `rower1` – „Zostaw mój rower!”, gdy zabierzesz rower,
  - `kukirin1` – „To mój kukirin, zostaw go!”, gdy zabierzesz hulajnogę,
  - `zul1` – żul pod sklepem: „Kierowniku, daj 5 zł”, nocą przy pijaczkach,
  - `krzyk1` – krzyk potrąconego lub trafionego przechodnia.

## 0.27 – zabieranie rowerów i hulajnóg

- Pieszo przy rowerzyście albo kimś na hulajnodze wciśnij E: właściciel ucieka pieszo, a ty jedziesz (rower ok. 35 km/h, hulajnoga ok. 45 km/h). Lekko podnosi poziom pościgu.

## 0.26 – kład u Franka

- W komisie u Franka zawsze stoi Kład (40 000 pkt): ok. 150 km/h, a w lesie, w polu i po trawie jedzie tak samo jak po asfalcie.
- Poprawka: dźwięk silnika nie psuł się już przy prędkościach powyżej ~215 km/h; Kukirin realnie osiąga ok. 200 km/h.

## 0.25 – mini gry

- Przy kościele, szkole, Dino i Nawiedzarce stoją znaczki 🎮. Podejdź pieszo i wciśnij E (na telefonie WEJDŹ).
- Kościół: Nietoperze na wieży (celuj i strzelaj, nie trafiaj gołębi).
- Szkoła: Ściąganie na klasówce (trzymaj spację / palec, puść gdy pani się odwraca).
- Dino: Kasjerka (skanuj towar w zielonym polu, nie skanuj ulotek).
- Nawiedzarka: Latarka (świeć w ciemności i łap duchy, nie klikaj luster).
- Wpisowe 2 000 pkt. Słabo: −5 000; średnio: +3 000; dobrze: +10 000 × mnożnik; rewelacyjnie: +25 000 × mnożnik; nowy rekord +5 000. Każdą grę można powtórzyć po 2,5 min.

## 0.23 – chowanie broni

- Klawisz L chowa i wyjmuje broń. Schowanej broni nie widać i nie da się z niej strzelić.
- Na telefonie ikonka 🔫 otwiera listę: wybór broni (z amunicją) albo „Schowaj broń”.

## 0.22 – Kukirin u Franka

- W komisie u Franka zawsze stoi elektryczna hulajnoga Kukirin (12 000 pkt), jedzie nawet 200 km/h. Uderzenie w auto lub budynek powyżej 160 km/h kosztuje życie – budzisz się pod kościołem.

## 0.21 – telefony z misjami

- Co 1–3 minuty dzwoni telefon z losową misją: kto dzwoni, o co chodzi, nagroda i czas. Wybierasz „Wchodzę w to” (1) albo „Rezygnuję” (2); po 15 s połączenie przepada. Budki nadal działają.

## 0.20 – mysz pieszo i linia celowania

- Na komputerze pieszo: kliknij w ulicę, żeby złapać mysz. Ruch myszką obraca postać, W idzie do przodu, lewy przycisk strzela, prawy działa jak E. Esc puszcza mysz.
- Z bronią w ręce od lufy biegnie cienka linia celowania; robi się czerwona, gdy auto-celowanie namierza cel.

## 0.19 – auta przy domach i super auto

- Przy części domów jednorodzinnych parkują auta mieszkańców. Losowo odjeżdżają w trasę, a inne przyjeżdżają i parkują.
- Gdzieś we wsi zawsze stoi super auto z kluczykami w stacyjce (błyszczy się). Możesz je ukraść za darmo i sprzedać w komisie u Franka (Leśna 39) za 70 000 pkt: zaparkuj przy komisie, podejdź do budki i wciśnij E. Po sprzedaży kolejne pojawi się w innym miejscu.


