# COYPU Karto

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
