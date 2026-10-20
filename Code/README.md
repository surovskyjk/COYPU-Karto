# COYPU Karto – Code

Kartografická aplikace pro mapy jízdních dob české železniční sítě z projektů COYPU. Lokální aplikace (studio) slouží ke kontrole dat, interaktivní prohlídce a exportu do **vektorového PDF**, **PNG ve vysokém rozlišení** a **samostatné HTML mapy pro WordPress / Elementor**.

*English summary at the end of this file.*

---

## 1. Požadavky a spuštění

- Windows 10/11 s Microsoft Edge (je součástí systému) nebo libovolný systém s Chrome/Chromium.
- [Node.js](https://nodejs.org) **22.18 nebo novější** (spouští TypeScript přímo, bez překladu).

Spuštění: dvojklik na **`Code/Karto.cmd`** (Windows) nebo `./karto.sh` (macOS/Linux).

Při prvním spuštění se nainstalují závislosti (`npm ci`) a sestaví se studio. Pak se otevře samostatné okno Edge (režim aplikace bez adresního řádku). Zavřením okna se Karto ukončí. Po každé aktualizaci zdrojových kódů se studio při startu sestaví znovu automaticky.

Další možnosti spuštění:

```
node src/host/main.ts --no-browser        # jen server, adresu otevřete v libovolném prohlížeči
node src/host/main.ts --data <složka>     # jiná složka s daty než Data/CZ
node src/host/main.ts --port 47800        # pevný port místo náhodného
```

## 2. Data: `Data/CZ/*.coypu`

- Karto čte soubory **COYPU formátu v2**, které obsahují položku `karto/dataset.json` (COYPU od commitu „Expres 230 preset, Os/Sp/Ex stopping patterns, scenario matrix and .coypu v2 with Karto dataset“).
- Z archivu se čte **pouze** tato položka (přes centrální adresář ZIP), ne celý `project.json`.
- Nové a změněné soubory se načtou automaticky (sledování složky). Neměněné soubory se berou z mezipaměti `Code/.cache/`.

**Stav souboru** (karta *Data*):

| Stav | Význam |
|---|---|
| `v pořádku` | jízdní doby jsou aktuální |
| `zastaralé jízdní doby` | COYPU hlásí, že se vstupy od výpočtu matice scénářů změnily (`stale`) |
| `bez jízdních dob` | v COYPU nebyla spuštěna matice scénářů |
| `bez datasetu Karto` | soubor formátu v1 – otevřete a uložte jej v aktuálním COYPU |
| `chybný soubor` | poškozený archiv nebo neplatný dataset (zpráva vysvětluje proč) |

**Co Karto z datasetu přebírá:**

- číslo, název a kategorii trati (`regional` / `national`)
- osu trati (WGS84, vzorkování 10 m)
- zastávky se staničením, obcí, počtem obyvatel a příznaky Os/Sp/Ex
- matici scénářů: rychlostní profil × vozidlo × zastavování × směr

**Jízdní doby se nepřepočítávají.** Zobrazují se hodnoty uložené v COYPU:

- `rawRunS` a `rawOriginDestS` jako teoretická doba T_raw-th
- `scheduledRunS` a `scheduledOriginDestS` jako jízdní doba podle jízdního řádu T_sch, tj. přirážky a zaokrouhlení COYPU uvedené v `scheduleSettings`

Na LOD 1 a LOD 2 se úseky mezi uzly pouze sčítají z uložených mezizastávkových úseků a pobytů. Celá trať používá přímo uloženou hodnotu O→D.

**Vozidla** se mapují na třídy RS1 / BEMU / Expres podle `config/vehicleAliases.json`. Výchozí trojice COYPU je předvyplněna.

**Slučování stanic.** Stanice se stejným názvem do 300 m se sloučí do jednoho uzlu. Ruční přejmenování pro sloučení zadejte do `Data/CZ/_karto/stationOverrides.json`:

```json
{ "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
```

## 3. Studio

| Karta | Obsah |
|---|---|
| **Mapa** | Interaktivní mapa: posun, zoom kolečkem a gesty, klávesnice (+ − šipky 0). Najetí na stanici nebo úsek zobrazí inspekční kartu. Vyhledávání trati, stanice nebo obce s přiblížením. |
| **Tisk a export** | Skladba mapového listu s živým náhledem a export PDF/PNG. |
| **HTML pro web** | Deterministický export samostatné HTML mapy pro Elementor. |
| **Data** | Stav souborů, upozornění, skrytí jednotlivých tratí a vlastní scénář pro konkrétní trať. |

**Scénář:**

- *Jednotný*: jedno vozidlo, zastavování a rychlostní profil pro všechny tratě.
- *Podle kategorie tratí*: zvlášť pro celostátní a zvlášť pro regionální dráhy. Nezařazené tratě se berou jako regionální (`network.uncategorizedAs`).

**Přepínače:**

- jízdní doba: *Jízdní řád (T_sch)* / *Teoretická (T_raw-th)*
- směr: tam (rostoucí staničení) / zpět / oba
- barvy tratí: klasická modrá / podle kategorie / podle vozidla / podle cestovní rychlosti
- vrstvy podkladu
- souřadnicový systém: S-JTSK EPSG:5514 (výchozí), ETRS89/UTM 33N, ETRS89-LAEA, Web Mercator

**Úrovně detailu podle měřítka:**

| LOD | Měřítko | Obsah |
|---|---|---|
| LOD 1 | 1 : 1 000 000 a menší | uzly a jízdní doby mezi uzly |
| LOD 2 | do 1 : 350 000 | zastavení Sp a úseky Sp |
| LOD 3 | větší než 1 : 350 000 | všechny zastávky Os a mezizastávkové doby |

Prahy lze změnit v `config/karto.config.json` → `lod`.

U každé jízdní doby je šipka, která ukazuje směr, pro který doba platí.

## 4. Tisk: PDF a PNG

V kartě *Tisk a export* nastavíte:

- papír A4–A0 a orientaci
- měřítko: přizpůsobit výřezu (zaokrouhlí se na „hezké“ měřítko) nebo pevné
- úroveň detailu: automaticky podle měřítka, nebo ručně
- roh legendy
- nadpis a podnadpis (prázdné = automaticky podle scénáře)
- autora a datum
- rozlišení PNG: 150 / 300 / 600 dpi

Tlačítkem *Převzít výřez z mapy* se použije výřez z karty Mapa.

**Mapový list obsahuje:**

- nadpis a podnadpis podle scénáře
- mapové pole s ořezem
- automatickou legendu (jen skutečně použité prvky)
- grafické a číselné měřítko (skutečné měřítko opravené o měřítkový koeficient zobrazení)
- severku natočenou na zeměpisný sever (meridiánová konvergence)
- tiráž: autor, zdroje dat, souřadnicový systém, data vytvoření a dat, verze a otisk dat

**Výstup:**

- **PDF** je vektorové: cesty, text s vloženou podmnožinou písma a tabulkové číslice.
- **PNG** má přesně rozměr papíru × dpi a vzniká vykreslením stejné vektorové stránky.

Soubory se ukládají do `Code/exports/`. Tu lze změnit v `exportFolder` a Git ji ignoruje.

## 5. HTML mapa pro WordPress / Elementor

1. Karta **HTML pro web** → zvolte výšku mapy, ovládání (plné / pevný scénář), podrobnou geometrii, hranice obcí a rychlostní profily.
2. *Vygenerovat HTML* uloží do `Code/exports/` tři soubory:
   - `<název>.elementor.html` – kód pro vložení
   - `<název>.standalone.html` – samostatná stránka (pro náhled nebo `<iframe>`)
   - `<název>.preset.json` – nastavení, ze kterého lze přesně stejný výstup vygenerovat znovu
3. *Zkopírovat kód pro Elementor* → ve WordPressu přidejte do stránky widget **HTML** a obsah vložte.

Vlastnosti exportu:

- **Bez připojení k WordPressu a bez přihlašovacích údajů.** Karto nic nenahrává; kód jen zkopírujete.
- **Samostatný:** data, program mapy i záložní písmo jsou uvnitř. Mapa nestahuje nic z internetu a nepoužívá žádné API klíče.
- **Izolovaný:** mapa běží v Shadow DOM, takže styly šablony Hello Elementor a Elementoru ji neovlivní a naopak.
- **Deterministický:** stejná data a stejný preset dají bajtově shodný soubor.
  - Neobsahuje časové razítko.
  - Pořadí je stabilní.
  - Komprese je deterministická (fflate).
  - Identifikátor instance je otisk SHA-256 obsahu.
- Opakované spuštění skriptu, například při úpravách v editoru Elementoru, mapu nevloží dvakrát. Na jedné stránce může být více map.
- Velikost se zobrazí před exportem. Výchozí doporučený limit je 1 500 kB (`export.htmlBudgetKb`). Velikost sníží vypnutí LOD 3, pevný scénář nebo méně rychlostních profilů.

**Aktualizace webu po přidání nových tratí:** vložte nové `.coypu` do `Data/CZ`, vygenerujte HTML znovu a nahraďte obsah widgetu. Bez studia lze export zopakovat z presetu:

```
node src/host/cli.ts export --format html --preset exports/coypuKarto.preset.json
```

**Písmo:**

- Na Windows se použije nainstalovaný **Bahnschrift**.
- Návštěvníci bez Bahnschriftu (macOS, iOS, Android) dostanou vložené záložní písmo **Barlow Semi Condensed** (SIL OFL, `assets/fonts/OFL.txt`).
- Bahnschrift se do webu nevkládá, protože to licence Microsoftu nedovoluje.

## 6. Podkladová mapa

`assets/basemap/basemap.json` obsahuje generalizované vrstvy ve WGS84, každou ve třech úrovních detailu. Dodaná startovní verze obsahuje **státní hranici** (Natural Earth 1:10m) a **orientační hranice krajů** (Natural Earth admin-1, oříznuté státní hranicí). Řeky, dálnice a hranice obcí doplňte z oficiálních nebo otevřených dat:

```
npm run basemap -- --regions  <kraje.shp|geojson>  --name-field NAZEV --code-field KOD --label "ČÚZK RÚIAN (CC BY 4.0)"
npm run basemap -- --municipalities <obce.shp>    --name-field NAZEV --code-field KOD --label "ČÚZK RÚIAN (CC BY 4.0)"
npm run basemap -- --rivers   <vodni_toky.shp>    --filter "<výraz mapshaper>" --label "ČÚZK Data200 (CC BY 4.0)"
npm run basemap -- --highways <silnice.shp>       --filter "<výraz mapshaper>" --label "ČÚZK Data200 (CC BY 4.0)"
```

- Vstupy mohou být SHP (s `.prj`, převede se do WGS84), GeoJSON nebo TopoJSON.
- Každá vrstva se dá doplnit samostatně. Ostatní vrstvy zůstanou zachovány.
- **Zdroje:**
  - kraje a obce: ČÚZK RÚIAN, export SHP
  - vodní toky a dálnice: ČÚZK Data200
  - alternativa pro vodní toky a dálnice: OpenStreetMap (výřez Geofabrik pro Českou republiku, vrstvy `waterways` / `roads` s filtrem např. `fclass == 'motorway'`)
- Popisek `--label` se objeví v tiráži.

## 7. Konfigurace

| Soubor | Účel |
|---|---|
| `config/karto.config.json` | Výchozí nastavení: autor, jazyk, souřadnicový systém, složky, prahy LOD, slučování stanic, výchozí scénář, limit velikosti HTML. Je verzovaný. |
| `config/karto.local.json` | Vaše změny ze studia. Neverzuje se a nikdy neobsahuje přihlašovací údaje. |
| `config/vehicleAliases.json` | Mapování názvů vozidel COYPU na RS1 / BEMU / Expres. |
| `Data/CZ/_karto/stationOverrides.json` | Ruční aliasy názvů stanic. |

Proměnné prostředí pro testy a automatizaci:

- `KARTO_LOCAL_CONFIG`: cesta k místnímu nastavení
- `KARTO_EXPORT_FOLDER`: složka exportů
- `KARTO_BROWSER`: cesta k prohlížeči

## 8. Příkazová řádka

```
node src/host/cli.ts compile [--data <složka>] [--crs EPSG:5514] [--out network.json]
node src/host/cli.ts export --format pdf|png|html --preset <preset.json> [--data <složka>] [--out <složka>]
```

Preset pro PDF/PNG má tvar tiskové úlohy studia (viz `src/core/print/printJob.ts`). Preset pro HTML je soubor `*.preset.json` z HTML exportu.

## 9. Architektura

```
src/core/     sdílené jádro bez DOM: model, scénáře, jízdní doby, LOD, scéna, popisky, SVG, legenda, vyhledávání, kodek, tisk, i18n
src/viewer/   interaktivní mapa (Canvas + SVG popisky), ovládací panel, legenda, vyhledávání, inspekční karta, styly
src/studio/   desktopové studio (vanilla TypeScript, bez UI frameworku)
src/print/    tisková stránka, kterou vykresluje headless Edge/Chromium
src/embed/    runtime exportované HTML mapy (Shadow DOM)
src/host/     Node server: čtení .coypu, kompilace sítě, projekce, export PDF/PNG/HTML, CLI
tools/        podkladová mapa, generátor syntetické sítě, lint komentářů, kontrola úniku tajemství
```

- **Jedno vykreslovací jádro** pro obrazovku, tisk i web, takže tisk odpovídá náhledu a web odpovídá studiu.
- **Rovinné zobrazení** ve zvoleném systému, výchozí S-JTSK (Křovák) s transformací WGS84 shodnou s pyproj na milimetry. Mřížka meridiánové konvergence a měřítkového koeficientu se vypočítá při kompilaci, takže prohlížeč nepotřebuje projekční knihovnu.
- **Umisťování popisků** je deterministické:
  - jména stanic v osmi polohách podle Imhofa, upřednostňují polohy kolmé k trati
  - jízdní doby vodorovně vedle svého úseku se šipkou směru
  - kolizní mřížka, priority (uzly → jízdní doby → stanice Sp → zastávky Os)
  - opravný průchod, který přesune jednoho souseda
  - v tisku navíc odkazové čáry
  - v interaktivní mapě se popisky přepočítají po skončení gesta a zachovávají předchozí polohy

## 10. Vývoj a testy

```
npm run build          # studio, tisková stránka a runtime pro HTML
npm test               # jednotkové testy (Vitest)
npm run test:e2e       # end-to-end testy (Playwright, po npm run build)
npm run check          # typecheck + ESLint + lint komentářů + kontrola tajemství + testy
```

- Testovací data: skutečný soubor COYPU v2 trati 092 (`tests/fixtures/kralupyNeratovice092.coypu`) vygenerovaný headless během COYPU (`tools/fixture/makeCoypuFixture.py`). Obce a počty obyvatel v něm jsou ilustrativní. Dále syntetická síť (`node tools/makeSyntheticNetwork.ts <složka> [kopie]`).
- Konvence:
  - camelCase pro proměnné, funkce, vlastnosti, konstanty, soubory i CSS třídy
  - komentáře jen anglicky a jednořádkové
  - kontroluje ESLint a `npm run lint:comments`

**Bezpečnost:**

- Server poslouchá jen na `127.0.0.1`, kontroluje hlavičky `Host` a `Origin` a nepovoluje CORS.
- Projekt neukládá žádná hesla, tokeny ani API klíče.
- Soubory `.env*`, `*.local.*`, klíče a certifikáty jsou v `.gitignore`.
- `npm run check:secrets` je hlídá i v obsahu.

---

## English summary

COYPU Karto turns COYPU v2 projects (`karto/dataset.json` inside each `.coypu`) into cartographic travel time maps of the Czech railway network.

- **Run:** `Code/Karto.cmd` (Node.js 22.18+). It opens the studio in a chromeless Edge window.
- **Studio:**
  - three-tier semantic zoom
  - uniform or category-based composite scenarios
  - stored raw (T_raw-th) or scheduled (T_sch) times, never recalculated
  - direction arrows
  - four track colour modes
  - search and hover inspector
  - selectable CRS (S-JTSK default)
- **Print:** vector PDF and exact-size PNG with title, legend, graphic and numerical scale, true-north arrow and colophon.
- **Web:** a deterministic, self-contained HTML snippet (Shadow DOM, embedded data and OFL fallback font, no network requests) that you paste into an Elementor HTML widget. There is no WordPress connection and no credentials are stored anywhere.
- **Basemap:** ships with the state border and approximate regions. Rivers, motorways and municipalities are built from ČÚZK or OSM data with `npm run basemap`.
- **Tests:** `npm run check` and `npm run test:e2e`.
