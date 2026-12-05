# Changelog

## [0.1.3] - 2026-12-05

COYPU Karto 0.1.3 opravuje uvedení zdrojů mapových dat a aktualizuje vývojové nástroje.

**Stažení**

- `COYPU-Karto-0.1.3-win-x64.zip`: pro Windows 10/11 x64. Obsahuje vlastní Node.js, nic se neinstaluje. Rozbalte, vložte soubory `.coypu` do `Data\CZ` a spusťte `Code\Karto.cmd`. Při aktualizaci stačí archiv rozbalit přes starou složku, data a nastavení zůstanou.
- `COYPU-Karto-0.1.3-portable.zip`: pro Windows, macOS i Linux s nainstalovaným Node.js 22.18 nebo novějším. Spouští se `Code/Karto.cmd` nebo `Code/karto.sh`.
- `SHA256SUMS.txt`: kontrolní součty obou archivů.

**Zdroje mapových dat**

- `THIRD_PARTY_NOTICES.txt` v balíčcích uváděl podkladovou mapu chybně jako Natural Earth (volné dílo). Oznámení se nyní sestavuje ze zdrojů zapsaných ve vrstvách podkladové mapy: ČÚZK INSPIRE (CC BY 4.0) a OpenStreetMap (ODbL) prostřednictvím Overture Maps, s odkazy na licence.
- Aplikace uvádí zdroje mapových dat pod legendou, stejně jako tisk a HTML export.
- README popisuje licenci kódu a zdroje dat.
- Uživatelská příručka v angličtině a češtině je v `docs/manual`.

**Bezpečnost**

- Vývojové nástroje (ESLint 10.16.0, typescript-eslint 8.74.0 a jejich závislosti) jsou aktualizované kvůli bezpečnostním upozorněním v `cross-spawn` a `minimatch`. Týkají se jen vývoje, do balíčků se nedostanou; běhové závislosti jsou beze změny.

**English summary.** COYPU Karto 0.1.3. The `THIRD_PARTY_NOTICES.txt` of the packages wrongly named the basemap as Natural Earth (public domain). The notice is now built from the sources recorded in the basemap layers: ČÚZK INSPIRE (CC BY 4.0) and OpenStreetMap (ODbL) through Overture Maps, with licence links. The application credits the map data under its legend, as prints and the HTML export already did, the README describes the code licence and the data sources, and a user manual in English and Czech is in `docs/manual`. The development tools (ESLint, typescript-eslint and their dependencies) are updated for security advisories in `cross-spawn` and `minimatch`; they are not shipped, and the runtime dependencies are unchanged.

## [0.1.2] - 2026-11-04

COYPU Karto 0.1.2 čte nové kategorie tratí z COYPU: regionální, celostátní, TEN-T a kategorie definované uživatelem.

**Stažení**

- `COYPU-Karto-0.1.2-win-x64.zip`: pro Windows 10/11 x64. Obsahuje vlastní Node.js, nic se neinstaluje. Rozbalte, vložte soubory `.coypu` do `Data\CZ` a spusťte `Code\Karto.cmd`. Při aktualizaci stačí archiv rozbalit přes starou složku, data a nastavení zůstanou.
- `COYPU-Karto-0.1.2-portable.zip`: pro Windows, macOS i Linux s nainstalovaným Node.js 22.18 nebo novějším. Spouští se `Code/Karto.cmd` nebo `Code/karto.sh`.
- `SHA256SUMS.txt`: kontrolní součty obou archivů.

**Kategorie tratí podle COYPU**

- Karto čte nové kategorie tratí z COYPU: regionální, celostátní, TEN-T a kategorie definované uživatelem. Kód kategorie se čte bez ohledu na velikost písmen, diakritiku a oddělovače. Vlastní kategorie se čte z kódu `custom` s názvem v `lineCategoryLabel` nebo přímo z názvu, volitelně s barvou v `lineCategoryColor`. Starší soubory s kategorií „celostátní/TEN-T“ se čtou jako celostátní.
- Scénář *Podle kategorie tratí* má skupinu pro každou kategorii v datech. TEN-T přebírá volbu celostátních a vlastní kategorie volbu regionálních drah, dokud se pro ně nezvolí jiná.
- Panel *Zobrazení* má zaškrtávátko pro každou kategorii. Uložená nastavení starších verzí platí dál.
- Barvy *podle kategorie*: TEN-T karmínová a nejsilnější, celostátní tmavě modrá, regionální modrá, vlastní kategorie vlastní barvou, nezařazené šedá. V síťové mapě jsou TEN-T i celostátní tratě hlavní.
- Kategorie ukazuje karta *Tratě* (sloupec, filtr, řazení), inspekční karta, legenda a podtitul tisku. HTML export je kvůli kategoriím ve verzi kódování 4.

