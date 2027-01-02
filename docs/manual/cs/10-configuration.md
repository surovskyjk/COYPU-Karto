# 10. Konfigurace a příkazový řádek

[Obsah](index.md) · [English](../en/10-configuration.md)

Většinu nastavení provedete ve studiu a ukládá se automaticky. Tato kapitola popisuje soubory, které za nimi
stojí, volby spuštění a exporty z příkazového řádku.

## Konfigurační soubory

| Soubor | Účel |
|---|---|
| `Code/config/karto.config.json` | Výchozí nastavení dodávané s Karto. Aktualizace ho nahradí, proto ho neupravujte. |
| `Code/config/karto.local.json` | Vaše změny. Studio sem zapisuje scénář, volby zobrazení, souřadnicový systém a jazyk. Můžete sem přidat libovolný klíč z `karto.config.json` a tím ho přepsat. Soubor nikdy neobsahuje přihlašovací údaje a není součástí archivů vydání. |
| `Code/config/vehicleAliases.json` | Které názvy vozidel COYPU patří do tříd RS1, BEMU a Expres. |
| `Data/CZ/_karto/stationOverrides.json` | Ručně zadané alternativní názvy stanic ([kapitola 3](03-preparing-data.md#jak-karto-spojuje-tratě-do-sítě)). |
| `Data/CZ/_karto/lineAttributes.json` | Elektrizace a úzký rozchod, zapisuje je karta **Tratě**. |
| `Data/CZ/_karto/fileRegistry.json` | Kdy byl každý soubor přidán a změněn; spravuje ho Karto. |

Karto slučuje `karto.local.json` přes `karto.config.json`: klíč v lokálním souboru nahradí stejný klíč
výchozího souboru a vnořené objekty se slučují klíč po klíči. Chcete-li `karto.local.json` upravit ručně,
nejprve Karto zavřete, soubor uložte jako JSON v kódování UTF-8 a Karto znovu spusťte.

Klíče souboru `karto.config.json`:

| Klíč | Výchozí hodnota | Význam |
|---|---|---|
| `author` | `""` | Autor vytištěný v tiráži PDF a PNG (předvyplní pole **Autor**). |
| `language` | `"cs"` | Jazyk studia: `cs` nebo `en`. |
| `crsCode` | `"EPSG:5514"` | Souřadnicový systém mapy ([kapitola 4](04-interactive-map.md#souřadnicový-systém)). |
| `dataFolder` | `"../Data/CZ"` | Složka dat. Relativní cesta se vztahuje ke složce `Code`. |
| `exportFolder` | `"exports"` | Složka pro exporty PDF, PNG a HTML, relativně ke složce `Code`. |
| `browserPath` | `""` | Úplná cesta k prohlížeči, který se má použít (viz níže). |
| `network.stationMergeDistanceM` | `300` | Zastavení se stejným názvem, která jsou blíže než tato vzdálenost (v metrech), se stanou jednou stanicí. |
| `network.hubPopulationRank3` | `50000` | Počet obyvatel, od kterého je stanice **Významný uzel**. |
| `network.hubPopulationRank2` | `10000` | Počet obyvatel, od kterého je stanice **Uzlová stanice / zastavení Ex**. |
| `network.uncategorizedAs` | `"regional"` | Kterou skupinu scénáře **Podle kategorie tratí** následují nezařazené tratě. |
| `network.simplifyToleranceM` | `lod1: 150, lod2: 30, lod3: 4` | Generalizace geometrie tratí pro jednotlivé úrovně detailu, v metrech. |
| `lod.lod1MinScaleDenominator` | `1000000` | Od tohoto měřítkového čísla výše mapa zobrazuje úroveň detailu 1. |
| `lod.lod3MaxScaleDenominator` | `350000` | Do tohoto měřítkového čísla mapa zobrazuje úroveň detailu 3. |
| `scenario` | jednotný, BEMU, Os, V150, tam, jízdní řád | Scénář při prvním spuštění. |
| `display` | klasická modrá, pohled jízdní doby, všechny vrstvy zapnuté | Volby zobrazení při prvním spuštění. |
| `export.htmlBudgetKb` | `1500` | Doporučený limit velikosti exportu HTML v kB. |

Příklad souboru `karto.local.json`, který nastavuje autora tištěných map a anglické studio:

```json
{
  "author": "Vaše organizace",
  "language": "en"
}
```

## Jazyk

Jazyk studia přepnete volbou **Čeština** nebo **English** ve výběru na pravém konci záhlaví. Studio se znovu
načte v novém jazyce. Jazyk platí také pro tištěný list a exportovanou HTML mapu. Zprávy, které přicházejí ze
serveru (upozornění, chyby souborů), jsou v obou jazycích anglicky.

## Volby spuštění

`Karto.cmd` a `karto.sh` předávají své argumenty programu Karto, takže Karto můžete spustit z okna konzole
ve složce `Code`, například:

```text
Karto.cmd --port 47800
./karto.sh --data <složka s daty>
```

| Volba | Účinek |
|---|---|
| `--no-browser` | Spustí jen server. Adresu vypsanou v konzoli otevřete v libovolném prohlížeči. Karto ukončíte klávesami **Ctrl+C**. |
| `--data <složka>` | Čte jinou složku dat místo `Data/CZ`. Relativní cesta se vztahuje ke složce `Code`, protože oba spouštěcí skripty do ní přepínají. |
| `--port <číslo>` | Použije pevný port místo náhodného, například abyste si adresu mohli uložit do záložek. |

## Který prohlížeč Karto používá

Karto potřebuje Edge, Chrome nebo Chromium pro své okno a pro export do PDF/PNG. Použije v tomto pořadí:

1. cestu v klíči `browserPath` konfigurace, pokud soubor existuje;
2. cestu v proměnné prostředí `KARTO_BROWSER`, pokud soubor existuje;
3. první nainstalovaný prohlížeč ze seznamu v [kapitole 1](01-installation.md#systémové-požadavky).

Pokud se žádný prohlížeč nenajde, server se přesto spustí a konzole vypíše **No Edge or Chrome found, open
the address above in any browser.** (nenalezen Edge ani Chrome, otevřete adresu výše v libovolném
prohlížeči). Studio pak funguje v každém moderním prohlížeči, ale export do PDF a PNG potřebuje jeden
z prohlížečů uvedených výše.

Okno aplikace používá vlastní profil prohlížeče ve složce `%LOCALAPPDATA%\COYPU Karto\edge` (Windows) nebo
`~/.local/share/COYPU Karto/edge` (macOS, Linux), oddělený od vašeho běžného profilu prohlížeče.

## Proměnné prostředí

| Proměnná | Účinek |
|---|---|
| `KARTO_LOCAL_CONFIG` | Cesta k lokálnímu konfiguračnímu souboru místo `Code/config/karto.local.json`. |
| `KARTO_EXPORT_FOLDER` | Složka exportů; přepisuje `exportFolder`. |
| `KARTO_BROWSER` | Cesta k prohlížeči (viz výše). |

## Exporty z příkazového řádku

Nástroj příkazového řádku se spouští ve složce `Code` pomocí Node.js. V balíčku pro Windows je Node.js
v `runtime\node\node.exe`; jinde použijte nainstalovaný příkaz `node`.

Export HTML zopakujete z předvolby, kterou uložila karta **HTML pro web**:

```text
node src/host/cli.ts export --format html --preset exports/coypuKarto.preset.json
```

S balíčkem pro Windows:

```text
runtime\node\node.exe src\host\cli.ts export --format html --preset exports\coypuKarto.preset.json
```

Úplná syntaxe:

```text
node src/host/cli.ts compile [--data <folder>] [--crs EPSG:5514] [--out network.json]
node src/host/cli.ts export --format pdf|png|html --preset <preset.json> [--data <folder>] [--out <folder>]
```

- `compile` načte složku dat, vypíše jeden řádek pro každý soubor (stav, soubor, číslo a název trati,
  scénáře ok/celkem, poznámka), souhrn (tratě, stanice, souřadnicový systém, otisk dat) a upozornění.
  S volbou `--out` navíc zapíše sestavenou síť jako JSON.
- `export` zapíše soubory do složky `--out` (výchozí: složka exportů) a pro každý vypíše `written <cesta>`.
  Předvolba pro PDF nebo PNG je tiskovou úlohou ve formátu JSON se stejnými poli jako nastavení karty
  **Tisk a export**; studio ji neukládá, takže je určena pro automatizaci.
- Cesty jsou relativní k aktuální složce.

---

Předchozí: [HTML pro web a WordPress / Elementor](09-html-for-web.md) · Další: [Formáty souborů](11-file-formats.md)
