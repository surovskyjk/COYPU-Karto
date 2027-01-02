# 12. Troubleshooting

[Contents](index.md) · [Česky](../cs/12-troubleshooting.md)

Messages of the start scripts and of the server appear in the console window. Messages of the studio appear
in the studio. Messages of the server are in English in both languages of the studio.

## Karto does not start

| Message | Cause and solution |
|---|---|
| `COYPU Karto potrebuje Node.js 22.18 nebo novejsi` (`Karto.cmd`) / `COYPU Karto needs Node.js 22.18 or newer` (`karto.sh`) | Node.js is not installed (portable package or source code). Install Node.js 22.18 or newer from <https://nodejs.org>, or use the Windows package, which contains Node.js. |
| `… nainstalovana verze je starsi` / `… the installed version is older` | The installed Node.js is older than 22.18. Update it. |
| `Instalace zavislosti selhala.` (after `Instaluji zavislosti...`) | Only when running from the source code: `npm ci` failed, usually because there is no internet connection. Connect and start again. Release packages do not install anything. |
| `The release package is incomplete, download and extract it again` | Files of the built studio are missing in the package. Download the archive again, verify the checksum and unpack it. |
| `Build failed, run npm install and npm run build in the Code folder` | Only when running from the source code: the studio could not be built. Run the two commands in the `Code` folder and read their output. |
| `listen EADDRINUSE` | The port given with `--port` is used by another program. Choose another port or leave out `--port`. |

## The window does not open

