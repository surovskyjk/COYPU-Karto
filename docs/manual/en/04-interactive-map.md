# 4. The interactive map

[Contents](index.md) · [Česky](../cs/04-interactive-map.md)

## The studio window

The studio has the same layout on every tab:

- **Header** (dark bar at the top): the name of the application, the tabs **Map**, **Lines**, **Travel
  times**, **Print and export** and **HTML for web**, the search box, the coordinate system and the
  language.
- **Side panel** (left): the view, the scenario, the display options, the basemap layers and the legend.
  The side panel applies to all tabs: the map, the print preview and the HTML export all follow it. It is
  described in [chapter 5](05-scenarios-and-categories.md).
- **Work area** (right): the map on the **Map** tab, a table or a form with a preview on the other tabs.

Karto remembers the view, the scenario, the display options, the coordinate system and the language in
`Code/config/karto.local.json`, so the studio opens the same way next time.

Beside the name in the header stands the version number with the label **In development**. Click it to open
the **About** window.

![The Map tab zoomed in on line 092 with the hover card of the section Neratovice → Chlumín: length, both travel times, commercial speed and the highest speed reached](../img/04-map-controls.png)

## Moving around the map

| Action | Mouse or touch | Keyboard (click the map first) |
|---|---|---|
| Move the map | Drag with the left mouse button or one finger | Arrow keys |
| Zoom in | Mouse wheel forward, double-click, or spread two fingers | **+** or **=** |
| Zoom out | Mouse wheel back, or pinch two fingers | **-** |
| Show the whole network | Button **⤢** (**Whole network**) | **0** |
| Show the whole of Czechia | Button **CZ** (**Whole Czechia**) | **9** |
| Open or close the travel time between stations | Button **A–B** | **Esc** closes it |

The buttons **+** (**Zoom in**) and **−** (**Zoom out**) sit in the top-right corner together with **⤢**,
**CZ** and **A–B**. Below them is the north arrow, which points to true north at the centre of the view.
**CZ** zooms out to the whole country even when the data contain a single line.

The scale bar in the bottom-left corner shows a distance and the scale of the view, for example
`20 km · 1 : 1 497 000`. The bottom-right corner shows the current **Level of detail**.

Labels are placed again after every movement, so they may disappear for a moment while you drag or zoom.

## Levels of detail

What the map shows depends on the scale:

| Level | Scale | Stations and travel times | Basemap |
|---|---|---|---|
| LOD 1 | 1 : 1 000 000 and smaller | main nodes and the travel times between them | state border, regional borders, main rivers, motorways |
| LOD 2 | between 1 : 1 000 000 and 1 : 350 000 | adds the Sp stops and the times between them | adds district borders and longer rivers |
| LOD 3 | 1 : 350 000 and larger | all Os stops and the times between neighbouring stops | adds municipality borders and further rivers |

At LOD 1 and 2 the time between two nodes includes the dwells at the stops in between. Each travel time has
an arrow that shows the direction it applies to.

The scale limits can be changed in the configuration (see [chapter 10](10-configuration.md)).

## The hover card

Point at an object on the map to see a card with its details.

- **A section between two stops:** the line number and name, **Section** (from → to), **Length**, **Travel
  time T_sch**, **Travel time T_raw-th**, **Commercial speed** (length divided by the timetable time) and
  **Max achieved speed** from the COYPU simulation. The last line of the card names the vehicle, stopping
  pattern, speed profile and source of the times.
- **A station:** the line or lines that serve it, **Municipality**, **Population** and, for each line, the
  stopping patterns (Os, Sp, Ex) that stop there.
- **A line** (in the network map view, also its line number): **Category**, **Traction**, **Gauge**,
  **Length** and **Stops Os / Sp / Ex**.

A time shown as **no data** means that the file has no result for that section in the chosen scenario.

## Search

1. Click the search box **Search line, station or municipality…** in the header.
2. Type a line number, a station name or a municipality. Case and diacritics do not matter.
3. Choose one of the results (at most eight) with the mouse, or with the arrow keys and **Enter**.

