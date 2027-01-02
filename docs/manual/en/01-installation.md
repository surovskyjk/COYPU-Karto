# 1. Installation

[Contents](index.md) · [Česky](../cs/01-installation.md)

## System requirements

| Package | Operating system | What else you need |
|---|---|---|
| `COYPU-Karto-<version>-win-x64.zip` | Windows 10 or 11, 64-bit | Nothing to install. The package contains its own Node.js. |
| `COYPU-Karto-<version>-portable.zip` | Windows, macOS or Linux | Node.js **22.18 or newer**, installed from <https://nodejs.org>. |

Both packages also need a Chromium-based browser. Karto uses it for the application window and to render
PDF and PNG exports. It looks for one in this order:

- **Windows:** Microsoft Edge (part of Windows), then Google Chrome;
- **macOS:** Microsoft Edge, Google Chrome or Chromium in `/Applications`;
- **Linux:** `/usr/bin/microsoft-edge`, `/usr/bin/google-chrome`, `/usr/bin/chromium` or
  `/usr/bin/chromium-browser`.

If your browser is somewhere else, set its path as described in
[Configuration and command line](10-configuration.md#which-browser-karto-uses).

Karto does not connect to the internet. The local server listens only on `127.0.0.1`.

## Download

Releases are published on the **Releases** page of the COYPU Karto repository on GitHub. The repository is
private, so sign in to GitHub with an account that has access to it.

Each release has three files:

| File | Contents |
|---|---|
| `COYPU-Karto-<version>-win-x64.zip` | The application for Windows 10/11 x64 with a bundled, checksum-verified Node.js (`Code\runtime\node\node.exe`). |
| `COYPU-Karto-<version>-portable.zip` | The same application without Node.js, for any system with Node.js 22.18 or newer. |
| `SHA256SUMS.txt` | The SHA-256 checksums of both archives. |

Both archives contain one folder, `COYPU Karto`, with the built studio, the runtime dependencies,
`README.md`, `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.txt` (licences of the bundled parts),
`Code/release.json` (version and the commit the package was built from) and an empty data folder
`Data/CZ` with its `README.md`.

COYPU Karto can also be installed and updated from COYPU Launcher once that is released.

## Verify the checksum

`SHA256SUMS.txt` has one line per archive: the checksum, two spaces, the file name. Check the archive you
downloaded before you unpack it.

**Windows (PowerShell):**

1. Open PowerShell in the folder with the downloaded files.
2. Type `Get-FileHash .\COYPU-Karto-0.1.2-win-x64.zip` (use your file name) and press Enter.
3. Compare the value in the **Hash** column with the line for that file in `SHA256SUMS.txt`. Upper or lower
   case does not matter; every character must match.

**macOS:** run `shasum -a 256 COYPU-Karto-0.1.2-portable.zip` in Terminal and compare the result with
`SHA256SUMS.txt`.

**Linux:** run `sha256sum -c SHA256SUMS.txt --ignore-missing` in the download folder. It prints `OK` next
to each archive that matches.

If the values differ, delete the archive and download it again. Do not start a package whose checksum does
not match.

## Unpack and first start (Windows package)

1. If Windows marks the downloaded archive as coming from the internet, right-click it, choose
   **Properties** and tick **Unblock**.
2. Unpack the archive anywhere you have write access, for example into your Documents folder. You get a
   folder named `COYPU Karto`.
3. Copy your `.coypu` files into `COYPU Karto\Data\CZ` (see [Preparing the data](03-preparing-data.md)).
   You can also start without data and add files later.
4. Open `COYPU Karto\Code` and double-click `Karto.cmd`.

A console window opens and shows two lines similar to these:

```text
COYPU Karto: 20 line(s) loaded from <your Karto folder>\Data\CZ
COYPU Karto studio: http://127.0.0.1:<port>/studio/
```

Then the studio opens in its own Edge (or Chrome) window without an address bar. The port is chosen at random on
every start. Keep the console window open while you work.

![The COYPU Karto studio at the first start with an empty data folder: the header with tabs, the side panel and a map of Czechia with the note that there are no data](../img/01-first-start-empty.png)

With an empty data folder, the map shows the basemap of Czechia and the note **No data – put .coypu files
into the Data/CZ folder**. As soon as you copy files into the folder, Karto loads them without a restart.

## First start of the portable package

1. Install Node.js 22.18 or newer if you do not have it.
2. Unpack the archive. You get a folder named `COYPU Karto`.
3. Copy your `.coypu` files into `COYPU Karto/Data/CZ`.
4. Start Karto:
   - Windows: double-click `Code\Karto.cmd`;
   - macOS or Linux: open a terminal in `COYPU Karto/Code` and run `./karto.sh`.

Both scripts check the Node.js version first. If Node.js is missing or older than 22.18, they stop with a
message and a link to <https://nodejs.org>.

## Running from the source code

If you work with a clone of the repository instead of a release package, start `Code/Karto.cmd` (Windows)
or `Code/karto.sh` (macOS, Linux) in the same way. On the first start the script installs the dependencies
(`npm ci`), which needs internet access, and builds the studio. After every update of the source code the
studio is rebuilt automatically at the next start.

## Ending Karto

Close the studio window. Karto then stops its server and the console window closes.

If the studio does not run in its own window (for example after starting with `--no-browser`, see
[chapter 10](10-configuration.md)), stop Karto with **Ctrl+C** in the console window.

## Where Karto keeps its files

Everything stays inside the `COYPU Karto` folder, except the profile of the application window.

| What | Where |
|---|---|
| Your `.coypu` files | `Data/CZ/` (subfolders are scanned too) |
| Electrification and gauge you set, file dates, station aliases | `Data/CZ/_karto/` |
| Your studio settings (scenario, display, language, coordinate system) | `Code/config/karto.local.json` |
| Default settings shipped with Karto | `Code/config/karto.config.json` |
| Exported PDF, PNG and HTML maps | `Code/exports/` |
| Cache of read `.coypu` files | `Code/.cache/` |
| Browser profile of the application window | `%LOCALAPPDATA%\COYPU Karto\edge` on Windows, `~/.local/share/COYPU Karto/edge` on macOS and Linux |

The CSV exports of the **Lines** and **Running times** tabs are browser downloads and go to the download
folder of the browser.

## Which version you have

- `Code/release.json` in a release package names the version, the commit and the variant (`win-x64` or
  `portable`).
- `CHANGELOG.md` lists the changes of every version.
- Every printed map sheet ends with **Made with COYPU Karto** and the version, and the exported HTML map
  shows the version below its legend.

## Update

1. Close Karto.
2. Download the new archive and verify its checksum.
3. Unpack it into the same place, over the existing `COYPU Karto` folder, and confirm that files are
   replaced.

The archives do not contain your data in `Data/CZ` (including `Data/CZ/_karto`), your settings in
`Code/config/karto.local.json` or your exports in `Code/exports`, so these stay as they are.

## Uninstall

1. Close Karto.
2. Copy away anything you want to keep: your `.coypu` files and the `_karto` folder from `Data/CZ`, and your
   maps from `Code/exports`.
3. Delete the `COYPU Karto` folder.
4. Optionally delete the window profile folder: `%LOCALAPPDATA%\COYPU Karto` on Windows,
   `~/.local/share/COYPU Karto` on macOS and Linux.

There is no installer: deleting the folder removes the application.

---

Previous: [Contents](index.md) · Next: [Quick start](02-quick-start.md)
