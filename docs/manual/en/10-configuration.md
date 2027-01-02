# 10. Configuration and command line

[Contents](index.md) · [Česky](../cs/10-configuration.md)

Most settings are made in the studio and saved automatically. This chapter describes the files behind them,
the start options and the command-line exports.

## The configuration files

| File | Purpose |
|---|---|
| `Code/config/karto.config.json` | Default settings shipped with Karto. An update replaces it, so do not edit it. |
| `Code/config/karto.local.json` | Your changes. The studio writes the scenario, display options, coordinate system and language here. You can add any key of `karto.config.json` to override it. The file never contains credentials and is not part of the release archives. |
| `Code/config/vehicleAliases.json` | Which COYPU vehicle names belong to the classes RS1, BEMU and Expres. |
| `Data/CZ/_karto/stationOverrides.json` | Manual aliases of station names ([chapter 3](03-preparing-data.md#how-karto-joins-the-lines-into-a-network)). |
| `Data/CZ/_karto/lineAttributes.json` | Electrification and narrow gauge, written by the **Lines** tab. |
| `Data/CZ/_karto/fileRegistry.json` | When each file was added and changed; maintained by Karto. |

Karto merges `karto.local.json` over `karto.config.json`: a key in the local file replaces the same key of
the default file, and nested objects are merged key by key. To edit `karto.local.json` by hand, close Karto
first, save the file as UTF-8 JSON and start Karto again.

The keys of `karto.config.json`:

| Key | Default | Meaning |
|---|---|---|
| `author` | `""` | Author printed in the colophon of PDF and PNG (prefills **Author**). |
| `language` | `"cs"` | Language of the studio: `cs` or `en`. |
| `crsCode` | `"EPSG:5514"` | Coordinate system of the map ([chapter 4](04-interactive-map.md#coordinate-system)). |
| `dataFolder` | `"../Data/CZ"` | Data folder. A relative path is relative to the `Code` folder. |
| `exportFolder` | `"exports"` | Folder for PDF, PNG and HTML exports, relative to the `Code` folder. |
| `browserPath` | `""` | Full path of the browser to use (see below). |
| `network.stationMergeDistanceM` | `300` | Stops with the same name closer than this (metres) become one station. |
| `network.hubPopulationRank3` | `50000` | Population from which a station is a **Major hub**. |
| `network.hubPopulationRank2` | `10000` | Population from which a station is a **Junction / Ex stop**. |
| `network.uncategorizedAs` | `"regional"` | Which group of the scenario **By line category** uncategorised lines follow. |
| `network.simplifyToleranceM` | `lod1: 150, lod2: 30, lod3: 4` | Simplification of the line geometry per level of detail, in metres. |
| `lod.lod1MinScaleDenominator` | `1000000` | From this scale denominator up, the map shows level of detail 1. |
| `lod.lod3MaxScaleDenominator` | `350000` | Up to this scale denominator, the map shows level of detail 3. |
| `scenario` | uniform, BEMU, Os, V150, forward, timetable | Scenario at the first start. |
| `display` | classic blue, running times view, all layers on | Display options at the first start. |
| `export.htmlBudgetKb` | `1500` | Recommended size limit of the HTML export in kB. |

Example `karto.local.json` that sets the author of the printed maps and an English studio:

```json
{
  "author": "Your organisation",
  "language": "en"
}
```

## Language

To switch the language of the studio, choose **Čeština** or **English** in the selector at the right end of
the header. The studio reloads in the new language. The language also applies to the printed sheet and to the
exported HTML map. Messages that come from the server (warnings, file errors) are in English in both
languages.

## Start options

`Karto.cmd` and `karto.sh` pass their arguments to Karto, so you can start Karto from a console window in the
`Code` folder, for example:

```text
Karto.cmd --port 47800
./karto.sh --data <your data folder>
```

| Option | Effect |
|---|---|
| `--no-browser` | Starts only the server. Open the address printed in the console in any browser. Stop Karto with **Ctrl+C**. |
| `--data <folder>` | Reads another data folder instead of `Data/CZ`. A relative path is relative to the `Code` folder, because both start scripts switch to it. |
| `--port <number>` | Uses a fixed port instead of a random one, for example to bookmark the address. |

## Which browser Karto uses

Karto needs Edge, Chrome or Chromium for its window and for PDF/PNG export. It uses, in this order:

1. the path in `browserPath` of the configuration, if the file exists;
2. the path in the environment variable `KARTO_BROWSER`, if the file exists;
3. the first installed browser from the list in [chapter 1](01-installation.md#system-requirements).

If no browser is found, the server still starts and the console says **No Edge or Chrome found, open the
address above in any browser.** The studio then works in any modern browser, but PDF and PNG export needs
one of the browsers above.

The application window uses its own browser profile in `%LOCALAPPDATA%\COYPU Karto\edge` (Windows) or
`~/.local/share/COYPU Karto/edge` (macOS, Linux), separate from your normal browser profile.

## Environment variables

| Variable | Effect |
|---|---|
| `KARTO_LOCAL_CONFIG` | Path of the local configuration file instead of `Code/config/karto.local.json`. |
| `KARTO_EXPORT_FOLDER` | Export folder; overrides `exportFolder`. |
| `KARTO_BROWSER` | Path of the browser (see above). |

## Exports from the command line

The command-line tool runs in the `Code` folder with Node.js. In the Windows package, Node.js is
`runtime\node\node.exe`; elsewhere use the installed `node`.

Repeat an HTML export from the preset that the **HTML for web** tab saved:

```text
node src/host/cli.ts export --format html --preset exports/coypuKarto.preset.json
```

With the Windows package:

```text
runtime\node\node.exe src\host\cli.ts export --format html --preset exports\coypuKarto.preset.json
```

The full syntax:

```text
node src/host/cli.ts compile [--data <folder>] [--crs EPSG:5514] [--out network.json]
node src/host/cli.ts export --format pdf|png|html --preset <preset.json> [--data <folder>] [--out <folder>]
```

- `compile` reads the data folder, prints one line per file (status, file, line number and name, scenarios
  ok/total, note) and a summary (lines, stations, coordinate system, data fingerprint) and the warnings.
  With `--out` it also writes the compiled network as JSON.
- `export` writes the files into `--out` (default: the export folder) and prints `written <path>` for each.
  A PDF or PNG preset is a JSON print job with the same fields as the settings of the **Print and export**
  tab; the studio does not save it, so this is meant for automation.
- Paths are relative to the current folder.

---

Previous: [HTML for web and WordPress / Elementor](09-html-for-web.md) · Next: [File formats](11-file-formats.md)
