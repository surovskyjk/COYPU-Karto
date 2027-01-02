# 5. Scenarios, line categories and map style

[Contents](index.md) · [Česky](../cs/05-scenarios-and-categories.md)

The side panel on the left decides what the map shows. Every change takes effect at once on the map, in
the print preview and in the HTML export, and Karto keeps it for the next start.

## Scenario

A COYPU project stores running times for many combinations of vehicle, stopping pattern, speed profile and
direction. The **Scenario** section picks the combination the map shows.

### Running time source

| Choice | What it shows |
|---|---|
| **Scenario matrix** | The COYPU scenario matrix. You choose the vehicle, the stopping pattern, the speed profile and the direction. |
| **Classical simulation** | The run that COYPU simulated in its main simulation, for each vehicle. You choose only the vehicle; speed profile, stopping pattern and direction are those stored with the simulation in the file. |

With **Classical simulation**, a note says how many lines contain a classical simulation, for example
**Speed profile, stopping pattern and direction as stored with the simulation in the COYPU file. 1 of 20 lines
contain a classical simulation.**

### Uniform or by line category

- **Uniform** uses one vehicle, stopping pattern and speed profile for all lines (group **All lines**).
- **By line category** gives each line category in the data its own group with its own vehicle, stopping
  pattern and speed profile (see [Line categories](#line-categories) below).

### Vehicle, stopping pattern and speed profile

- **Vehicle**: COYPU vehicles are grouped into the classes **RS1**, **BEMU** and **Expres 230** by their
  names (the list is in `Code/config/vehicleAliases.json`). The first vehicle of each class is offered under
  the class name, so one choice applies to all lines. Every other vehicle is offered under its own name.
  When the data contain only the three classes, they are buttons; otherwise they are a drop-down list.
- **Stopping pattern**: **Os** (local), **Sp** (semi-fast), **Ex** (express).
- **Speed profile**: **TTP (line speeds)**, **V100**, **V130**, **V150**, **VK**.

Karto offers only what the loaded files contain results for:

- only vehicles with results;
- stopping patterns without results for the chosen vehicle are struck through (tooltip **Not in the data**);
- only speed profiles with results for the chosen vehicle and stopping pattern; profiles for which the
  vehicle is not certified are not offered.

If a choice is no longer in the data (for example after you change the vehicle or remove a file), Karto
moves it to the nearest available one. If only some lines have results for the choice, the panel says so,
for example **12 of 20 lines with data have results for this choice.** Lines without results are drawn
dashed grey and listed in the legend as **No data for the selected scenario**.

### Running time

- **Timetable** (on maps and prints **Timetable (T_sch)**) is the scheduled running time calculated by the timetable rules of COYPU: the margin
  and the rounding step set in the COYPU project of each line. The whole run is rounded once, so the
  rounding of individual sections does not add up. Every scheduled time is a whole multiple of the rounding
  step and is never shorter than the theoretical time.
- **Theoretical** (on maps and prints **Theoretical (T_raw-th)**) is the pure running time from the COYPU simulation.

The legend states the rule that was used, for example **T_sch by COYPU: margin 5 %, rounding 0.5 min**. If
the lines use different COYPU settings, it says **T_sch by the COYPU settings of each line** and the **Lines**
tab shows a warning.

Maps, prints and the exported web map write times as COYPU does: `mm:ss`, minutes with two digits and whole
seconds, not converted to hours (for example `03:30` or `165:30`). The studio writes the same times with
their unit, for example `3:30 min:s`, and from one hour `2:45:30 h:min:s`. Seconds are cut off, not rounded.


### Direction

**Direction** offers **Forward, along the chainage**, **Reverse, against the chainage** and **Both directions**. Each time on the map
has an arrow pointing in the direction it applies to. With **Classical simulation** the direction is the one
of the simulation and the selector is hidden.

![The side panel with the scenario By line category: separate vehicle, stopping pattern and speed profile for TEN-T lines, national lines, regional lines and the user-defined category; the map coloured by category](../img/05-scenario-by-category.png)

## Line categories

COYPU lets you assign each line a category. Karto reads it from the Karto dataset of the file:

| Category in COYPU | Shown in Karto as | Colour in **By line category** |
|---|---|---|
| TEN-T | **TEN-T** (group **TEN-T lines**) | crimson, the thickest line |
| national (celostátní) | **National** (group **National lines**) | dark blue |
| regional (regionální) | **Regional** (group **Regional lines**) | blue |
| user-defined | the name of the category | the colour stored in COYPU, otherwise a colour derived from the name |
| none | **Uncategorized** | grey |

Karto compares the category code without case, diacritics or separators, so `TEN-T`, `tent` and `Ten T` are
the same. Files from older COYPU versions with the category "celostátní/TEN-T" are read as national.

In the scenario **By line category**:

- there is one group for every category that occurs in the data;
- **TEN-T lines** use the choice of **National lines**, and user-defined categories use the choice of
  **Regional lines**, until you change their own group;
- uncategorised lines use the choice of **Regional lines**.

The category is also shown in the **Lines** tab (column, filter and sorting), in the hover card of a line,
in the legend and in the subtitle of the printed map. In the network map view, TEN-T and national lines are
main lines.

## Display

The **Display** section has:

- **Visible lines**: one tick box per category in the data. Untick a category to hide its lines. Single lines
  can be hidden in the **Show** column of the **Lines** tab.
- **Track colours** (only in the view **Running times**):

| Choice | Colours |
|---|---|
| **Classic blue** | all lines in one blue (**Railway line** in the legend) |
| **By line category** | the category colours from the table above |
| **By vehicle** | one colour for each vehicle class (RS1, BEMU, Expres 230), grey for vehicles chosen by their own name |
| **By commercial speed** | five classes: < 50, 50–70, 70–90, 90–120 and ≥ 120 km/h, from pale to dark, calculated from the chosen running time |
| **By electrification** | electrified and non-electrified lines (set on the **Lines** tab) |

![The map coloured By commercial speed, with the speed classes in the legend](../img/05-colour-by-speed.png)

## Layers

The **Layers** section switches the basemap layers on and off: **State border**, **Regional borders**,
**District borders** (drawn from level of detail 2), **Municipality borders** (drawn from level of detail 3), **Rivers** and
**Motorways**. Every border is drawn only once, as the border of the highest level it forms.

The basemap is part of Karto: borders from ČÚZK INSPIRE administrative units (CC BY 4.0), rivers and
motorways from OpenStreetMap (ODbL) via Overture Maps. A layer that is greyed out with the tooltip **layer not
built (npm run basemap)** is missing from the installed basemap.

## Legend

The legend at the bottom of the side panel is built from what the map shows at the moment: the track
colours, the stop symbols (**Major hub**, **Junction / Ex stop**, **Sp stop**, **Os stop**), a sample running
time with its arrow, the scenario of each group, the source of the times, the direction, the timetable rule
and the basemap layers. The printed map and the HTML export use the same legend.

![The legend for the scenario By line category: track colours of the four categories, stops, running time, scenario of each category, source, direction, timetable rule and basemap](../img/05-legend-by-category.png)

---

Previous: [The interactive map](04-interactive-map.md) · Next: [The Lines tab](06-lines-table.md)
