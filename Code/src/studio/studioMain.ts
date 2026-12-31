// Studio application: map inspection, print composer with PDF and PNG export, HTML export for Elementor and data overview
import { createTranslator } from "../core/i18n/i18n.ts";
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import type { Bbox, CompiledNetwork, FileReport, LineAttributes, LineCategory, ProjectedBasemap, TierKey } from "../core/model/types.ts";
import type { InsetSize, InsetSpec, LegendCorner, PaperName, PrintJob } from "../core/print/printJob.ts";
import { defaultInsets, niceScaleDenominators } from "../core/print/printJob.ts";
import { buildLegend } from "../core/render/legendModel.ts";
import type { DisplayState, Scene } from "../core/render/scene.ts";
import { defaultLayerVisibility, layersVersion } from "../core/render/styles.ts";
import type { ColorMode } from "../core/render/styles.ts";
import { viewBbox } from "../core/render/view.ts";
import type { LodThresholds } from "../core/render/view.ts";
import { defaultScenarioState, fitScenarioToData } from "../core/scenarioResolver.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";
import { buildSearchIndex } from "../core/search.ts";
import type { SearchEntry } from "../core/search.ts";
import { buildControlsPanel } from "../viewer/controlsPanel.ts";
import { fieldRow, h, segmented, selectBox, withIcon } from "../viewer/dom.ts";
import { fontFaceCss, preloadFonts } from "../viewer/fontFaceCss.ts";
import { buildLegendView } from "../viewer/legendView.ts";
import { MapView } from "../viewer/mapView.ts";
import { buildSearchBox } from "../viewer/searchBox.ts";
import { viewerCss } from "../viewer/viewerCss.ts";
import { LinesTable } from "./linesTable.ts";
import type { LinesTableContext } from "./linesTable.ts";
import { studioCss } from "./studioCss.ts";
import { studioIcons } from "./studioIcons.ts";
import { createStudioTranslator } from "./studioTexts.ts";
import { TravelTimesView } from "./travelTimesView.ts";

interface HostState {
  version: string;
  config: {
    author: string;
    language: string;
    crsCode: string;
    lod: LodThresholds;
    scenario: Omit<ScenarioState, "lineOverrides" | "hiddenLineIds" | "visibleCategories"> & Partial<ScenarioState>;
    display: { colorMode: string; layers: Record<string, boolean>; viewMode?: string; showTimesInNetwork?: boolean };
    network: { uncategorizedAs: LineCategory };
    export: { htmlBudgetKb: number };
  };
  crsOptions: Array<{ code: string; name: string }>;
  dataFolder: string;
  files: FileReport[];
  warnings: string[];
  lineCount: number;
  stationCount: number;
  contentHash: string;
}

type TabKey = "map" | "print" | "html" | "lines" | "times";

// GET a JSON resource from the local host
async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

// POST JSON to the local host and parse the JSON answer
async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const parsed = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(parsed.error ?? `${url}: ${response.status}`);
  return parsed;
}

// Debounce a function call
function debounce<T extends unknown[]>(callback: (...values: T) => void, delayMs: number): (...values: T) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...values: T) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => callback(...values), delayMs);
  };
}

// Today in ISO date format
function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

class Studio {
  private state!: HostState;
  private translator!: Translator;
  private mapTranslator!: Translator;
  private network!: CompiledNetwork;
  private basemap!: ProjectedBasemap;
  private scenario!: ScenarioState;
  private display!: DisplayState;
  private mapView!: MapView;
  private searchIndex: SearchEntry[] = [];
  private activeTab: TabKey = "map";
  private readonly panes = new Map<TabKey, HTMLDivElement>();
  private readonly tabButtons = new Map<TabKey, HTMLButtonElement>();
  private readonly sidePanel = h("div");
  private readonly legendHost = h("div");
  private linesTable: LinesTable | null = null;
  private travelTimes: TravelTimesView | null = null;
  private readonly toast = h("div", { className: "studioToast", attributes: { role: "status" } });
  private printFrame!: HTMLIFrameElement;
  private printStatus!: HTMLDivElement;
  private htmlStatus!: HTMLDivElement;
  private printJob!: PrintJob;
  private insetsTouched = false;
  private readonly insetsHost = h("div", { className: "studioInsets" });
  private printTitleInput: HTMLInputElement | null = null;
  private htmlPreset: Record<string, unknown> = {};