- **`No Edge or Chrome found, open the address above in any browser.`** Karto found no Chromium-based
  browser. Open the address `http://127.0.0.1:<port>/studio/` from the console in a browser, or set the
  browser path ([chapter 10](10-configuration.md#which-browser-karto-uses)). PDF and PNG export still need Edge,
  Chrome or Chromium.
- **The page says `host not allowed` or `origin not allowed`.** Karto accepts only the addresses
  `127.0.0.1` and `localhost` on its own port. It cannot be opened from another computer.
- **The studio shows only `COYPU Karto:` and an error message.** The studio could not load its data from the
  server. Check the console window for errors, close the window and start Karto again.

## The map is empty or a line is missing

| What you see | What to check |
|---|---|
| **No data – put .coypu files into the Data/CZ folder** | The data folder contains no `.coypu` files. Check the line **Data folder:** on the **Lines** tab — is it the folder you expect? |
| The line is not in the **Lines** table | The file does not end with `.coypu`, or it is outside the data folder. |
| The line is in the table but not on the map | Its status is **invalid file** or **old format, save again in COYPU**; or **Show** is unticked; or its category is unticked under **Visible lines**. |
| The line is drawn dashed grey | It has no results for the chosen scenario (**No data for the selected scenario** in the legend). Choose another vehicle, stopping pattern or speed profile, or give the line its **Own scenario**. |
| A stopping pattern is struck through | The chosen vehicle has no results for it in the loaded files. |
| **Highest speed reached** says **not in the COYPU file** | The scenario matrix was computed by an older COYPU. Run it again in a current COYPU and save the project. |
| A section shows **no data** | The file has no result for that section in the chosen scenario. |
| Two lines do not meet in a common station | The stop names differ, or the stops are more than 300 m apart. Add an alias in `Data/CZ/_karto/stationOverrides.json` ([chapter 3](03-preparing-data.md#how-karto-joins-the-lines-into-a-network)). |
| A basemap layer is greyed out with **layer not built (npm run basemap)** | The installed basemap does not contain the layer. |

## Invalid file

The column **Note** of the **Lines** tab says why a file has the status **invalid file**:

| Note | Meaning |
|---|---|
| `not a .coypu archive: …` or `cannot read archive: …` | The file is not a ZIP archive or is damaged, for example copied before COYPU finished saving it. Save it again in COYPU and copy it again. |
| `dataset is not valid JSON: …` | `karto/dataset.json` inside the file is damaged. Save the project again in COYPU. |
| `dataset does not match the schema: …` | The dataset lacks required data or has unexpected values. The note names the first problems. Save the project again in a current COYPU. |
| `dataset schema … is newer than supported 1` | The file was saved by a newer COYPU than this Karto understands. Update Karto. |

The status **old format, save again in COYPU** has the note `archive has no karto/dataset.json (COYPU format v1)`:
open the file in a current COYPU and save it.

If `project.json` inside the file cannot be read, the file still loads and the warning says
`project.json could not be read, times are shown as rounded in the dataset`.

## Print and export

| Message | Solution |
|---|---|
| `No Edge, Chrome or Chromium installation found for export` | Install Edge, Chrome or Chromium, or set the browser path ([chapter 10](10-configuration.md#which-browser-karto-uses)). |
| `PNG would be … × … px, lower the resolution below … dpi` | The PNG would be larger than 16,000 pixels on its longer side. Choose a lower **PNG resolution** or a smaller **Paper**. |
| **Running time labels not placed:** and a number | Some running times did not fit. Use a larger paper, a larger scale (**Fixed**), a lower **Level of detail**, or move the legend and insets. |
| **Inset … was not placed: …** | None of the inset's municipalities is in the data, or there is no room in its corner. Choose another corner or size, or switch the inset off. |
| The status shows **Exporting…** for a long time | Large sheets at 600 dpi take long to render. The export gives up after two minutes; try a lower resolution. |

## HTML export

| Problem | Solution |
|---|---|
| **Size … kB exceeds the recommended limit of 1,500 kB.** | Untick **Include detailed geometry (level of detail 3)** or **Include municipality borders**, choose **Fixed scenario**, or tick fewer speed profiles. You can still export; the limit is a recommendation. |
| `The embed runtime is not built yet, run: npm run build` | Only when running from the source code. Run `npm run build` in the `Code` folder, or start Karto through `Karto.cmd`/`karto.sh`, which builds it. |
| **Copy code for Elementor** does nothing | Copy the content of `<file name>.elementor.html` from `Code/exports` with a text editor instead. |
| The map does not appear on the WordPress page | Paste the whole code, including both `<script>` elements, into an **HTML** widget. A page without JavaScript shows only **This interactive map needs JavaScript.** |

## Lines tab

- **The data of the line could not be saved: …** — Karto could not write `Data/CZ/_karto/lineAttributes.json`, for example
  because the data folder is read-only. The tick box returns to its previous state. Make the folder writable.
- If `lineAttributes.json` contains an error, Karto names it in the **Warnings** box and treats all lines as
  non-electrified standard gauge until you fix or delete the file.

## Questions and answers

**Does Karto need the internet?**
No. Release packages work offline. Only the first start from the source code downloads the dependencies.

**Are the times on the map the same as in COYPU?**
Yes. Karto shows the times COYPU stored, on the map in the COYPU format `mm:ss`,
in the studio with the unit `min:s` (seconds cut off, not rounded). It uses
the unrounded values from `project.json` when they belong to the same matrix; the tooltip of **Scenarios with a result / total**
on the **Lines** tab tells you when that is the case. The **Running times** tab shows the values
in the same layout as COYPU for a direct comparison.

**Why is the scheduled time of a run longer than the rounded sum of its sections?**
The timetable rules of COYPU never let a section, or a run of sections with dwells, be shorter than its pure
running time. When the run rounded once cannot hold that, the run is extended by the fewest rounding steps,
and the **Running times** tab says so.

**Can I open a single `.coypu` file directly?**
No. Karto always reads a whole folder. To look at a few files only, put them into their own folder and start
Karto with `--data <folder>`.

**Can I put the map on a website without WordPress?**
Yes. `<file name>.standalone.html` is a complete web page; publish it as it is or embed it with an `<iframe>`.

**Where do my exports go?**
PDF, PNG and HTML go to `Code/exports`. The two CSV exports are browser downloads and go to the download folder
of the browser.

**Can someone else on the network open my studio?**
No. The server listens only on `127.0.0.1` and refuses other host names.

---

Previous: [File formats](11-file-formats.md) · Next: [Contents](index.md)
