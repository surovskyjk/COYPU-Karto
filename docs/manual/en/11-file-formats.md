# 11. File formats

[Contents](index.md) · [Česky](../cs/11-file-formats.md)

## Overview

| File | Direction | Made by | Used by | Where |
|---|---|---|---|---|
| `*.coypu` | input | COYPU | Karto (read only) | `Data/CZ/` and subfolders |
| `lineAttributes.json` | input and output | Karto (**Lines** tab), or you | Karto | `Data/CZ/_karto/` |
| `stationOverrides.json` | input | you | Karto | `Data/CZ/_karto/` |
| `fileRegistry.json` | input and output | Karto | Karto | `Data/CZ/_karto/` |
| `karto.config.json`, `karto.local.json`, `vehicleAliases.json` | input (the local file also output) | Karto, you | Karto | `Code/config/` |
| `coypuKarto-….pdf` | output | Karto | any PDF viewer, print | `Code/exports/` |
| `coypuKarto-….png` | output | Karto | any image viewer, documents | `Code/exports/` |
| `<name>.elementor.html` | output | Karto | Elementor **HTML** widget in WordPress | `Code/exports/` |
| `<name>.standalone.html` | output | Karto | web browser, `<iframe>` | `Code/exports/` |
| `<name>.preset.json` | output and input | Karto | Karto command line | `Code/exports/` |
| `coypuKartoLines-<date>.csv` | output | Karto (**Lines** tab) | spreadsheet programs | browser download folder |
| `scenario_matrix_<line>.csv` | output | Karto (**Running times** tab) | spreadsheet programs, scripts | browser download folder |

## `.coypu` — COYPU project

A ZIP archive saved by COYPU, one railway line per file. Karto opens it read-only and uses:

- `karto/dataset.json`, the Karto dataset (COYPU format v2). Karto supports dataset schema version 1. It
  contains the line (number, name, category and optional category name and colour), the centre line in WGS 84
  sampled every 10 m, the stops with chainage, municipality, population and Os/Sp/Ex flags, and the scenario
  matrix (speed profile × vehicle × stopping pattern × direction) with its status.
- `project.json`, read as a stream and only for the travel-time parts: the unrounded scenario matrix and the
  results of the classical simulation (time–distance and speed curves of each vehicle) with the timetable
  settings. The dataset rounds the times to tenths of a second; Karto uses the unrounded values when
  `project.json` belongs to the same matrix.

A file without `karto/dataset.json` is a COYPU format v1 file (status **old format, save again in COYPU**, in the CSV **no Karto dataset (format v1)**).

## `Data/CZ/_karto/lineAttributes.json`

Electrification and narrow gauge of the lines, written when you tick the boxes on the **Lines** tab. The key
is the path of the `.coypu` file inside the data folder without the extension. A missing line means
non-electrified standard gauge.

```json
{
  "version": 1,
  "lines": {
    "trat010": { "electrified": true, "narrowGauge": false },
    "jhmd228": { "electrified": false, "narrowGauge": true }
  }
}
```

## `Data/CZ/_karto/stationOverrides.json`

Optional, written by you. Maps a stop name as it is in a COYPU file to the name under which stations are
joined:

```json
{ "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
```

## `Data/CZ/_karto/fileRegistry.json`

Maintained by Karto; do not edit it. For each file it stores when Karto first saw it (`firstSeenAt`) and when
its dataset last changed (`contentChangedAt`), which the **Lines** tab shows as **Added** and **Data changed**.
For files that were already in the folder before, the creation time of the file is used. Entries of deleted
files are removed.

## Configuration files

`Code/config/karto.config.json` (defaults), `Code/config/karto.local.json` (your settings) and
`Code/config/vehicleAliases.json` (vehicle classes) are JSON files described in
[chapter 10](10-configuration.md#the-configuration-files).

## PDF and PNG map sheets

Written by **Export PDF** and **Export PNG** on the **Print and export** tab, or by the command line. Name:
`coypuKarto-<paper>-<orientation>-<created date>-<code>.<pdf|png>`, where the code is a short fingerprint of
the print settings.

- PDF: one page of the chosen paper size, vector graphics, text with an embedded font subset.
- PNG: paper size × resolution in pixels (150, 300 or 600 dpi), at most 16,000 pixels on the longer side.

## HTML export

Written by **Create HTML** on the **HTML for web** tab, or by the command line.

- `<name>.elementor.html`: a `<div class="coypuKarto">` element and two `<script>` elements, one with the
  compressed data (network, basemap, fallback font) and one with the map program. Paste it into an HTML
  widget. Nothing is loaded from the internet.
- `<name>.standalone.html`: the same snippet in a complete HTML page, with the map filling the window.
- `<name>.preset.json`: all settings of the export (file name, coordinate system, language, scenario, display,
  height, controls, included detail, speed profiles, starting extent, title). Use it with
  `cli.ts export --format html --preset …` to generate the same output again.

## Lines CSV

`coypuKartoLines-<date>.csv` is written by **Export CSV** on the **Lines** tab: the visible rows in the visible order. UTF-8 with a byte order
mark, separator `;`, lines ending with CR LF. In the Czech interface, decimal numbers use a comma.

The header is in the language of the studio. The columns are: **Number**, **Name**, **Category**,
**Electrified**, **Narrow gauge** (yes/no), **Length [km]** (3 decimals), **Stops Os**, **Stops Sp**, **Stops
Ex**, **Speed tiers**, **Vehicles**, **Scenarios ok/total**, **Classical simulation**, **Status**, **File**,
**Size [B]**, **COYPU** (version), **Source CRS**, **Added**, **Data changed**, **File modified**, **Saved in
COYPU**, **Matrix evaluated** (all dates as ISO 8601 timestamps) and **Note**.

## Scenario matrix CSV

`scenario_matrix_<line>.csv` is written by **Export scenario matrix to CSV** on the **Running times** tab. It is the same CSV as the scenario
matrix export of COYPU: separator `,`, lines ending with LF, numbers with a decimal point. There is one row
per leg of each matrix cell, in the order COYPU runs the matrix (stopping pattern, speed profile, direction,
vehicle); a cell without legs has one row with empty leg columns.

Columns: `scenarioId`, `profileKey`, `vehicleIndex`, `vehicleName`, `patternKey`, `direction`,
`directionLabel`, `status`, `rawTotalRunS`, `rawOriginDestS`, `rawRunningS`, `dwellTotalS`,
`scheduledOriginDestS`, `fromStopId`, `toStopId`, `fromStationingKm`, `toStationingKm`, `lengthKm`, `rawRunS`,
`scheduledRunS`, `dwellAtToS`. Times are in seconds, chainages and lengths in kilometres.

## Files Karto keeps for itself

- `Code/.cache/` — the normalised content of every `.coypu` file, so that unchanged files are not read again.
  You can delete the folder while Karto is closed; it is rebuilt.
- `%LOCALAPPDATA%\COYPU Karto\edge` or `~/.local/share/COYPU Karto/edge` — the browser profile of the
  application window.

---

Previous: [Configuration and command line](10-configuration.md) · Next: [Troubleshooting](12-troubleshooting.md)