  // Load everything and build the interface
  async start(root: HTMLElement): Promise<void> {
    const style = document.createElement("style");
    style.textContent = `${fontFaceCss((fileName) => `/fonts/${fileName}`)}${viewerCss}${studioCss}`;
    document.head.append(style);
    this.state = await getJson<HostState>("/api/state");
    this.translator = createStudioTranslator(this.state.config.language);
    this.mapTranslator = createTranslator(this.state.config.language);
    document.documentElement.lang = this.translator.language;
    this.scenario = { ...defaultScenarioState, ...this.state.config.scenario };
    const configDisplay = this.state.config.display;
    this.display = { colorMode: configDisplay.colorMode as ColorMode, layers: { ...defaultLayerVisibility, ...configDisplay.layers }, locale: this.translator.locale, uncategorizedAs: this.state.config.network.uncategorizedAs, viewMode: configDisplay.viewMode === "network" ? "network" : "travelTimes", showTimesInNetwork: configDisplay.showTimesInNetwork === true };
    await this.loadData();
    this.scenario = fitScenarioToData(this.scenario, this.network.lines, this.display.uncategorizedAs);
    await preloadFonts();
    this.printJob = this.defaultPrintJob();
    this.buildLayout(root);
    this.mapView.setData(this.network, this.basemap, true);
    this.mapView.setState(this.scenario, this.display);
    this.listenForChanges();
    setInterval(() => void fetch("/api/heartbeat").catch(() => undefined), 10000);
    void fetch("/api/heartbeat");
  }

  // Fetch the network and basemap in the configured CRS
  private async loadData(): Promise<void> {
    const crs = encodeURIComponent(this.state.config.crsCode);
    [this.network, this.basemap] = await Promise.all([getJson<CompiledNetwork>(`/api/network?crs=${crs}`), getJson<ProjectedBasemap>(`/api/basemap?crs=${crs}`)]);
    this.searchIndex = buildSearchIndex(this.network);
  }

  // Persist scenario and display choices into the untracked local configuration
  private readonly saveSettings = debounce(() => {
    void postJson("/api/settings", { scenario: this.scenario, display: { colorMode: this.display.colorMode, layers: this.display.layers, layersVersion, viewMode: this.display.viewMode, showTimesInNetwork: this.display.showTimesInNetwork } }).catch(() => undefined);
  }, 800);

