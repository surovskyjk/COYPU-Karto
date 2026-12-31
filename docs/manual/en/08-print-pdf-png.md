# 8. Print and export: PDF and PNG

[Contents](index.md) · [Česky](../cs/08-print-pdf-png.md)

The **Print and export** tab composes a complete map sheet and saves it as a vector PDF or as a PNG image.
The form is on the left, a live preview of the sheet on the right. The sheet shows the view, scenario,
display options and layers chosen in the side panel ([chapter 5](05-scenarios-and-categories.md)), in the
language of the studio.

![The Print and export tab: the form with paper, orientation, map scale, level of detail, legend corner, title, author, PNG resolution and detail insets, and the preview of an A3 landscape sheet](../img/08-print-composer.png)

## Sheet settings

| Control | Choices | Default |
|---|---|---|
| **Paper** | A4, A3, A2, A1, A0 | A3 |
| **Orientation** | **Landscape**, **Portrait** | **Landscape** |
| **Map scale** | **By extent**: the scale is chosen so that the extent fits the map field, then rounded to a "nice" scale. **Fixed**: the scale chosen in the list below. | **By extent** |
| **Fixed scale** | 1 : 50 000 to 1 : 5 000 000 | 1 : 1 000 000 |
| **Level of detail** | **By scale**, **Level of detail 1**, **2** or **3** | **By scale** |
| **Legend corner** | **Bottom left**, **Bottom right**, **Top left**, **Top right** | **Bottom left** |
| **Title** | your text; empty = **Travel times on the Czech railway network** (in the network map view **Railway network of Czechia**) | empty |
| **Subtitle** | your text; empty = the scenario, for example `BEMU · Local (Os) · V150 · Timetable (T_sch)` (in the network map view **Data as of** and the date of the data) | empty |
| **Author** | your text, printed in the colophon | the `author` value of the configuration (empty) |
| **Created** | the date printed in the colophon | today |
| **PNG resolution** | 150 dpi, 300 dpi, 600 dpi | 300 dpi |

By default the sheet shows the whole network. To print another area:

1. Go to the **Map** tab and move the map to the area you want.
2. Go back to the **Print and export** tab.
3. Click **Use the map view extent**.

Below the export buttons, a status line shows the true scale and the level of detail of the sheet, for
example `Scale 1 : 1,250,000, level of detail 1`. If some running times did not fit on the sheet, it adds **Running time labels
not placed:** and their number. Choose a larger paper, a larger scale or a lower level of detail to make room.

## Detail insets

Detail insets are small maps of busy areas at a larger scale, placed in a corner of the sheet. They are
printed only into the PDF and PNG.

![The print composer in the network map view, with the insets Praha, Ostravsko and Brno switched on and visible in the preview](../img/08-print-network-insets.png)

There are three default insets: **Prague**, **Ostrava region** (Ostrava, Havířov, Karviná, Bohumín,
Frýdek-Místek) and **Brno**. They are switched on automatically in the network map view until you change
any inset yourself. Each inset row has:

- a tick box that switches the inset on or off;
- the title (empty = the default name);
- the corner: **Top left**, **Top right**, **Bottom left**, **Bottom right**;
- the size: **small**, **medium** or **large** (relative to the width of the map field).

To add your own inset:

1. On the **Map** tab, move the map to the area of the inset.
2. On the **Print and export** tab, click **Add inset from the map**.
3. Change its title, corner and size in the new row. Click **✕** (**Remove**) to delete it again.

How insets are placed:

- A default inset is found from the municipalities of the stations in the data. If the data contain none of
  its municipalities, or the page has no room left, the inset is left out and the status line says
  **Inset … was not placed: the data contain none of its municipalities or the page has no room left**.
- Insets in the same corner are stacked, together with the legend. The scale bar and the north arrow keep
  clear of them, and labels of the main map do not run into them.
- Each inset has its own level of detail and labels. Its area is marked in the main map with a dashed frame.

## What the map sheet contains

- the title and subtitle;
- the map field, clipped to its frame;
- the legend, with only the elements that occur on the sheet;
- a graphic and a numerical scale (the true scale, corrected for the scale factor of the projection);
- a north arrow pointing to true north (rotated by the meridian convergence);
- the colophon: author, data sources, coordinate system, date of creation, date of the data, Karto version
  and a short fingerprint of the data;
- the detail insets, if any.

## Export

1. Set up the sheet and check the preview.
2. Click **Export PDF** or **Export PNG**.
3. Wait until the status changes from **Exporting…** to **Saved:** followed by the path of the file.

The file is written into `Code/exports` (see [chapter 10](10-configuration.md) to change the folder). Its name
is `coypuKarto-<paper>-<orientation>-<created date>-<code>.pdf` or `.png`, where the code is derived from the
settings, so a different setting never overwrites an earlier file. The file name under the status is a link
that downloads a copy through the browser.

- **PDF** is a vector file: lines are paths, and text is real text with an embedded subset of the font.
- **PNG** has exactly the size of the paper at the chosen resolution (for example A4 at 150 dpi gives
  1754 × 1240 pixels) and is rendered from the same vector page.

The longer side of a PNG may have at most 16,000 pixels. A1 and A0 at 600 dpi are larger; Karto then stops
with a message that names the highest resolution possible for that paper.

![A PNG exported at A4 landscape and 150 dpi in the network map view, with the insets Praha, Ostravsko and Brno, the legend and the colophon](../img/08-print-page-network.png)

The export uses a headless instance of Edge, Chrome or Chromium. If none is installed, the export stops with
**No Edge, Chrome or Chromium installation found for export** (see [Troubleshooting](12-troubleshooting.md)).

---

Previous: [The Running times tab](07-travel-times.md) · Next: [HTML for web and WordPress / Elementor](09-html-for-web.md)
