// Stylesheet of the map viewer shared by the studio and the exported HTML map, the interface values come from uiTheme.ts
import { fontFamily, palette } from "../core/render/styles.ts";
import { paperValues, uiTokens } from "./uiTheme.ts";

export const viewerCss = `
.kartoMap{position:relative;overflow:hidden;width:100%;height:100%;background:${palette.paper};touch-action:none;user-select:none;-webkit-user-select:none;outline:none;font-family:${fontFamily};color:${palette.ink}}
.kartoMap:focus-visible{box-shadow:inset 0 0 0 2px ${uiTokens.accent}}
.kartoCanvas{position:absolute;left:0;top:0;display:block}
.kartoOverlay{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;overflow:visible}
.kartoOverlay.isMoving{opacity:.55}
.kartoZoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;border:1px solid ${uiTokens.controlRule};background:${uiTokens.control}}
.kartoZoom button{width:30px;height:30px;border:0;border-bottom:1px solid ${uiTokens.panelRule};background:${uiTokens.control};color:${uiTokens.ink};font:600 17px/1 ${uiTokens.font};cursor:pointer;padding:0}
.kartoZoom button:last-child{border-bottom:0}
.kartoZoom button svg,.kartoRouteClose svg,.kartoRouteSwap svg{width:18px;height:18px;display:block;margin:auto}
.kartoZoom .kartoZoomCountry,.kartoZoom .kartoZoomRoute{font-size:11px;letter-spacing:.02em}
.kartoZoom .kartoZoomRoute.isActive{background:${uiTokens.active};color:${uiTokens.activeInk};box-shadow:inset 0 0 0 1px ${uiTokens.activeEdge}}
.kartoMap.isRouting{cursor:crosshair}
.kartoRoute{position:absolute;left:10px;top:10px;width:290px;max-width:calc(100% - 64px);max-height:calc(100% - 64px);overflow:auto;background:${uiTokens.control};border:1px solid ${uiTokens.frame};padding:8px 10px;font:400 12px/1.35 ${uiTokens.font};font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;color:${uiTokens.ink};z-index:4;cursor:auto;user-select:text;-webkit-user-select:text}
.kartoRoute[hidden]{display:none}
.kartoRouteHead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
.kartoRouteTitle{font-weight:600}
.kartoRouteClose,.kartoRouteSwap{border:1px solid ${uiTokens.controlRule};background:${uiTokens.control};color:${uiTokens.ink};font:600 14px/1 ${uiTokens.font};width:26px;height:26px;padding:0;cursor:pointer}
.kartoRouteClose:hover,.kartoRouteSwap:hover{background:${uiTokens.hover}}
.kartoRouteFields{display:flex;align-items:center;gap:6px}
.kartoRouteInputs{flex:1;display:flex;flex-direction:column;gap:4px;min-width:0}
.kartoRouteField{display:flex;align-items:center;gap:6px}
.kartoRouteBadge{flex:none;width:18px;height:18px;border-radius:50%;background:${palette.highlight};color:${palette.ink};border:1px solid ${palette.ink};font:700 10px/16px ${uiTokens.font};text-align:center}
.kartoRouteInput{flex:1;min-width:0;height:26px;border:1px solid ${uiTokens.controlRule};padding:2px 6px;font:400 12px ${uiTokens.font};color:${uiTokens.ink};background:${uiTokens.control}}
.kartoRouteInput:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-1px}
.kartoRouteResult{margin-top:6px}
.kartoRouteResult p{margin:4px 0 0}
.kartoRouteMessage{color:${uiTokens.warning}}
.kartoRouteTotal{display:flex;align-items:baseline;gap:8px;margin-bottom:2px}
.kartoRouteTime{font:600 22px/1.1 ${uiTokens.font}}
.kartoRouteMetric{color:${uiTokens.muted}}
.kartoRouteRides{list-style:none;margin:6px 0 0;padding:0}
.kartoRouteRides li{display:grid;grid-template-columns:auto 1fr;column-gap:8px;border-top:1px solid ${uiTokens.panelRule};padding:4px 0}
.kartoRouteLine{grid-row:span 3;font-weight:600;color:${uiTokens.accent}}
.kartoRouteRideDetail,.kartoRouteRideScenario{color:${uiTokens.muted}}
.kartoZoom button:hover{background:${uiTokens.hover}}
.kartoZoom button:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-2px}
.kartoNorth{position:absolute;right:12px;top:182px;width:26px;height:34px;pointer-events:none}
.kartoNorthText{font:600 9px ${fontFamily};fill:${palette.ink}}
.kartoScaleBar{position:absolute;left:10px;bottom:10px;padding:4px 7px 3px;background:rgba(251,250,246,.92);border:1px solid ${paperValues.rule};font:400 11px/1.2 ${fontFamily};font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;color:${palette.ink};pointer-events:none}
.kartoScaleLine{height:5px;border:1.5px solid ${palette.ink};border-top:0;margin-bottom:3px}
.kartoLod{position:absolute;right:10px;bottom:10px;font:400 10px ${fontFamily};color:${paperValues.muted};letter-spacing:.04em;text-transform:uppercase;pointer-events:none}
.kartoHover{position:absolute;left:0;top:0;min-width:200px;max-width:300px;background:${uiTokens.control};border:1px solid ${uiTokens.frame};padding:8px 10px;font:400 12px/1.35 ${uiTokens.font};font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;color:${uiTokens.ink};pointer-events:none;visibility:hidden;z-index:5}
.kartoHover.isVisible{visibility:visible}
.kartoCardTitle{font-weight:600;font-size:14px;margin-bottom:2px}
.kartoCardSubtitle{color:${uiTokens.muted};margin-bottom:4px}
.kartoCardRow{display:flex;justify-content:space-between;gap:12px;border-top:1px solid ${uiTokens.panelRule};padding:3px 0}
.kartoCardKey{color:${uiTokens.muted}}
.kartoCardValue{text-align:right}
.kartoCardFoot{margin-top:4px;padding-top:4px;border-top:1px solid ${uiTokens.panelRule};color:${uiTokens.muted};font-size:11px}
.kartoBadges{display:inline-flex;gap:3px}
.kartoBadge{display:inline-block;min-width:20px;padding:0 3px;border:1px solid ${uiTokens.controlRule};color:${uiTokens.muted};font-size:10.5px;font-weight:600;text-align:center}
.kartoBadge.isActive{background:${uiTokens.badge};border-color:${uiTokens.badge};color:${uiTokens.badgeInk};box-shadow:0 0 0 1px ${uiTokens.activeEdge}}
.kartoPanel{font:400 12.5px/1.35 ${uiTokens.font};color:${uiTokens.ink}}
.kartoSection{border-top:1px solid ${uiTokens.panelRule};padding:10px 0 8px}
.kartoSection:first-child{border-top:0;padding-top:2px}
.kartoSectionTitle{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${uiTokens.muted};margin:0 0 7px}
.kartoField{display:grid;grid-template-columns:1fr;gap:3px;margin-bottom:8px}
.kartoFieldLabel{font-size:11px;color:${uiTokens.muted}}
.kartoSelect{width:100%;height:28px;border:1px solid ${uiTokens.controlRule};background:${uiTokens.control};color:${uiTokens.ink};font:400 12.5px ${uiTokens.font};padding:0 6px;border-radius:${uiTokens.radius}}
.kartoSelect:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-1px}
.kartoSegmented{display:flex;border:1px solid ${uiTokens.controlRule};background:${uiTokens.control}}
.kartoSegmented button{flex:1;min-height:28px;border:0;border-left:1px solid ${uiTokens.panelRule};background:transparent;color:${uiTokens.ink};font:400 12px ${uiTokens.font};cursor:pointer;padding:3px 6px}
.kartoSegmented button:first-child{border-left:0}
.kartoSegmented button.isActive{background:${uiTokens.active};color:${uiTokens.activeInk};box-shadow:inset 0 0 0 1px ${uiTokens.activeEdge};font-weight:600}
.kartoSegmented button:focus-visible{outline:2px solid ${uiTokens.ink};outline-offset:-2px}
.kartoSegmented button:disabled{color:${uiTokens.off};cursor:not-allowed;text-decoration:line-through}
.kartoCheck{display:flex;align-items:center;gap:7px;margin:3px 0;cursor:pointer;font-size:12.5px}
.kartoCheck input{accent-color:${uiTokens.choice};width:14px;height:14px;margin:0}
.kartoCheck.isDisabled{color:${uiTokens.muted};cursor:default}
.kartoCheckHint{margin-left:auto;font-size:10.5px;color:${uiTokens.muted}}
.kartoHint{font-size:10.5px;color:${uiTokens.muted}}
.kartoGroup{border-left:3px solid ${uiTokens.groupRule};padding-left:8px;margin:6px 0 10px}
.kartoGroupTitle{font-weight:600;font-size:12px;margin-bottom:5px}
.kartoLegend{font:400 12px/1.3 ${uiTokens.font}}
.kartoLegendTitle{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${uiTokens.muted};margin:8px 0 4px}
.kartoLegendItem{display:flex;align-items:center;gap:8px;margin:3px 0}
.kartoLegendItem svg{flex:0 0 auto;background:${uiTokens.legendGround}}
.kartoLegendNote{color:${uiTokens.muted};font-size:11px;margin:2px 0}
.kartoSearch{position:relative}
.kartoSearch input{width:100%;height:30px;border:1px solid ${uiTokens.controlRule};background:${uiTokens.control};font:400 13px ${uiTokens.font};color:${uiTokens.ink};padding:0 8px;border-radius:${uiTokens.radius};box-sizing:border-box}
.kartoSearch input:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-1px}
.kartoSearchResults{position:absolute;left:0;right:0;top:31px;background:${uiTokens.control};border:1px solid ${uiTokens.frame};z-index:20;display:none;max-height:320px;overflow:auto}
.kartoSearchResults.isOpen{display:block}
.kartoSearchResult{display:flex;justify-content:space-between;gap:8px;padding:5px 8px;cursor:pointer;border-top:1px solid ${uiTokens.panelRule};font:400 12.5px ${uiTokens.font}}
.kartoSearchResult:first-child{border-top:0}
.kartoSearchResult.isActive,.kartoSearchResult:hover{background:${uiTokens.hover}}
.kartoSearchKind{font-size:10.5px;color:${uiTokens.muted};text-transform:uppercase;letter-spacing:.05em}
.kartoSearchDetail{color:${uiTokens.muted};font-size:11px}
.kartoEmpty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:400 14px ${fontFamily};color:${paperValues.muted};pointer-events:none}
.kartoEmpty[hidden]{display:none}
`;