  // Header, sidebar and tab panes
  private buildLayout(root: HTMLElement): void {
    const t = this.translator.t;
    const tabs = h("nav", { className: "studioTabs", attributes: { role: "tablist" } });
    const tabTitles: Array<[TabKey, MessageKey]> = [["map", "tabMap"], ["lines", "tabLines"], ["times", "tabTimes"], ["print", "tabPrint"], ["html", "tabHtml"]];
    for (const [key, title] of tabTitles) {
      const button = h("button", { className: `studioTab${key === this.activeTab ? " isActive" : ""}`, text: t(title), attributes: { type: "button", role: "tab" }, onClick: () => this.showTab(key) });
      this.tabButtons.set(key, button);
      tabs.append(button);
    }
    const languageSelect = selectBox([["cs", "Čeština"], ["en", "English"]], this.translator.language, (value) => void postJson("/api/settings", { language: value }).then(() => location.reload()));
    const crsSelect = selectBox(this.state.crsOptions.map((option): [string, string] => [option.code, `${option.code} · ${option.name}`]), this.state.config.crsCode, (value) => void this.changeCrs(value));
    crsSelect.title = t("fieldCrs");
    const header = h("header", { className: "studioHeader" }, [
      h("div", { className: "studioBrand" }, [h("span", { className: "studioBrandLogo" }), h("span", { className: "studioBrandName" }, [h("b", { text: "COYPU" }), " Karto"]), h("span", { className: "studioBrandSub", text: t("appSubtitle") })]),
      tabs,
      h("div", { className: "studioHeaderRight" }, [buildSearchBox(this.translator, () => this.searchIndex, (entry) => { this.showTab("map"); this.mapView.zoomToBbox(entry.bbox); }), crsSelect, languageSelect]),
    ]);
    this.rebuildSidePanel();
    const side = h("aside", { className: "studioSide" }, [this.sidePanel, this.legendHost]);
    const main = h("main", { className: "studioMain" });
    for (const [key] of tabTitles) {
      const pane = h("div", { className: `studioPane${key === this.activeTab ? " isActive" : ""}`, attributes: { role: "tabpanel" } });
      this.panes.set(key, pane);
      main.append(pane);
    }
    root.append(h("div", { className: "studio" }, [header, h("div", { className: "studioBody" }, [side, main])]), this.toast);
    this.mapView = new MapView(this.panes.get("map") as HTMLDivElement, { translator: this.translator, lodThresholds: this.state.config.lod, styleHost: document.body, icons: studioIcons });
    this.mapView.onSceneChange((scene) => this.renderLegend(scene));
    this.buildPrintPane(this.panes.get("print") as HTMLDivElement);
    this.buildHtmlPane(this.panes.get("html") as HTMLDivElement);
    this.linesTable = new LinesTable(this.linesContext());
    (this.panes.get("lines") as HTMLDivElement).append(this.linesTable.root);
  }

  // Scenario controls in the sidebar
  private rebuildSidePanel(): void {
    this.sidePanel.innerHTML = "";
    this.sidePanel.append(buildControlsPanel({ translator: this.translator, network: this.network, basemap: this.basemap, scenario: this.scenario, display: this.display, onChange: (scenario, display) => {
      const isViewChange = display.viewMode !== this.display.viewMode;
      this.scenario = scenario;
      this.display = display;
      this.mapView.setState(scenario, display);
      if (isViewChange) this.followViewMode();
      this.saveSettings();
      this.refreshPrintPreview();
      this.refreshHtmlReport();
    } }));
  }

  // Apply a scenario changed outside the sidebar and keep the sidebar in sync
  private applyScenario(scenario: ScenarioState): void {
    this.scenario = fitScenarioToData(scenario, this.network.lines, this.display.uncategorizedAs);
    this.mapView.setState(this.scenario, this.display);
    this.rebuildSidePanel();
    this.renderLinesTable();
    this.saveSettings();
  }

  // Legend of the current map scene
  private renderLegend(scene: Scene): void {
    this.legendHost.innerHTML = "";
    this.legendHost.append(h("div", { className: "kartoSection" }, [h("div", { className: "kartoSectionTitle", text: this.translator.t("panelLegend") }), buildLegendView(buildLegend(this.network, scene, this.scenario, this.display, this.mapTranslator))]));
    this.legendHost.append(h("div", { className: "studioCredit", text: ["© OpenStreetMap contributors", ...this.basemap.sources].join(" · ") }));
  }

  // Switch the visible tab
  private showTab(key: TabKey): void {
    this.activeTab = key;
    for (const [tabKey, pane] of this.panes) pane.classList.toggle("isActive", tabKey === key);
    for (const [tabKey, button] of this.tabButtons) button.classList.toggle("isActive", tabKey === key);
    if (key === "print") this.refreshPrintPreview();
    if (key === "html") this.refreshHtmlReport();
    if (key === "times" && !this.travelTimes) {
      this.travelTimes = new TravelTimesView({ translator: this.translator, network: this.network });
      (this.panes.get("times") as HTMLDivElement).append(this.travelTimes.root);
    }
  }

  // Change the display CRS and reload the projected data
  private async changeCrs(code: string): Promise<void> {
    this.state = await postJson<HostState>("/api/settings", { crsCode: code });
    await this.loadData();
    this.printJob.crsCode = code;
    this.printJob.extent = null;
    this.mapView.setData(this.network, this.basemap, true);
    this.refreshPrintPreview();
  }

