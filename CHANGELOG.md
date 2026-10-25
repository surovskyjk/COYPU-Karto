# Changelog

## [0.1.0] - 2026-10-25

První vydání COYPU Karto, nástroje pro kartografické mapy jízdních dob na české železniční síti z projektů COYPU.

**Stažení**

- `COYPU-Karto-0.1.0-win-x64.zip`: pro Windows 10/11 x64. Obsahuje vlastní Node.js, nic se neinstaluje. Rozbalte, vložte soubory `.coypu` do `Data\CZ` a spusťte `Code\Karto.cmd`.
- `COYPU-Karto-0.1.0-portable.zip`: pro Windows, macOS i Linux s nainstalovaným Node.js 22.18 nebo novějším. Spouští se `Code/Karto.cmd` nebo `Code/karto.sh`.
- `SHA256SUMS.txt`: kontrolní součty obou archivů.

**Funkce**

- Načítání souborů COYPU v2 ze složky `Data/CZ` s automatickým znovunačtením. Trasa a stanice se berou z `karto/dataset.json`, jízdní doby nezaokrouhlené z `project.json`. Všude se zobrazují ve formátu COYPU **mm:ss**.
- Teoretické doby odpovídají přesně COYPU. Doby podle jízdního řádu se počítají pravidly COYPU. Každá je násobkem kroku zaokrouhlení (např. 30 s) a není kratší než čistá jízdní doba: úsek, sloučený úsek i celá trať. Stejné hodnoty ukazuje COYPU s úpravou `Code/tools/fixture/coypuScheduleGrid.patch`.
- Zdroj jízdních dob: *Matice scénářů* nebo *Klasická simulace* (panel Statistika trati › Rozpis jízdní doby), pro celou mapu i pro jednotlivé tratě. Vybrat lze každé vozidlo z dat, i mimo třídy RS1 / BEMU / Expres.
- Interaktivní mapa se třemi úrovněmi detailu, jednotným scénářem nebo scénářem podle kategorie tratí, šipkami směru, vyhledáváním a inspekční kartou s maximální dosaženou rychlostí úseku. Mapu lze vždy oddálit na celé Česko (tlačítko **CZ**, klávesa 9). Volitelný souřadnicový systém, výchozí S-JTSK.
- Podkladová mapa z jedné topologie ČÚZK INSPIRE: státní hranice, hranice krajů, okresů (od LOD 2) a obcí (LOD 3), každá hranice se kreslí jen jednou. Řeky a dálnice z OpenStreetMap přes Overture Maps. Každou vrstvu lze vypnout.
- Dva pohledy:
  - *Jízdní doby*: pět barevných režimů, včetně podle elektrizace.
  - *Síťová mapa* ve stylu mapy SŽ: hlavní a vedlejší tratě, elektrizované tratě s příčnými čárkami, úzkorozchodné čárkovaně, oranžová čísla tratí, krajská města velkými písmeny.
- Karta *Tratě*:
  - tabulka všech souborů s údaji a daty přidání a změn
  - editovatelná elektrizace a úzký rozchod (ukládá se do `Data/CZ/_karto/lineAttributes.json`)
  - filtry, řazení a export CSV
- Karta *Jízdní doby*: matice scénářů a statistika trati jedné trati jako v COYPU, s pobytem podle jízdního řádu a maximální rychlostí úseků, a export matice scénářů do stejného CSV jako v COYPU.
- Tisk do vektorového PDF a PNG: nadpis, automatická legenda, měřítko, severka, tiráž a detailní výřezy Praha, Ostravsko a Brno.
- Deterministický export samostatné HTML mapy pro widget HTML v Elementoru (WordPress). Mapa nemá žádné síťové požadavky a nikam se nepřipojuje.

**Změny proti sestavení z 22. 10. 2026**

