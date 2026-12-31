# 3. Preparing the data

[Contents](index.md) · [Česky](../cs/03-preparing-data.md)

## Where the `.coypu` files come from

A `.coypu` file is a COYPU project of one railway line. COYPU saves it as a ZIP archive. Karto reads two
parts of it:

- `karto/dataset.json`, the **Karto dataset**: line number, name and category, the centre line of the track
  (WGS 84), the stops with their chainage, municipality, population and Os/Sp/Ex flags, and the running times
  of the scenario matrix;
- `project.json`, only the parts with running times: the unrounded scenario matrix and the results of the
  classical simulation.

The Karto dataset exists only in **COYPU format v2**, written by a COYPU version that includes the Karto
dataset. To prepare a line for Karto:

1. Open the project of the line in a current COYPU.
2. Run **Simulation › Scenario matrix** in COYPU if you want the scenario matrix (all combinations of speed
   profile, vehicle, stopping pattern and direction).
3. Run the classical simulation in COYPU if you also want its results (the running time breakdown of each
   vehicle).
4. Save the project.

The saved `.coypu` file is ready for Karto. A file saved by an older COYPU (format v1) has no Karto dataset:
open it in a current COYPU and save it again.

The highest speed reached on each section of the scenario matrix is stored only by recent COYPU versions.
For older files Karto shows **not in the COYPU file** in its place; run the scenario matrix again in a
current COYPU and save the project.

## Where to put the files

Put the files into the folder `Data/CZ` of your Karto folder.

- Subfolders are scanned too, so you can sort the files any way you like.
- The file name does not matter for the map; the line number and name come from the dataset. Karto uses
  the path of the file inside `Data/CZ` without `.coypu` as the key of the line (for example in
  `_karto/lineAttributes.json`).
- Keep one file per line. A line number spread over several files is shown as one line number and reported
  in the warnings of the **Lines** tab.
- The folder `Data/CZ/_karto` belongs to Karto (see [File formats](11-file-formats.md)).

To use another folder, start Karto with `--data <folder>` or change `dataFolder` in the configuration (see
[chapter 10](10-configuration.md)).

## Automatic reloading

Karto watches the data folder while it runs. When you add, replace or delete a `.coypu` file, it reads the
folder again, updates the map, the side panel and the tables, and shows the message **Data changed, the map
was updated**. You can also click **Reload** on the **Lines** tab.

Files that did not change since the last start are taken from the cache in `Code/.cache`, so even large
projects load quickly the second time.

## File status

The **Lines** tab shows the status of every file in the column **Status**:

| Status | Meaning | What to do |
|---|---|---|
| **in order** | The running times are current. | Nothing. |
| **running times out of date** | COYPU reports that stops, vehicles, speed profiles or the alignment changed after the scenario matrix was computed. | Run the scenario matrix again in COYPU and save the project. |
| **no running times** | The scenario matrix was not run in COYPU. | Run **Simulation › Scenario matrix** in COYPU and save the project. |
| **old format, save again in COYPU** | The file was saved by an older COYPU. | Open the file in a current COYPU and save it. |
| **invalid file** | The file is not a readable `.coypu` archive or its dataset is not valid. The column **Note** says why. | See [Troubleshooting](12-troubleshooting.md#invalid-file). |

![The Lines tab sorted by file, showing one invalid file, one file without a Karto dataset, one file with stale running times and several files with the status in order](../img/03-data-statuses.png)

Files with the status **old format, save again in COYPU** or **invalid file** are not drawn on the map. Lines
whose running times are stale or missing are drawn, but sections without results have no running time.

## How Karto joins the lines into a network

- **Stations.** Stops of different lines with the same name (compared without case and diacritics) that lie
  within **300 m** of each other become one station of the network. This is where lines meet and where the
  tool **Running time between stations** can change trains.
- **Different names for one station.** If two lines spell a station differently, add an alias to
  `Data/CZ/_karto/stationOverrides.json`:

  ```json
  { "aliases": { "Kralupy n. Vlt.": "Kralupy nad Vltavou" } }
  ```

  The key is the stop name as it is in the COYPU file, the value is the name to use. Karto reloads the
  network when you save the file.
- **Node importance.** A station served by three or more lines, or in a municipality with at least 50,000
  inhabitants, is drawn as a **Major hub**. A station with two lines, an Ex stop or a municipality with at
  least 10,000 inhabitants is a **Junction / Ex stop**.
- **Electrification and gauge** are not part of the COYPU files. Set them on the **Lines** tab
  ([chapter 6](06-lines-table.md)).

The 300 m distance and the population limits are configuration values (see
[chapter 10](10-configuration.md#the-configuration-files)).

## Warnings

Below the table of the **Lines** tab, a box **Warnings** lists problems found while joining the files, for
example:

- a stop without coordinates, which is skipped;
- a line number that is split over several files;
- lines that use different COYPU timetable margins or rounding, so their scheduled times are not directly
  comparable;
- a `project.json` that could not be read, in which case the times are taken from the dataset, where they
  are rounded to tenths of a second.

The warnings are shown in English in both languages of the studio.

---

Previous: [Quick start](02-quick-start.md) · Next: [The interactive map](04-interactive-map.md)