  // Server-sent data change events reload the network
  private listenForChanges(): void {
    const events = new EventSource("/api/events");
    events.addEventListener("dataChanged", () => {
      void (async () => {
        this.state = await getJson<HostState>("/api/state");
        await this.loadData();
        this.scenario = fitScenarioToData(this.scenario, this.network.lines, this.display.uncategorizedAs);
        this.mapView.setData(this.network, this.basemap, false);
        this.mapView.setState(this.scenario, this.display);
        this.rebuildSidePanel();
        this.renderLinesTable();
        this.showToast(this.translator.t("dataChanged"));
      })();
    });
  }

  // Short notification in the corner
  private showToast(message: string): void {
    this.toast.textContent = message;
    this.toast.classList.add("isVisible");
    setTimeout(() => this.toast.classList.remove("isVisible"), 3500);
  }

  // Print job defaults
  private defaultPrintJob(): PrintJob {
    return { paper: "A3", orientation: "landscape", customWidthMm: 500, customHeightMm: 350, marginMm: 10, crsCode: this.state.config.crsCode, extent: null, scaleMode: "fit", fixedScaleDenominator: 1000000, snapToNiceScale: true, lod: 0, scenario: this.scenario, display: this.display, language: this.translator.language, title: "", subtitle: "", author: this.state.config.author, createdDate: today(), legendCorner: "bottomLeft", pngDpi: 300, insets: defaultInsets(this.display.viewMode === "network") };
  }

  // Default insets and the title placeholder follow the view mode until the user edits the insets
  private followViewMode(): void {
    const isNetwork = this.display.viewMode === "network";
    if (!this.insetsTouched) {
      for (const inset of this.printJob.insets ?? []) inset.enabled = isNetwork;
      this.renderInsets();
    }
    if (this.printTitleInput) this.printTitleInput.placeholder = this.translator.t(isNetwork ? "printTitleNetwork" : "printTitleDefault");
  }

  // Inset rows of the print composer: enable, title, corner, size and removal of custom insets
  private renderInsets(): void {
    const t = this.translator.t;
    const insets = this.printJob.insets ?? [];
    const defaultTitles: Record<string, MessageKey> = { praha: "insetPraha", brno: "insetBrno", ostravsko: "insetOstravsko" };
    const changed = () => {
      this.insetsTouched = true;
      this.refreshPrintPreview();
    };
    this.insetsHost.innerHTML = "";
    insets.forEach((inset: InsetSpec, index) => {
      const enabled = h("input", { attributes: { type: "checkbox", "aria-label": `${t("printInsets")} ${inset.title || t(defaultTitles[inset.key] ?? "insetCustom")}` } });
      enabled.checked = inset.enabled;
      enabled.addEventListener("change", () => {
        inset.enabled = enabled.checked;
        changed();
      });
      const name = inset.title || t(defaultTitles[inset.key] ?? "insetCustom");
      const title = h("input", { className: "studioInput", attributes: { type: "text", placeholder: t(defaultTitles[inset.key] ?? "insetCustom"), "aria-label": t("insetName", { title: name }) } });
      title.value = inset.title;
      title.addEventListener("input", () => {
        inset.title = title.value;
        changed();
      });
      const corner = selectBox([["topLeft", t("cornerTopLeft")], ["topRight", t("cornerTopRight")], ["bottomLeft", t("cornerBottomLeft")], ["bottomRight", t("cornerBottomRight")]], inset.corner, (value) => {
        inset.corner = value as LegendCorner;
        changed();
      });
      const size = selectBox([["S", t("insetSizeS")], ["M", t("insetSizeM")], ["L", t("insetSizeL")]], inset.size, (value) => {
        inset.size = value as InsetSize;
        changed();
      });
      corner.setAttribute("aria-label", t("insetCorner", { title: name }));
      size.setAttribute("aria-label", t("insetSize", { title: name }));
      const remove = defaultTitles[inset.key] ? h("span") : withIcon(h("button", { className: "studioIconButton", text: "✕", attributes: { type: "button", title: t("insetRemove"), "aria-label": t("insetRemove") }, onClick: () => {
        insets.splice(index, 1);
        this.renderInsets();
        changed();
      } }), studioIcons.close);
      this.insetsHost.append(h("div", { className: "studioInsetRow" }, [enabled, title, remove, h("div", { className: "studioInsetPlace" }, [corner, size])]));
    });
    this.insetsHost.append(h("button", { className: "studioButton isSecondary", text: t("insetAdd"), attributes: { type: "button" }, onClick: () => {
      const count = insets.filter((inset) => inset.key.startsWith("custom")).length + 1;
      insets.push({ key: `custom${Date.now().toString(36)}`, title: `${t("insetCustom")} ${count}`, anchorMunicipalities: [], bbox: viewBbox(this.mapView.getView()), corner: "bottomRight", size: "M", enabled: true });
      this.printJob.insets = insets;
      this.renderInsets();
      changed();
    } }));
  }