Karto switches to the **Map** tab and zooms to the line, station or municipality. **Nothing found** means
that no loaded line, station or municipality matches.

## Travel time between stations (A–B)

The tool **Travel time between stations** finds the fastest connection between two stations over the
loaded lines.

1. Click the button **A–B** under the zoom buttons. A panel opens in the top-left corner of the map.
2. Click the start station on the map. It gets the marker **A** and its name appears in the field **From**.
3. Click the destination station. It gets the marker **B** and appears in the field **To**.
4. Read the result in the panel. The route is highlighted on the map.
5. To swap the two stations, click **⇅** (**Swap stations**).
6. To close the panel, click **×** (**Close**) or press **Esc**.

Instead of clicking, you can type a station name into **From** or **To** and pick it from the suggestions.
Names that occur more than once are followed by the line numbers in parentheses. A third click on the map
starts a new pair: the clicked station becomes **A** again.

![The panel Travel time between stations with a connection from Praha hl. n. to Brno hl. n. over three lines, and the route highlighted on the map](../img/04-map-route-tool.png)

The panel shows:

- the travel time in the metric chosen in the side panel (**Timetable (T_sch)** or **Theoretical
  (T_raw-th)**) in large digits, and the other metric below it;
- **Distance**, **Commercial speed** and **Changes**;
- every ride of the connection: line number, from → to, travel time, **stops in between**, the highest speed
  reached, and the vehicle, stopping pattern and speed profile of that line.

How the connection is found:

- Only lines with results in the current scenario are used, in both directions.
- Changes are possible at stations shared by two lines. **Change times are not included.**
- The time of one ride is the sum of its sections and of the dwells between them, so for a single line it
  equals the origin-to-destination time in COYPU.

Messages in the panel:

| Message | Meaning |
|---|---|
| **Choose two different stations.** | **From** and **To** name the same station. |
| **…: the selected scenario does not stop here or has no results for this line.** | The station is not served in the chosen stopping pattern, or the line has no results. Choose another stopping pattern or station. |
| **No connection between the stations over lines with results of the selected scenario.** | The two stations are not connected by lines that have results. |
| **Station “…” not found.** | The typed name matches no station. Pick a name from the suggestions. |

## The network map view

At the top of the side panel, **View** switches between **Travel times** and **Network map**. The network
map draws the railway network in the style of the network map of the Czech railway timetable:

- a white background, the state border as a light grey band and muted other layers;
- main lines (TEN-T and national) thick, secondary lines (regional, user-defined categories and
  uncategorised) thin;
- electrified lines with cross ticks, narrow-gauge lines dashed;
- orange line numbers repeated along each line, more often when you zoom in;
- stations as small circles with dark blue names, regional capitals in capital letters (PRAHA, BRNO …);
- a legend that lists only the symbols that actually occur in the map.

Tick **Show travel times** under **View** to add the travel times of the current scenario to the network
map. The scenario section then appears in the side panel.

![The network map view with main and secondary lines, electrified lines with ticks, orange line numbers, regional capitals in capital letters and the legend in the side panel](../img/04-map-network-view.png)

Electrification and narrow gauge come from the **Lines** tab ([chapter 6](06-lines-table.md)); a line with no
setting is drawn as non-electrified standard gauge.

## Coordinate system

The selector next to the search box sets the map projection. The choices are:

- **EPSG:5514 · S-JTSK / Krovak East North** (default)
- **EPSG:25833 · ETRS89 / UTM zone 33N**
- **EPSG:3035 · ETRS89-extended / LAEA Europe**
- **EPSG:3857 · WGS 84 / Pseudo-Mercator**

The choice applies to the map, the printed sheet and the HTML export. The printed scale bar and scale are
corrected for the scale factor of the projection.

---

Previous: [Preparing the data](03-preparing-data.md) · Next: [Scenarios, line categories and map style](05-scenarios-and-categories.md)
