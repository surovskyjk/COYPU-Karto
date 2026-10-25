# Changelog

## [Unreleased]

**Jízdní doby přesně podle COYPU**

- Všechny jízdní doby v mapě, inspekční kartě, legendě, tisku i HTML se zobrazují ve formátu COYPU **mm:ss** (minuty a celé sekundy, sekundy se odříznou). Dříve se teoretické doby zaokrouhlovaly na celé sekundy (m:ss) a doby podle jízdního řádu se ukazovaly v desetinách minuty.
- Hodnoty matice scénářů se berou nezaokrouhlené z `project.json`, dataset Karto je zaokrouhluje na desetiny sekundy a zhruba každá dvacátá hodnota se pak lišila od COYPU o sekundu.
- Nově se čtou i výsledky **klasické simulace** (panel Statistika trati › Rozpis jízdní doby): celkový čas jízdy, Počátek → Cíl, jízdní řád O→D a mezistaniční časy každého vozidla.
- Zdroj jízdních dob v mapě: *Matice scénářů* nebo *Klasická simulace*, také pro jednotlivé tratě v kartě *Tratě*.
- Vybrat lze každé vozidlo z dat, i to, které nepatří do tříd RS1 / BEMU / Expres, nebo druhé vozidlo stejné třídy. Dříve se taková vozidla zahazovala.
- Nová karta **Jízdní doby**: matice scénářů a statistika trati jedné trati jako v COYPU a export matice scénářů do stejného CSV jako v COYPU.
- Shodu s COYPU ověřují testy proti referenci vytvořené přímo kódem COYPU (`tools/fixture/makeCoypuReference.py`).

**Mapa**

- Mapu lze oddálit na celé Česko i tehdy, když data obsahují jedinou trať (tlačítko **CZ**, klávesa 9). Úroveň detailu se mění podle měřítka.
- Nová podkladová mapa z jedné topologie ČÚZK INSPIRE: státní hranice, hranice krajů, **okresů** (od LOD 2) a **obcí** (LOD 3). Každá hranice se kreslí jen jednou, dvojité čáry podél státní hranice zmizely.
- **Řeky** (hlavní od LOD 1, další od LOD 2 a 3) a **dálnice** z OpenStreetMap přes Overture Maps.
- Každou vrstvu podkladu lze vypnout. U vrstev je uvedeno, od které úrovně detailu se kreslí, a legenda ukazuje viditelné vrstvy.
- Podklad se kreslí jen ve viditelném výřezu, takže hranice obcí nezpomalují posun mapy.

**English summary.** Travel times now read exactly as in COYPU: mm:ss everywhere, unrounded scenario matrix values from `project.json`, the classical simulation results, every vehicle of the data, a matrix/classical source switch and a *Travel times* tab with the COYPU matrix, track statistics and CSV export. The map zooms out to the whole of Czechia with any data, and the basemap is rebuilt from one ČÚZK boundary topology (state, region, district and municipality borders, each drawn once) with OSM rivers and motorways, every layer switchable.

## [0.1.0] - 2026-10-22

První vydání COYPU Karto, nástroje pro kartografické mapy jízdních dob na české železniční síti z projektů COYPU.

**Stažení**

- `COYPU-Karto-0.1.0-win-x64.zip`: pro Windows 10/11 x64. Obsahuje vlastní Node.js, nic se neinstaluje. Rozbalte, vložte soubory `.coypu` do `Data\CZ` a spusťte `Code\Karto.cmd`.
- `COYPU-Karto-0.1.0-portable.zip`: pro Windows, macOS i Linux s nainstalovaným Node.js 22.18 nebo novějším. Spouští se `Code/Karto.cmd` nebo `Code/karto.sh`.
- `SHA256SUMS.txt`: kontrolní součty obou archivů.

**Funkce**

- Načítání souborů COYPU v2 (`karto/dataset.json`) ze složky `Data/CZ` s automatickým znovunačtením. Jízdní doby T_raw-th a T_sch se přebírají z COYPU, nepřepočítávají se.
- Interaktivní mapa se třemi úrovněmi detailu, jednotným scénářem nebo scénářem podle kategorie tratí, šipkami směru, inspekční kartou a vyhledáváním. Volitelný souřadnicový systém, výchozí S-JTSK.
- Dva pohledy:
  - *Jízdní doby*: pět barevných režimů, včetně podle elektrizace.
  - *Síťová mapa* ve stylu mapy SŽ: hlavní a vedlejší tratě, elektrizované tratě s příčnými čárkami, úzkorozchodné čárkovaně, oranžová čísla tratí, krajská města velkými písmeny.
- Karta *Tratě*:
  - tabulka všech souborů s údaji a daty přidání a změn
  - editovatelná elektrizace a úzký rozchod (ukládá se do `Data/CZ/_karto/lineAttributes.json`)
  - filtry, řazení a export CSV
- Tisk do vektorového PDF a PNG: nadpis, automatická legenda, měřítko, severka, tiráž a detailní výřezy Praha, Ostravsko a Brno.
- Deterministický export samostatné HTML mapy pro widget HTML v Elementoru (WordPress). Mapa nemá žádné síťové požadavky a nikam se nepřipojuje.

**Bezpečnost**

- Lokální server naslouchá jen na `127.0.0.1` a kontroluje hlavičky `Host` a `Origin`.
- Aplikace neukládá žádná hesla, tokeny ani klíče.
- Balíčky se sestavují automaticky v GitHub Actions z označeného commitu:
  - archivy jsou bajtově reprodukovatelné
  - obsahují jen běhové závislosti
  - jsou zkontrolované na tajné údaje
- Přibalený Node.js je oficiální podepsané sestavení ověřené podle SHA-256.

**English summary.** First release of COYPU Karto. The Windows x64 package bundles a verified official Node.js runtime and needs no installation. The portable package needs Node.js 22.18+. Features:

- interactive travel time and network maps from COYPU v2 files
- a lines table with editable electrification and gauge flags
- vector PDF and PNG printing with detail insets
- a deterministic self-contained HTML export for Elementor
