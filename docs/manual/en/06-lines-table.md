# 6. The Lines tab

[Contents](index.md) · [Česky](../cs/06-lines-table.md)

The **Lines** tab lists every `.coypu` file of the data folder with the line it contains. Use it to check
the data, to set what the COYPU files do not contain (electrification and narrow gauge), to choose a
different scenario for a single line and to export the list as CSV.

Above the table, the line **Data folder:** shows which folder Karto reads.

![The Lines tab: toolbar with filters, Reload and Export CSV, and the table with the columns Show, Number, Name, Category, Electrified, Narrow gauge, Length, Stops, Speed profiles and Vehicles](../img/06-lines-table.png)

## Toolbar

| Control | What it does |
|---|---|
| **Filter number, name or file** | Shows only rows whose line number, name or file name contains the text. |
| **Category** | Shows only lines of one category (**all** = no filter). |
| **Electrification** | **all**, **electrified** or **non-electrified**. |
| **Status** | Shows only files with one status (see [chapter 3](03-preparing-data.md#file-status)). |
| **Reload** | Reads the data folder again. Normally not needed, because Karto watches the folder. |
| **Export CSV** | Downloads the visible rows as a CSV file (see below). |

If no row matches the filters, the table says **No line matches the filter**.

## Columns

The table is wider than the window: scroll it sideways. The columns **Show** and **Number** stay in place.
Click a column header to sort by it; click again to reverse the order. The arrow ↑ or ↓ marks the sorted
column.

| Column | Contents |
|---|---|
| **Show** | Untick to hide the line on the map, in the print and in the HTML export. |
| **Number**, **Name** | Line number and name from the COYPU file. |
| **Category** | Line category ([chapter 5](05-scenarios-and-categories.md#line-categories)). |
| **Electrified**, **Narrow gauge** | Tick boxes you set yourself (see below). |
| **Length [km]** | Length of the line. |
| **Stops Os/Sp/Ex** | Number of stops served by each stopping pattern. |
| **Speed profiles** | Speed profiles with results, for example `V150, TTP`. |
| **Vehicles** | Vehicle names in the file. |
| **Scenarios with a result / total** | Scenario matrix cells with a valid result / all cells. The tooltip **Running times exactly as in COYPU (unrounded values from project.json)** means the unrounded times were read. |
| **Classical simulation** | Speed profile, stopping pattern, direction and number of vehicles of the classical simulation, for example `V150 · Os · forward · vehicles: 2`. |
| **Status** | File status ([chapter 3](03-preparing-data.md#file-status)). |
| **Own scenario** | A scenario for this line only (see below). |
| **File** | File name, size and COYPU version. The tooltip adds the project title, the **Coordinate system of the file** and **File modified**. |
| **Added** | When Karto first saw the file. |
| **Data changed** | When the Karto dataset in the file last changed. |
| **Saved in COYPU** | When COYPU saved the dataset. |
| **Matrix evaluated** | When COYPU computed the scenario matrix. |
| **Note** | Notes and error messages of the file. |

![The right-hand part of the Lines table: Own scenario, File with size and COYPU version, Added, Data changed, Saved in COYPU and Matrix evaluated](../img/06-lines-table-right.png)

The footer sums the lines, for example **20 lines · 1,650.1 km · electrified 1,030.7 km (62 %) · narrow gauge
28.7 km**. Below it, the box **Warnings** lists problems found while joining the files
([chapter 3](03-preparing-data.md#warnings)).

## Electrification and narrow gauge

The COYPU files do not say whether a line is electrified or narrow gauge. Set it here:

1. Find the line in the table.
2. Tick or untick **Electrified**.
3. Tick or untick **Narrow gauge**.

Each change is saved immediately into `Data/CZ/_karto/lineAttributes.json` and the message **Data of line … saved**
appears. The map, the legend and the print preview are redrawn. A line without a setting is
non-electrified and standard gauge.

Electrification is used by the network map view (cross ticks), the track colours **By electrification**, the
hover card (**Traction**), the filter **Electrification** and the footer. Narrow gauge is drawn dashed in the
network map view. Because the file is in the data folder, the settings travel with the data when you copy
the folder to another computer.

## Own scenario of a line

The column **Own scenario** overrides the scenario of the side panel for one line, for example to show one
line with another vehicle.

1. Open the list in the column **Own scenario** of the line.
2. Choose a combination such as `BEMU · Sp`, or `Expres 230 · classical simulation` for the classical
   simulation. A speed profile is added to the name when it differs from the one in the side panel.
3. To go back, choose **as configured**.

The list offers only combinations for which the file has results.

## Export CSV

1. Set the filters and the sorting you want.
2. Click **Export CSV**.

The browser downloads `coypuKartoLines-<date>.csv` with the visible rows in the visible order. The file is
UTF-8 with a byte order mark, uses semicolons as separators and, in the Czech interface, decimal commas, so
Microsoft Excel with Czech settings opens it directly. The columns are described in
[File formats](11-file-formats.md#lines-csv).

---

Previous: [Scenarios, line categories and map style](05-scenarios-and-categories.md) · Next: [The Running times tab](07-travel-times.md)