  // Print composer settings and live preview
  private buildPrintPane(pane: HTMLDivElement): void {
    const t = this.translator.t;
    const job = this.printJob;
    const update = (changes: Partial<PrintJob>) => {
      Object.assign(job, changes);
      this.refreshPrintPreview();
    };
    const textInput = (value: string, onInput: (value: string) => void, placeholder = "") => {
      const input = h("input", { className: "studioInput", attributes: { type: "text", placeholder } });
      input.value = value;
      input.addEventListener("input", () => onInput(input.value));
      return input;
    };
    const scaleSelect = selectBox(niceScaleDenominators.map((denominator): [string, string] => [String(denominator), `1 : ${this.translator.formatInteger(denominator)}`]), String(job.fixedScaleDenominator), (value) => update({ fixedScaleDenominator: Number(value) }));
    const form = h("div", { className: "studioFormSide" }, [
      h("div", { className: "studioH2", text: t("tabPrint") }),
      h("div", { className: "studioRow2" }, [
        fieldRow(t("printPaper"), selectBox((["A4", "A3", "A2", "A1", "A0"] as PaperName[]).map((paper): [string, string] => [paper, paper]), job.paper, (value) => update({ paper: value as PaperName }))),
        fieldRow(t("printOrientation"), selectBox([["landscape", t("printLandscape")], ["portrait", t("printPortrait")]], job.orientation, (value) => update({ orientation: value as PrintJob["orientation"] }))),
      ]),
      fieldRow(t("printScaleMode"), segmented([["fit", t("printScaleFit")], ["fixed", t("printScaleFixed")]], job.scaleMode, (value) => update({ scaleMode: value as PrintJob["scaleMode"] }))),
      fieldRow(t("printFixedScale"), scaleSelect),
      fieldRow(t("printLod"), selectBox([["0", t("printLodAuto")], ["1", t("lodLabel", { lod: 1 })], ["2", t("lodLabel", { lod: 2 })], ["3", t("lodLabel", { lod: 3 })]], "0", (value) => update({ lod: Number(value) as PrintJob["lod"] }))),
      fieldRow(t("printLegendCorner"), selectBox([["bottomLeft", t("cornerBottomLeft")], ["bottomRight", t("cornerBottomRight")], ["topLeft", t("cornerTopLeft")], ["topRight", t("cornerTopRight")]], job.legendCorner, (value) => update({ legendCorner: value as LegendCorner }))),
      h("button", { className: "studioButton isSecondary", text: t("printUseView"), attributes: { type: "button" }, onClick: () => update({ extent: viewBbox(this.mapView.getView()) }) }),
      fieldRow(t("printTitle"), this.printTitleInput = textInput(job.title, (value) => update({ title: value }), t(this.display.viewMode === "network" ? "printTitleNetwork" : "printTitleDefault"))),
      fieldRow(t("printSubtitle"), textInput(job.subtitle, (value) => update({ subtitle: value }))),
      h("div", { className: "studioRow2" }, [
        fieldRow(t("printAuthor"), textInput(job.author, (value) => update({ author: value }))),
        fieldRow(t("printCreated"), textInput(job.createdDate, (value) => update({ createdDate: value }))),
      ]),
      fieldRow(t("printDpi"), selectBox([["150", "150 dpi"], ["300", "300 dpi"], ["600", "600 dpi"]], String(job.pngDpi), (value) => update({ pngDpi: Number(value) }))),
      h("div", { className: "studioH2 isSpaced", text: t("printInsets") }),
      h("p", { className: "kartoHint", text: t("insetHint") }),
      this.insetsHost,
      h("div", {}, [
        h("button", { className: "studioButton", text: t("printExportPdf"), attributes: { type: "button" }, onClick: () => void this.exportPrint("pdf") }),
        h("button", { className: "studioButton isSecondary", text: t("printExportPng"), attributes: { type: "button" }, onClick: () => void this.exportPrint("png") }),
      ]),
    ]);
    this.printStatus = h("div", { className: "studioStatus", attributes: { "aria-live": "polite" } });
    form.append(this.printStatus);
    this.renderInsets();
    this.printFrame = h("iframe", { attributes: { title: t("printPreview") } });
    window.addEventListener("message", (event) => {
      if (event.origin !== location.origin || (event.data as { kind?: string }).kind !== "kartoPrintPreview") return;
      const report = (event.data as { report: { droppedTimeCount: number; trueScale: number; lod: number; skippedInsets?: string[] } }).report;
      this.printStatus.classList.remove("isError");
      const skipped = (report.skippedInsets ?? []).map((title) => `\n${t("insetSkipped", { title })}`).join("");
      this.printStatus.textContent = `${t("printReport", { scale: t("scaleLabel", { scale: this.translator.formatInteger(Math.round(report.trueScale)) }), lod: report.lod })}${report.droppedTimeCount > 0 ? ` · ${t("printDropped", { count: report.droppedTimeCount })}` : ""}${skipped}`;
    });
    pane.append(h("div", { className: "studioForm" }, [form, h("div", { className: "studioPreview" }, [this.printFrame])]));
  }

