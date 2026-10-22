# Changelog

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
