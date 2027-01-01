// Runtime of the exported HTML map: decodes the embedded payload and mounts the viewer inside a Shadow DOM
import { inflateSync } from "fflate";
import { decodeBasemap, decodeNetwork } from "../core/codec/networkCodec.ts";
import type { EncodedBasemap, EncodedNetwork } from "../core/codec/networkCodec.ts";
import { createTranslator } from "../core/i18n/i18n.ts";
import type { Bbox, ProjectedBasemap } from "../core/model/types.ts";
import { buildLegend } from "../core/render/legendModel.ts";
import type { DisplayState, Scene } from "../core/render/scene.ts";
import type { LodThresholds } from "../core/render/view.ts";
import { fitScenarioToData } from "../core/scenarioResolver.ts";
import type { ScenarioState } from "../core/scenarioResolver.ts";
import { buildSearchIndex } from "../core/search.ts";
import { buildControlsPanel } from "../viewer/controlsPanel.ts";
import { h } from "../viewer/dom.ts";
import { fontFaceCss, preloadFonts } from "../viewer/fontFaceCss.ts";
import { buildLegendView } from "../viewer/legendView.ts";
import { MapView } from "../viewer/mapView.ts";
import { buildSearchBox } from "../viewer/searchBox.ts";
import { paperUiVariables, uiTokens } from "../viewer/uiTheme.ts";
import { viewerCss } from "../viewer/viewerCss.ts";
import { fontFamily, palette } from "../core/render/styles.ts";

interface EmbedData {
  payload: string;
  basemap: string;
  fonts: Record<string, string>;
}

interface EmbedPayload {
  version: number;
  kartoVersion: string;
  language: string;
  controls: "full" | "fixed";
  scenario: ScenarioState;
  display: DisplayState;
  lodThresholds: LodThresholds;
  initialExtent: Bbox | null;
  title: string;
  network: EncodedNetwork;
}

const embedCss = `
:host{all:initial;display:block;contain:content;${paperUiVariables}}
.kartoEmbed{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) 290px;background:${palette.paper};font-family:${fontFamily};color:${palette.ink};box-sizing:border-box;border:1px solid ${uiTokens.panelRule}}
.kartoEmbed *{box-sizing:border-box}
.kartoEmbedMap{position:relative;min-width:0;min-height:0}
.kartoEmbedSide{border-left:1px solid ${uiTokens.panelRule};background:${uiTokens.panel};overflow:auto;padding:12px 14px}
.kartoEmbedTitle{font-weight:600;font-size:15px;margin:0 0 8px}
.kartoEmbedTop{position:absolute;left:10px;top:10px;right:56px;display:flex;gap:6px;z-index:10;max-width:340px}
.kartoEmbedTop .kartoSearch{flex:1}
.kartoEmbedToggle{display:none;height:30px;padding:0 10px;border:1px solid ${uiTokens.controlRule};background:${uiTokens.control};font:600 12px ${fontFamily};color:${palette.ink};cursor:pointer}
.kartoEmbedCredit{margin-top:10px;font-size:10px;color:${uiTokens.muted}}
.kartoEmbed.isNarrow{grid-template-columns:minmax(0,1fr)}
.kartoEmbed.isNarrow .kartoEmbedSide{position:absolute;left:0;top:0;bottom:0;width:min(300px,85%);z-index:20;display:none;border-right:1px solid ${palette.ink}}
.kartoEmbed.isNarrow.isPanelOpen .kartoEmbedSide{display:block}
.kartoEmbed.isNarrow .kartoEmbedToggle{display:block}
.kartoEmbedError{padding:16px;font:400 13px ${fontFamily};color:${uiTokens.error}}
`;

// Inflate a base64 raw deflate string, natively where supported and with fflate otherwise
async function inflateBase64(base64: string): Promise<string> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  if (typeof DecompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).text();
    } catch {
      return new TextDecoder().decode(inflateSync(bytes));
    }
  }
  return new TextDecoder().decode(inflateSync(bytes));
}

// Mount one exported map into its container, safe to call repeatedly
export async function mount(instanceId: string): Promise<void> {
  const container = document.getElementById(instanceId);
  const dataElement = document.getElementById(`${instanceId}-data`);
  if (!container || !dataElement || container.dataset["kartoMounted"] === "1") return;
  container.dataset["kartoMounted"] = "1";
  const shadow = container.shadowRoot ?? container.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${viewerCss}${embedCss}</style>`;
  try {
    const data = JSON.parse(dataElement.textContent ?? "{}") as EmbedData;
    if (!document.getElementById("coypuKartoFonts")) {
      const fontStyle = document.createElement("style");
      fontStyle.id = "coypuKartoFonts";
      fontStyle.textContent = fontFaceCss((fileName) => data.fonts[fileName] ?? "");
      document.head.append(fontStyle);
    }
    const payload = JSON.parse(await inflateBase64(data.payload)) as EmbedPayload;
    const network = decodeNetwork(payload.network);
    const basemap: ProjectedBasemap = decodeBasemap(JSON.parse(await inflateBase64(data.basemap)) as EncodedBasemap, network.crs.code);
    await preloadFonts();
    const translator = createTranslator(payload.language);
    let display = payload.display;
    let scenario = fitScenarioToData(payload.scenario, network.lines, display.uncategorizedAs);
    const root = h("div", { className: "kartoEmbed" });
    const mapHost = h("div", { className: "kartoEmbedMap" });
    const side = h("div", { className: "kartoEmbedSide" });
    root.append(mapHost, side);
    shadow.append(root);
    const view = new MapView(mapHost, { translator, lodThresholds: payload.lodThresholds, styleHost: shadow });
    const searchIndex = buildSearchIndex(network);
    const toggle = h("button", { className: "kartoEmbedToggle", text: translator.t("panelLegend"), attributes: { type: "button", "aria-expanded": "false" }, onClick: () => {
      root.classList.toggle("isPanelOpen");
      toggle.setAttribute("aria-expanded", String(root.classList.contains("isPanelOpen")));
    } });
    mapHost.append(h("div", { className: "kartoEmbedTop" }, [toggle, buildSearchBox(translator, () => searchIndex, (entry) => view.zoomToBbox(entry.bbox))]));
    const legendHost = h("div");
    const renderLegend = (scene: Scene) => {
      legendHost.innerHTML = "";
      legendHost.append(buildLegendView(buildLegend(network, scene, scenario, display, translator)));
    };
    if (payload.title) side.append(h("div", { className: "kartoEmbedTitle", text: payload.title }));
    if (payload.controls === "full") {
      side.append(buildControlsPanel({ translator, network, basemap, scenario, display, onChange: (nextScenario, nextDisplay) => {
        scenario = nextScenario;
        display = nextDisplay;
        view.setState(scenario, display);
      } }));
    }
    side.append(legendHost, h("div", { className: "kartoEmbedCredit", text: `COYPU Karto ${payload.kartoVersion} · © OpenStreetMap contributors · ${basemap.sources.join(" · ")}` }));
    view.onSceneChange(renderLegend);
    view.setData(network, basemap, true);
    view.setState(scenario, display);
    if (payload.initialExtent) view.zoomToBbox(payload.initialExtent);
    const resizeObserver = new ResizeObserver(() => root.classList.toggle("isNarrow", root.getBoundingClientRect().width < 720));
    resizeObserver.observe(root);
  } catch (error) {
    shadow.append(h("div", { className: "kartoEmbedError", text: `COYPU Karto: ${(error as Error).message}` }));
  }
}
