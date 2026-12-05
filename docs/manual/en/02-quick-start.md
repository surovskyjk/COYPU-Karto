# 2. Quick start

[Contents](index.md) · [Česky](../cs/02-quick-start.md)

This chapter is one complete first session: from an empty data folder to a travel-time map saved as a PDF.
You need Karto unpacked as described in [chapter 1](01-installation.md) and at least one `.coypu` file saved
by a current COYPU (format v2, see [chapter 3](03-preparing-data.md)).

## Load the data

1. Copy your `.coypu` files into the folder `Data/CZ` of your Karto folder.
2. Double-click `Code\Karto.cmd` (on macOS or Linux run `./karto.sh` in the `Code` folder).
3. Wait until the studio window opens on the **Map** tab.

The map is zoomed to the whole network. When the files cover a large part of the country, it starts at level
of detail 1: the main nodes, the lines between them and a travel time with a direction arrow on each section.

![The Map tab with a loaded network: side panel with the scenario on the left, the travel-time map of Czechia on the right, zoom buttons in the top-right corner, scale bar bottom left and the level of detail bottom right](../img/02-quick-start-map.png)

## Choose what the map shows

4. In the side panel, under **Scenario**, leave **Travel time source** on **Scenario matrix** and the mode on
   **Uniform**.
5. Under **All lines**, click a vehicle, for example **BEMU**.
6. Under **Stopping pattern**, click **Os**.
7. In **Speed profile**, choose a profile, for example **V150**.
8. Under **Travel time**, click **Timetable (T_sch)**.
9. In **Direction**, choose **Forward (rising chainage)**.

The map changes after each click. Karto offers only the vehicles, stopping patterns and speed profiles for
which the loaded files contain results ([chapter 5](05-scenarios-and-categories.md)).

## Look at the map

10. Turn the mouse wheel over the map to zoom in. At larger scales Karto shows Sp stops (level of detail 2)
    and then all Os stops (level of detail 3).
11. Point at a line between two stations. A card shows the line, the section, its length, both travel times,
    the commercial speed and the highest speed reached.
12. Press **0** (with the map focused) or click **⤢** to see the whole network again.

## Export a PDF

13. Click the **Print and export** tab. The right half shows a live preview of the map sheet.
14. In **Paper**, choose **A3**; in **Orientation**, choose **Landscape**.
15. Leave **Title** and **Subtitle** empty to get the automatic title and a subtitle that names the scenario,
    or type your own.
16. Type your name or organisation into **Author** if you want it in the colophon.
17. Click **Export PDF**.
18. Wait until the status below the buttons changes from **Exporting…** to **Saved:** followed by the path of
    the file.

The PDF is in the folder `Code/exports`. Its name contains the paper, the orientation, the date and a short
code, for example `coypuKarto-A3-landscape-2026-12-04-1a2b3c4d.pdf`. The file name under the status is a
link: clicking it downloads a copy through the browser.

## What next

- Learn all map controls: [The interactive map](04-interactive-map.md).
- Give each line category its own vehicle: [Scenarios, line categories and map style](05-scenarios-and-categories.md).
- Put the map on a website: [HTML for web and WordPress / Elementor](09-html-for-web.md).

---

Previous: [Installation](01-installation.md) · Next: [Preparing the data](03-preparing-data.md)
