# COYPU Karto

**In development.** COYPU Karto is still in development. Functions, files and results may change. A qualified person must check the results before they are used.

**Ve vývoji.** COYPU Karto je stále ve vývoji. Funkce, soubory i výsledky se mohou změnit. Výsledky musí před použitím zkontrolovat kvalifikovaná osoba.

COYPU Karto vytváří kartografické mapy jízdních dob na české železniční síti z projektů [COYPU](https://github.com/surovskyjk/COYPU). Výstupem je interaktivní mapa v lokální aplikaci, vektorové PDF, PNG ve vysokém rozlišení a samostatná HTML mapa pro vložení do WordPressu (Elementor).

COYPU Karto builds cartographic travel time maps of the Czech railway network from COYPU projects: an interactive local application, vector PDF, high-DPI PNG and a self-contained HTML map for WordPress (Elementor).

## Documentation / Dokumentace

The user manual, in English and Czech, is in [docs/manual](docs/manual/README.md). /
Uživatelská příručka v angličtině a češtině je v [docs/manual](docs/manual/README.md).

## Workspace

```
COYPU Karto/
  Code/      application source, build scripts, styles, cartographic assets, HTML export generator
  Data/
    CZ/      .coypu files of individual lines, added over time
```

**Install:** download the latest package from [Releases](https://github.com/surovskyjk/COYPU-Karto/releases):
- `…-win-x64.zip`: Windows, with a bundled Node.js, nothing to install
- `…-portable.zip`: any system with Node.js 22.18+

Unzip it, put `.coypu` files (COYPU format v2) into `Data/CZ/` and start `Code/Karto.cmd` (or `Code/karto.sh`).

**From source:** `Code/Karto.cmd` (Windows, Node.js 22.18+) or `Code/karto.sh`.

Details, installation and usage: [`Code/README.md`](Code/README.md).

## Security

No credentials, API keys or tokens are stored anywhere in this project. Environment files and anything secret-like are gitignored, and `npm run check:secrets` scans the tree before committing.

Release packages are built by GitHub Actions from a tagged commit:
- actions are pinned to commit SHAs and the job tokens have minimal permissions
- archives are reproducible and contain only runtime dependencies
- the staged files are scanned for secrets
- the bundled Node.js is the official build, verified by SHA-256

## Licence and data sources / Licence a zdroje dat

The source code is licensed under the [MIT License](LICENSE). Bundled third-party material keeps its own licence. Every release package lists it in `THIRD_PARTY_NOTICES.txt`:

- **Basemap data** (`Code/assets/basemap`): administrative units © ČÚZK, INSPIRE, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); rivers and highways © OpenStreetMap contributors, under the [Open Database License](https://www.openstreetmap.org/copyright), extracted from an [Overture Maps](https://docs.overturemaps.org/attribution/) release. The source of each layer is recorded in `basemap.json`.
- **Fonts** (`Code/assets/fonts`): Barlow Semi Condensed, under the SIL Open Font License 1.1. The interface uses IBM Plex Sans (`Code/assets/coypu/fonts`), under the same licence.
- **Runtime dependencies**: under their own licences, which are listed in the notices file.

Maps produced by COYPU Karto credit these sources in the print footer, under the legend of the application and in the HTML export. Keep that credit when you publish a map.

Zdrojový kód je pod [licencí MIT](LICENSE). Přibalené materiály třetích stran mají vlastní licence a každý balíček vydání je uvádí v `THIRD_PARTY_NOTICES.txt`:

- Podkladová mapa: správní jednotky © ČÚZK, INSPIRE (CC BY 4.0); řeky a dálnice © přispěvatelé OpenStreetMap (ODbL), převzaté z vydání Overture Maps.
- Písma: Barlow Semi Condensed (SIL OFL 1.1). Rozhraní používá IBM Plex Sans (`Code/assets/coypu/fonts`), pod stejnou licencí.
- Běhové závislosti: jejich vlastní licence.

Mapy z COYPU Karto uvádějí tyto zdroje v patičce tisku, pod legendou aplikace a v HTML exportu. Při zveřejnění mapy uvedení zdrojů ponechte.
