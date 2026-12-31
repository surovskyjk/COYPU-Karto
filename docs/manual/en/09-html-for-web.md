# 9. HTML for web and WordPress / Elementor

[Contents](index.md) · [Česky](../cs/09-html-for-web.md)

The **HTML for web** tab exports the map as a self-contained HTML snippet. You paste the snippet into an
**HTML** widget of the Elementor page builder in WordPress, and visitors of the page get the interactive map:
zooming, search, hover cards, the legend and, if you allow it, the scenario controls.

## Properties of the exported map

- **No connection to WordPress and no credentials.** Karto uploads nothing. You copy the code and paste it
  yourself.
- **Self-contained.** The data, the map program and a fallback font are inside the snippet. The map loads
  nothing from the internet and uses no API keys.
- **Isolated.** The map runs in a Shadow DOM, so the styles of the WordPress theme and of Elementor do not
  affect it, and the map does not affect the page.
- **Deterministic.** The same data and the same settings give a byte-identical file: there is no time
  stamp, the order is stable, the compression is deterministic and the identifier of the map is derived from
  its content.
- If the script runs again (for example while you edit the page in Elementor), the map is not inserted twice.
  One page can hold several maps.
- **Font:** visitors with the Bahnschrift font installed (Windows) see Bahnschrift. Others (for example on
  macOS, iOS or Android) get the embedded fallback font Barlow Semi Condensed (SIL Open Font License).
  Bahnschrift itself is not embedded, because its licence does not allow it.

## Export settings

![The HTML for web tab: file name, title, map height, in-map controls, detail options, speed profiles, size table, the buttons Create HTML and Copy code for Elementor, the generated code and a preview of the exported map](../img/09-html-export.png)

The exported map shows the view, scenario, display options and layers chosen in the side panel, in the
language of the studio. On the tab itself you set:

| Control | What it does | Default |
|---|---|---|
| **File name** | Base name of the exported files. Only letters without diacritics, digits, `_` and `-` are kept. | `coypuKarto` |
| **Title** | Title at the top of the side panel of the exported map, and the title of the standalone page. | empty |
| **Map height** | Height of the map on the page, as a number with `px`, `vh`, `rem`, `em` or `%`, for example `600px`. Another value falls back to the default. The map is always at least 420 px high. | `80vh` |
| **In-map controls** | **Full controls**: visitors get the same side panel as the studio (view, scenario, display, layers). **Fixed scenario**: visitors see only the legend, and the map shows the scenario you chose. | **Full controls** |
| **Include detailed geometry (level of detail 3)** | Includes the detail needed for level of detail 3 (all Os stops). | on |
| **Include municipality borders** | Includes the municipality borders layer. It makes the file much larger. The other basemap layers are always included. | off |
| **Speed profile** | The speed profiles visitors can choose. | the profiles used by the current scenario |
| **Use the map view extent** | Uses the current view of the **Map** tab as the starting view of the exported map. | the whole network |

The table below the settings shows the size of the parts — **Map runtime**, **Network data**, **Basemap**,
**Fallback font** — and the total **Size**, and is updated after every change. If the total exceeds the
recommended limit, the warning **Size exceeds the recommended limit of 1500 kB** appears. The limit is the
value `export.htmlBudgetKb` of the configuration. To make the file smaller, untick **Include detailed geometry (level of detail 3)**,
choose **Fixed scenario** or tick fewer speed profiles.

## Generate the HTML

1. Set the side panel and the export settings.
2. Click **Create HTML**.

Karto writes three files into `Code/exports`:

| File | Use |
|---|---|
| `<file name>.elementor.html` | The code to paste into the Elementor **HTML** widget. |
| `<file name>.standalone.html` | A complete web page with the map filling the window, for a preview or for an `<iframe>`. |
| `<file name>.preset.json` | All settings of this export, to generate exactly the same output again (see [chapter 10](10-configuration.md#exports-from-the-command-line)). |

The generated code appears in the text box under the buttons, the paths of the saved files below it, and the
standalone page in the preview on the right.

![The standalone page of the exported map in a desktop browser: the map with search and zoom buttons, the side panel with display options and the legend, and the credits line at the bottom](../img/09-html-standalone.png)

## Insert the map into a WordPress page with Elementor

1. On the **HTML for web** tab, click **Create HTML**.
2. Click **Copy code for Elementor**. The message **Copied to clipboard** appears.
3. In WordPress, open the page in the Elementor editor.
4. Add an **HTML** widget to the place where the map should be.
5. Paste the code into the code field of the widget.
6. Save or publish the page.

If copying to the clipboard does not work, open `<file name>.elementor.html` from `Code/exports` in a text
editor, select everything and copy it.

Paste the whole code: a `<div>` and two `<script>` elements. The map needs JavaScript; without it the page
shows **This interactive map needs JavaScript.**

## How the exported map behaves

- Visitors can drag and zoom the map, use the buttons **+**, **−**, **⤢**, **CZ** and **A–B**, search for
  lines, stations and municipalities, and point at objects to see the hover cards, as in the studio
  ([chapter 4](04-interactive-map.md)).
- Choices made by visitors are not stored; every page load starts with the exported settings.
- Below the legend is the credits line: the Karto version, © OpenStreetMap contributors and the sources of
  the basemap. Do not hide it.
- If the map is narrower than 720 px (for example on a phone), the side panel is hidden and a **Legend**
  button above the map opens it.

![The exported map on a narrow screen: the Legend button and the search box above the map, the panel hidden](../img/09-html-narrow.png)

## Updating the map on the website

When you add or update lines:

1. Put the new `.coypu` files into `Data/CZ`.
2. Generate the HTML again with the same settings.
3. Replace the content of the **HTML** widget with the new code and save the page.

Without opening the studio, the export can be repeated from the saved preset on the command line (see
[chapter 10](10-configuration.md#exports-from-the-command-line)).

---

Previous: [Print and export: PDF and PNG](08-print-pdf-png.md) · Next: [Configuration and command line](10-configuration.md)
