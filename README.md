# COYPU Karto

COYPU Karto vytváří kartografické mapy jízdních dob na české železniční síti z projektů [COYPU](https://github.com/surovskyjk/COYPU). Výstupem je interaktivní mapa v lokální aplikaci, vektorové PDF, PNG ve vysokém rozlišení a samostatná HTML mapa pro vložení do WordPressu (Elementor).

COYPU Karto builds cartographic travel time maps of the Czech railway network from COYPU projects: an interactive local application, vector PDF, high-DPI PNG and a self-contained HTML map for WordPress (Elementor).

## Workspace

```
COYPU Karto/
  Code/      application source, build scripts, styles, cartographic assets, HTML export generator
  Data/
    CZ/      .coypu files of individual lines, added over time
```

Start: `Code/Karto.cmd` (Windows, Node.js 22.18+) or `Code/karto.sh`. Put `.coypu` files (COYPU format v2) into `Data/CZ/`.

Details, installation and usage: [`Code/README.md`](Code/README.md).

## Security

No credentials, API keys or tokens are stored anywhere in this project. Environment files and anything secret-like are gitignored, and `npm run check:secrets` scans the tree before committing.