**English summary.** COYPU Karto 0.1.2. Karto reads the new COYPU line categories: regional, national, TEN-T and user-defined ones (code `custom` with the name in `lineCategoryLabel`, or the name itself, with an optional `lineCategoryColor`). The composite scenario has a group per category, TEN-T following the national and user-defined categories the regional choice until set. Every category can be shown or hidden and has its own colour, TEN-T and national lines are main lines in the network view, and the lines table, hover card, legend and print subtitle name the categories.

## [0.1.1] - 2026-11-02

COYPU Karto 0.1.1 přidává jízdní dobu mezi dvěma stanicemi, nabízí jen volby, pro které mají data výsledky, a ukazuje maximální rychlost úseků z matice scénářů COYPU.

**Stažení**

- `COYPU-Karto-0.1.1-win-x64.zip`: pro Windows 10/11 x64. Obsahuje vlastní Node.js, nic se neinstaluje. Rozbalte, vložte soubory `.coypu` do `Data\CZ` a spusťte `Code\Karto.cmd`. Při aktualizaci stačí archiv rozbalit přes starou složku, data a nastavení zůstanou.
- `COYPU-Karto-0.1.1-portable.zip`: pro Windows, macOS i Linux s nainstalovaným Node.js 22.18 nebo novějším. Spouští se `Code/Karto.cmd` nebo `Code/karto.sh`.
- `SHA256SUMS.txt`: kontrolní součty obou archivů.

**Jízdní doba mezi stanicemi**

- Nový nástroj **A–B** v mapě (studio i HTML export): výchozí a cílová stanice se zvolí kliknutím v mapě nebo napsáním názvu.
- Karto najde nejrychlejší spojení po tratích s výsledky aktuálního scénáře v obou směrech, s přestupy ve sdílených stanicích (bez času na přestup).
- Panel ukáže jízdní dobu podle JŘ i teoretickou, vzdálenost, cestovní rychlost, přestupy a jednotlivé jízdy s maximální rychlostí. Trasa se v mapě zvýrazní.

**Volby jen z dat**

- Vozidlo, zastavování a rychlostní profil nabízejí jen to, pro co mají načtené soubory COYPU výsledky. Profily, pro které vozidlo není homologováno, se nenabízejí, zastavování bez dat je přeškrtnuté.
- Volba, kterou data nemají, se přepne na nejbližší dostupnou. Když má volba výsledky jen u části tratí, panel to uvede.
- Stejně se omezuje vlastní scénář trati v kartě *Tratě*.

**Maximální rychlost z COYPU**

- COYPU od commitu `9d67c0c` ukládá maximální dosaženou rychlost každého úseku matice scénářů. Karto ji ukazuje v inspekční kartě, v kartě *Jízdní doby* a v nástroji A–B.
- Testovací soubor trati 092 je znovu vytvořený tímto COYPU. Karto se shoduje s hodnotami, které COYPU uložil: úseky, pobyty a doba O→D podle JŘ i maximální rychlosti.
- Soubor `Code/tools/fixture/coypuScheduleGrid.patch` je odstraněn, COYPU úpravu obsahuje.

**English summary.** COYPU Karto 0.1.1. A travel time tool (**A–B**) finds the fastest connection between two stations picked on the map or typed, over the lines with results of the current scenario, and shows both times, distance, speed and the rides on a highlighted route. The scenario inputs offer only the vehicles, stopping patterns and speed profiles the loaded data has results for, and a selection the data lacks moves to the nearest available one. The per-section maximum speed stored by COYPU `9d67c0c` and later is shown. The test fixture was regenerated by that COYPU and Karto matches its stored values.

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