  // Register the current job and reload the preview frame
  private readonly refreshPrintPreview = debounce(() => {
    if (this.activeTab !== "print" || !this.printFrame) return;
    const job = { ...this.printJob, scenario: this.scenario, display: this.display, language: this.translator.language };
    void postJson<{ id: string }>("/api/printJobs", job).then(({ id }) => { this.printFrame.src = `/print/?job=${id}&preview=1`; });
  }, 350);

  // Export the current print job as PDF or PNG
  private async exportPrint(format: "pdf" | "png"): Promise<void> {
    const t = this.translator.t;
    this.printStatus.classList.remove("isError");
    this.printStatus.textContent = t("printExporting");
    try {
      const job = { ...this.printJob, scenario: this.scenario, display: this.display, language: this.translator.language };
      const result = await postJson<{ fileName: string; downloadUrl: string; filePath: string; droppedTimeCount: number }>(`/api/export/${format}`, job);
      this.printStatus.innerHTML = "";
      this.printStatus.append(t("printDone", { path: result.filePath }), h("br"), h("a", { text: result.fileName, attributes: { href: `${result.downloadUrl}?download=1` } }));
    } catch (error) {
      this.printStatus.classList.add("isError");
      this.printStatus.textContent = (error as Error).message;
    }
  }

  // HTML export options, size report, generated snippet and preview
  private buildHtmlPane(pane: HTMLDivElement): void {
    const t = this.translator.t;
    const preset = this.htmlPreset;
    Object.assign(preset, { name: "coypuKarto", heightCss: "80vh", controls: "full", includeDetail: true, includeMunicipalities: false, title: "" });
    const update = (changes: Record<string, unknown>) => {
      Object.assign(preset, changes);
      this.refreshHtmlReport();
    };
    const textInput = (key: string, placeholder = "") => {
      const input = h("input", { className: "studioInput", attributes: { type: "text", placeholder } });
      input.value = String(preset[key] ?? "");
      input.addEventListener("input", () => update({ [key]: input.value }));
      return input;
    };
    const checkbox = (key: string, label: string) => {
      const input = h("input", { attributes: { type: "checkbox" } });
      input.checked = Boolean(preset[key]);
      input.addEventListener("change", () => update({ [key]: input.checked }));
      return h("label", { className: "kartoCheck" }, [input, h("span", { text: label })]);
    };
    const tiers = [...new Set(this.network.lines.flatMap((line) => line.tiers))].sort() as TierKey[];
    const scenarioTiers = new Set([this.scenario.uniform, this.scenario.national, this.scenario.regional, ...Object.values(this.scenario.categories ?? {})].map((assignment) => assignment.tier));
    preset["includedTiers"] = tiers.filter((tier) => scenarioTiers.has(tier));
    const tierChecks = h("div", {}, tiers.map((tier) => {
      const input = h("input", { attributes: { type: "checkbox" } });
      input.checked = scenarioTiers.has(tier);
      input.addEventListener("change", () => update({ includedTiers: Array.from(tierChecks.querySelectorAll("input")).map((element, index) => (element.checked ? tiers[index] : null)).filter(Boolean) }));
      return h("label", { className: "kartoCheck" }, [input, h("span", { text: t(`tier${tier}` as MessageKey) })]);
    }));
    const report = h("table", { className: "studioReport" });
    const snippetArea = h("textarea", { className: "studioSnippet", attributes: { readonly: "readonly", spellcheck: "false" } });
    const previewFrame = h("iframe", { attributes: { title: t("printPreview") } });
    this.htmlStatus = h("div", { className: "studioStatus", attributes: { "aria-live": "polite" } });
    const renderReport = (result: { report: Record<string, number | boolean> }) => {
      const kb = (bytes: number) => `${this.translator.formatInteger(bytes / 1024)} kB`;
      const rows: Array<[string, string]> = [[t("htmlSizeRuntime"), kb(result.report["runtimeBytes"] as number)], [t("htmlSizeNetwork"), kb(result.report["networkBytes"] as number)], [t("htmlSizeBasemap"), kb(result.report["basemapBytes"] as number)], [t("htmlSizeFont"), kb(result.report["fontBytes"] as number)], [t("htmlSize"), kb(result.report["totalBytes"] as number)]];
      report.innerHTML = "";
      for (const [label, value] of rows) report.append(h("tr", {}, [h("td", { text: label }), h("td", { text: value })]));
      this.htmlStatus.classList.toggle("isError", Boolean(result.report["isOverBudget"]));
      this.htmlStatus.textContent = result.report["isOverBudget"] ? t("htmlBudgetWarning", { size: this.translator.formatInteger((result.report["totalBytes"] as number) / 1024), budget: this.translator.formatInteger(this.state.config.export.htmlBudgetKb) }) : "";
    };
    this.refreshHtmlReport = debounce(() => {
      if (this.activeTab !== "html") return;
      void postJson<{ report: Record<string, number | boolean> }>("/api/export/htmlReport", this.currentHtmlPreset()).then(renderReport).catch((error: Error) => {
        this.htmlStatus.classList.add("isError");
        this.htmlStatus.textContent = error.message;
      });
    }, 500);
    const generate = async () => {
      try {
        const result = await postJson<{ report: Record<string, number | boolean>; snippet: string; files: Array<{ fileName: string; downloadUrl: string; filePath: string }> }>("/api/export/html", this.currentHtmlPreset());
        renderReport(result);
        snippetArea.value = result.snippet;
        const links = h("div", {}, [t("htmlFiles"), ...result.files.flatMap((file) => [h("br"), h("a", { text: file.filePath, attributes: { href: `${file.downloadUrl}?download=1` } })])]);
        this.htmlStatus.append(links);
        const standalone = result.files.find((file) => file.fileName.endsWith(".standalone.html"));
        if (standalone) previewFrame.src = `${standalone.downloadUrl}?v=${Date.now()}`;
      } catch (error) {
        this.htmlStatus.classList.add("isError");
        this.htmlStatus.textContent = (error as Error).message;
      }
    };
    const copy = async () => {
      await navigator.clipboard.writeText(snippetArea.value);
      this.showToast(t("htmlCopied"));
    };
    const form = h("div", { className: "studioFormSide" }, [
      h("div", { className: "studioH2", text: t("tabHtml") }),
      h("p", { className: "kartoHint", text: t("htmlIntro") }),
      fieldRow(t("htmlFileName"), textInput("name")),
      fieldRow(t("printTitle"), textInput("title")),
      fieldRow(t("htmlHeight"), textInput("heightCss", "80vh")),
      fieldRow(t("htmlControls"), segmented([["full", t("htmlControlsFull")], ["fixed", t("htmlControlsFixed")]], "full", (value) => update({ controls: value }))),
      checkbox("includeDetail", t("htmlIncludeDetail")),
      checkbox("includeMunicipalities", t("htmlIncludeMunicipalities")),
      fieldRow(t("fieldTier"), tierChecks),
      h("button", { className: "studioButton isSecondary", text: t("printUseView"), attributes: { type: "button" }, onClick: () => update({ initialExtent: viewBbox(this.mapView.getView()) as Bbox }) }),
      report,
      h("div", {}, [
        h("button", { className: "studioButton", text: t("htmlGenerate"), attributes: { type: "button" }, onClick: () => void generate() }),
        h("button", { className: "studioButton isSecondary", text: t("htmlCopy"), attributes: { type: "button" }, onClick: () => void copy() }),
      ]),
      snippetArea,
      this.htmlStatus,
    ]);
    pane.append(h("div", { className: "studioForm" }, [form, h("div", { className: "studioPreview" }, [previewFrame])]));
  }

