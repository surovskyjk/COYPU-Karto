# 7. The Running times tab

[Contents](index.md) · [Česky](../cs/07-travel-times.md)

The **Running times** tab shows all running times of one line as COYPU shows them, so that you can compare the
map with COYPU or look up a value that the map does not show. The values are in `min:s` (from one hour
`h:min:s`), with the seconds cut off as in COYPU.


## Choose the line and the view

1. Click the **Running times** tab.
2. In **Line**, choose the line, for example `092 · Kralupy nad Vltavou – Neratovice`.
3. Under **View**, click **Scenario matrix** or **Classical simulation (Track statistics)**.

The scenario matrix corresponds to the panel **Scenario matrix** of COYPU, the classical simulation to its
panel **Track statistics › Travel time breakdown**.

## Scenario matrix

![The Running times tab with the scenario matrix of line 092: rows vehicle and stopping pattern, columns speed profiles, one cell selected and its legs between stops listed below](../img/07-travel-times-matrix.png)

1. In **Running time**, choose **Theoretical** or **Timetable**.
2. In **Direction**, choose **Forward** or **Reverse**. Each option names the end stations, for example
   **Forward: Neratovice → Kralupy nad Vltavou**.
3. Read the matrix: one row per vehicle and stopping pattern, one column per speed profile.
4. Click a cell to list its legs between stops below the matrix.

A cell without a time shows why COYPU has no result:

| Text in the cell | Meaning |
|---|---|
| **not certified** | The vehicle is not certified for this speed profile. |
| **no permitted speed** | A section has no permitted speed. |
| **no track data** | The line has no track data for the run. |
| **fewer than 2 stops** | The stopping pattern has fewer than two stops on this line. |
| **train longer than the line** | The train is longer than the line. |

The table of legs has the columns **Section**, **Length [km]**, **Theoretical [min:s]**, **Timetable [min:s]**,
**Dwell [s]**, **Timetable dwell [s]** and **Highest speed [km/h]**, and a row **Total**.

Notes that may appear:

- **These results are out of date: stops, vehicles, speed profiles or the alignment changed since the run.**
  COYPU marked the matrix as stale. Run it again in COYPU and save the project.
- **The origin to destination time is longer than the rounded time with margins, so that no section or stretch
  of sections is shorter than its theoretical running time.**
The timetable rules had to add rounding steps to the
  whole run; the scheduled origin-to-destination time is therefore longer than the run rounded once.
- **The file holds no scenario matrix. Run Simulation › Scenario matrix in COYPU and save the project.**

## Classical simulation

![The Running times tab with the classical simulation of line 092: vehicle selection, the cards Total running time, Origin to destination and Origin to destination by timetable, and the running times between stops](../img/07-travel-times-classical.png)

1. In **Vehicle**, choose one of the simulated vehicles (`Vehicle 1: …`, `Vehicle 2: …`).
2. Read the three cards: **Total running time**, **Origin to destination** and **Origin to destination by timetable**, with the
   stopping pattern and direction of the simulation.
3. Read the table **Running times between stops** with the columns **Section**, **Theoretical [min:s]**, **Timetable [min:s]**
and **Highest speed [km/h]**.

Karto reads these values from the time–distance curve stored by COYPU in the same way COYPU does. If the file
has no classical simulation, the tab says **The file holds no classical simulation results. Run the
simulation in COYPU and save the project.**

## Export the scenario matrix to CSV

1. Choose the line in **Line**.
2. Click **Export scenario matrix to CSV**.

The browser downloads `scenario_matrix_<line number>.csv`. It is the same CSV as the scenario matrix export of
COYPU: comma-separated, one row per leg of each matrix cell. The columns are listed in
[File formats](11-file-formats.md#scenario-matrix-csv).

---

Previous: [The Lines tab](06-lines-table.md) · Next: [Print and export: PDF and PNG](08-print-pdf-png.md)
