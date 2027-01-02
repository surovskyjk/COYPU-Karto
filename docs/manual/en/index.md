# COYPU Karto — user manual

[Česky](../cs/index.md) · [Language chooser](../README.md)

## What COYPU Karto is

COYPU Karto draws cartographic travel-time maps of the Czech railway network. It reads the project files
of COYPU (`.coypu`), collects the lines, stations and simulated running times they contain into one network
and shows it as an interactive map. From the same map it makes:

- a **vector PDF** and a **high-resolution PNG** of a complete map sheet (title, legend, scale, north arrow,
  colophon, detail insets);
- a **self-contained HTML map** that you paste into a WordPress page built with Elementor;
- **CSV tables** of the loaded lines and of the COYPU scenario matrix of a line.

Karto runs on your own computer. A small local server (Node.js) reads the data folder and serves the
user interface, called the **studio**, into a browser window. The server listens only on `127.0.0.1`, so
nothing is reachable from other computers, and you do not need an account or any key.

Karto never computes running times itself. Every time on the map is the time that COYPU simulated and saved
in the project file, shown on the maps in the same `mm:ss` format COYPU uses.

## Where it sits in the COYPU family

| Step | Tool | What it hands over |
|---|---|---|
| 1 | **COYPU Feeder** | A LandXML alignment of a railway line made from OpenStreetMap data. |
| 2 | **COYPU** | Cant, speed profiles and the train run simulation of one line, saved as a `.coypu` project. |
| 3 | **COYPU Karto** | Reads the `.coypu` projects of many lines and draws the network map with their running times. |

Karto reads only `.coypu` files, and only those saved in COYPU format v2, which carry a Karto dataset
inside (see [Preparing the data](03-preparing-data.md)). It never changes them.

## Language of the interface and of this manual

The studio has a language switch in its header (**Čeština** / **English**). Czech is the default. The
language also decides the language of the printed map sheet and of the exported HTML map.

The screenshots in this manual show the **Czech** interface. The text quotes the **English** labels, exactly
as the English interface shows them. The screenshots use demonstration data: a test project of line 092
Kralupy nad Vltavou – Neratovice and a synthetic network made by a tool in the source code. Their running
times are not real timetable data.

## Contents

1. [Installation](01-installation.md) — requirements, download and checksum, first start, where settings
   and data live, update, removal
2. [Quick start](02-quick-start.md) — from an empty folder to an exported PDF map
3. [Preparing the data](03-preparing-data.md) — where `.coypu` files come from, the `Data/CZ` folder, file
   statuses
4. [The interactive map](04-interactive-map.md) — header, map controls, keyboard, hover card, search,
   running time between stations, network map view
5. [Scenarios, line categories and map style](05-scenarios-and-categories.md) — scenario panel, TEN-T /
   national / regional / user-defined categories, track colours, layers, legend
6. [The Lines tab](06-lines-table.md) — the table of loaded files, electrification and gauge, own scenario
   per line, CSV export
7. [The Running times tab](07-travel-times.md) — the scenario matrix and the classical simulation of one
   line, matrix CSV
8. [Print and export: PDF and PNG](08-print-pdf-png.md) — map sheet settings, detail insets, export
9. [HTML for web and WordPress / Elementor](09-html-for-web.md) — HTML export options and embedding
10. [Configuration and command line](10-configuration.md) — configuration files, start options, command-line
    exports, environment variables
11. [File formats](11-file-formats.md) — every file Karto reads and writes
12. [Troubleshooting](12-troubleshooting.md) — error messages, typical problems, questions and answers

---

Next: [Installation](01-installation.md)