  // Refresh the HTML size report, replaced once the HTML pane exists
  private refreshHtmlReport: () => void = () => undefined;

  // Preset sent to the HTML exporter
  private currentHtmlPreset(): Record<string, unknown> {
    return { ...this.htmlPreset, crsCode: this.state.config.crsCode, language: this.translator.language, scenario: this.scenario, display: this.display };
  }

  // Data and callbacks of the lines table
  private linesContext(): LinesTableContext {
    return {
      translator: this.translator,
      csvTranslator: this.mapTranslator,
      dataFolder: this.state.dataFolder,
      files: this.state.files,
      warnings: this.state.warnings,
      network: this.network,
      scenario: this.scenario,
      uncategorizedAs: this.display.uncategorizedAs,
      onScenario: (scenario) => this.applyScenario(scenario),
      onAttributes: (lineId, changes) => this.saveLineAttributes(lineId, changes),
      onRescan: () => this.rescan(),
      onToast: (message) => this.showToast(message),
    };
  }

  // Redraw the lines table and the travel times tab with the current state
  private renderLinesTable(): void {
    this.linesTable?.update(this.linesContext());
    this.travelTimes?.update({ translator: this.translator, network: this.network });
  }

  // Store line attributes on the host and reload the network so the map and legend follow immediately
  private async saveLineAttributes(lineId: string, changes: Partial<LineAttributes>): Promise<void> {
    this.state = await postJson<HostState>("/api/lineAttributes", { lineId, ...changes });
    await this.loadData();
    this.mapView.setData(this.network, this.basemap, false);
    this.renderLinesTable();
    this.refreshPrintPreview();
    this.refreshHtmlReport();
  }

  // Rescan the data folder on request
  private async rescan(): Promise<void> {
    this.state = await postJson<HostState>("/api/rescan", {});
    await this.loadData();
    this.mapView.setData(this.network, this.basemap, false);
    this.rebuildSidePanel();
    this.renderLinesTable();
  }
}


void new Studio().start(document.getElementById("studioRoot") as HTMLElement).catch((error: Error) => {
  document.body.textContent = `COYPU Karto: ${error.message}`;
});