- Jízdní doby se zobrazují ve formátu COYPU mm:ss (minuty a celé sekundy, sekundy se odříznou). Dříve se teoretické doby zaokrouhlovaly na celé sekundy a doby podle jízdního řádu se ukazovaly v desetinách minuty.
- Hodnoty matice scénářů se berou nezaokrouhlené z `project.json`. Dataset Karto je zaokrouhluje na desetiny sekundy a zhruba každá dvacátá hodnota se pak lišila od COYPU o sekundu. Shodu s COYPU ověřují testy proti referenci vytvořené přímo kódem COYPU.
- Nově se čtou výsledky klasické simulace a všechna vozidla z dat, dříve se vozidla mimo tři třídy zahazovala.
- Mapu lze oddálit na celé Česko i s jedinou tratí v datech.
- Nová podkladová mapa bez dvojitých hranic, s okresy, obcemi, řekami a dálnicemi. Podklad se kreslí jen ve viditelném výřezu.
- Jízdní doby podle jízdního řádu jsou vždy v celých krocích zaokrouhlení a nikdy nejsou kratší než čistá jízdní doba. Dříve se u Os s mnoha krátkými úseky (např. trať 110 Kralupy – Louny) úseky vůbec nezaokrouhlovaly (02:51, 08:09) a zbytek pobytů 15 s se přičítal jednomu úseku.
  - Celá jízda s přirážkami se dál zaokrouhluje jednou, takže se zaokrouhlení úseků nesčítá.
  - Každý úsek dostane svou čistou dobu zaokrouhlenou nahoru. Pobyt 15 s se zaokrouhlí na 0 s, pokud ho pokryje následující úsek, jinak na 30 s.
  - Doba O→D se prodlouží jen tehdy, když se do ní úseky nevejdou, a to o nejmenší potřebný počet kroků. Na trati 110 jde o polovinu jízd Os, o 30 s nebo 60 s.
  - Stejná pravidla pro COYPU jsou v `Code/tools/fixture/coypuScheduleGrid.patch`.
- Inspekční karta úseku a karta *Jízdní doby* ukazují maximální dosaženou rychlost úseku. U klasické simulace se odečte z uložené rychlosti. U matice scénářů ji ukládá COYPU s úpravou výše, starší soubory ji nemají.

**Bezpečnost**

- Lokální server naslouchá jen na `127.0.0.1` a kontroluje hlavičky `Host` a `Origin`.
- Aplikace neukládá žádná hesla, tokeny ani klíče.
- Balíčky se sestavují automaticky v GitHub Actions z označeného commitu:
  - archivy jsou bajtově reprodukovatelné
  - obsahují jen běhové závislosti
  - jsou zkontrolované na tajné údaje
- Přibalený Node.js je oficiální podepsané sestavení ověřené podle SHA-256.

**English summary.** First release of COYPU Karto. The Windows x64 package bundles a verified official Node.js runtime and needs no installation. The portable package needs Node.js 22.18+. Features:

- interactive travel time and network maps from COYPU v2 files, zoomable to the whole of Czechia
- travel times exactly as COYPU shows them (mm:ss, unrounded values from `project.json`), from the scenario matrix or the classical simulation, for every vehicle in the data
- every scheduled time a whole rounding step and never below the raw time (sections, merged sections and whole runs). The run is rounded once and raised only when it cannot hold every section rounded up. This matches COYPU with `Code/tools/fixture/coypuScheduleGrid.patch`.
- the highest simulated speed of each section in the hover card and the *Travel times* tab
- a *Travel times* tab with the COYPU scenario matrix, track statistics and the COYPU CSV export
- a basemap from one ČÚZK boundary topology (state, region, district and municipality borders, each drawn once) with OSM rivers and motorways, every layer switchable
- a lines table with editable electrification and gauge flags
- vector PDF and PNG printing with detail insets
- a deterministic self-contained HTML export for Elementor

This build replaces the 0.1.0 build of 22 October 2026.
