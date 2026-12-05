// Studio layout stylesheet: header with tabs, scenario sidebar and the work areas of each tab
import { fontFamily, palette } from "../core/render/styles.ts";
import { uiTokens } from "../viewer/viewerCss.ts";

export const studioCss = `
html,body{margin:0;height:100%;background:${uiTokens.panel};color:${palette.ink};font-family:${fontFamily}}
#studioRoot{height:100%}
.studio{display:grid;grid-template-rows:auto minmax(0,1fr);height:100%}
.studioHeader{display:flex;align-items:center;gap:18px;padding:0 14px;height:48px;background:${palette.ink};color:#fff}
.studioBrand{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.studioBrandName{font-weight:700;font-size:17px;letter-spacing:.02em}
.studioBrandSub{font-size:11.5px;color:#B8C0CA}
.studioTabs{display:flex;height:100%}
.studioTab{border:0;background:transparent;color:#C9D0D8;font:600 13px ${fontFamily};padding:0 14px;cursor:pointer;border-bottom:3px solid transparent}
.studioTab.isActive{color:#fff;border-bottom-color:${uiTokens.accent};background:#24303F}
.studioTab:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.studioHeaderRight{margin-left:auto;display:flex;align-items:center;gap:10px}
.studioHeaderRight .kartoSearch{width:300px}
.studioHeaderRight .kartoSelect{width:auto;height:28px;background:#24303F;color:#fff;border-color:#4A5563}
.studioBody{display:grid;grid-template-columns:310px minmax(0,1fr);min-height:0}
.studioSide{background:${uiTokens.panel};border-right:1px solid ${uiTokens.panelRule};overflow:auto;padding:12px 14px}
.studioMain{position:relative;min-width:0;min-height:0;background:${palette.paper}}
.studioPane{position:absolute;inset:0;display:none}
.studioPane.isActive{display:block}
.studioForm{display:grid;grid-template-columns:340px minmax(0,1fr);height:100%}
.studioFormSide{border-right:1px solid ${uiTokens.panelRule};background:${uiTokens.panel};overflow:auto;padding:12px 14px}
.studioPreview{position:relative;background:#D9D6CE;min-width:0}
.studioPreview iframe{position:absolute;inset:12px;width:calc(100% - 24px);height:calc(100% - 24px);border:0;background:#D9D6CE}
.studioButton{height:32px;padding:0 14px;border:1px solid ${palette.ink};background:${palette.ink};color:#fff;font:600 12.5px ${fontFamily};cursor:pointer;margin:4px 6px 4px 0}
.studioButton.isSecondary{background:#fff;color:${palette.ink};border-color:${uiTokens.controlRule}}
.studioButton:disabled{opacity:.5;cursor:default}
.studioButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:2px}
.studioInput{width:100%;height:28px;border:1px solid ${uiTokens.controlRule};background:#fff;font:400 12.5px ${fontFamily};padding:0 6px;box-sizing:border-box;border-radius:0;color:${palette.ink}}
.studioInput:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-1px}
.studioRow2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.studioCredit{margin-top:10px;font-size:10px;line-height:1.4;color:${uiTokens.muted}}
.studioStatus{margin-top:8px;font-size:12px;color:${uiTokens.muted};white-space:pre-wrap;word-break:break-word}
.studioStatus.isError{color:${uiTokens.error}}
.studioStatus a{color:${uiTokens.accent}}
.studioReport{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;margin:6px 0}
.studioReport td{border-top:1px solid ${uiTokens.panelRule};padding:3px 0}
.studioReport td:last-child{text-align:right}
.studioSnippet{width:100%;height:150px;border:1px solid ${uiTokens.controlRule};font:400 11px/1.4 Consolas,"Cascadia Mono",monospace;padding:6px;box-sizing:border-box;resize:vertical;background:#fff;color:${palette.ink}}
.studioData{padding:16px 20px;overflow:auto;height:100%;box-sizing:border-box;background:${uiTokens.panel}}
.studioTable{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;background:#fff;border:1px solid ${uiTokens.panelRule}}
.studioTable th{text-align:left;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:${uiTokens.muted};border-bottom:1px solid ${palette.ink};padding:6px 8px}
.studioTable td{border-top:1px solid ${uiTokens.panelRule};padding:5px 8px;vertical-align:top}
.studioState{display:inline-block;padding:0 5px;border:1px solid currentColor;font-size:11px;font-weight:600}
.studioState.isOk{color:#2C6E3A}
.studioState.isStale,.studioState.isMissing{color:${uiTokens.warning}}
.studioState.isNoDataset,.studioState.isInvalid{color:${uiTokens.error}}
.studioToolbar{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin:8px 0}
.studioToolbarSearch{flex:0 1 280px}
.studioToolbarField{display:flex;flex-direction:column;gap:2px;font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;color:${uiTokens.muted}}
.studioToolbarField .kartoSelect{width:auto;min-width:120px}
.studioToolbar .studioButton{margin:0}
.studioTableScroll{overflow:auto;max-height:calc(100vh - 250px);border:1px solid ${uiTokens.panelRule};background:#fff}
.studioTable.isLines{border:0;white-space:nowrap}
.studioTable.isLines thead th{position:sticky;top:0;z-index:2;background:#fff;padding:0}
.studioTable.isLines .isStickyFirst{position:sticky;left:0;z-index:1;background:#fff}
.studioTable.isLines .isStickySecond{position:sticky;left:58px;z-index:1;background:#fff;box-shadow:1px 0 0 ${uiTokens.panelRule}}
.studioTable.isLines thead .isStickyFirst,.studioTable.isLines thead .isStickySecond{z-index:3}
.studioTable.isLines th.isPlain{padding:6px 8px}
.studioTable.isLines th.isStickyFirst{min-width:42px}
.studioTable.isLines tbody tr:hover td{background:#F4F6F8}
.studioTable .isCenter{text-align:center}
.studioTable .isNumber{text-align:right}
.studioTable .isStrong{font-weight:600}
.studioTable .isDate{color:${uiTokens.muted}}
.studioTable .isMessage{white-space:normal;min-width:220px;color:${uiTokens.muted}}
.studioTable .isWrap{white-space:normal;min-width:160px;max-width:240px}
.studioTable.isLines td{vertical-align:middle}
.studioTable.isLines .kartoSelect{height:24px;width:auto;min-width:130px}
.studioTable input[type=checkbox]{width:15px;height:15px;accent-color:${uiTokens.accent};cursor:pointer}
.studioSortButton{border:0;background:transparent;font:600 10.5px ${fontFamily};letter-spacing:.06em;text-transform:uppercase;color:${uiTokens.muted};padding:6px 8px;cursor:pointer;width:100%;text-align:inherit;white-space:nowrap}
.studioSortButton:hover{color:${palette.ink}}
.studioSortButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-2px}
.studioFileName{font-weight:600}
.studioFileMeta{font-size:11px;color:${uiTokens.muted}}
.studioTableFooter{margin-top:8px;font-size:12.5px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.studioH2.isSpaced{margin-top:16px}
.studioInsets{margin-bottom:8px}
.studioInsetRow{display:grid;grid-template-columns:auto minmax(0,1fr) 50px 76px 26px;gap:6px;align-items:center;margin:4px 0}
.studioInsetRow input[type=checkbox]{width:15px;height:15px;accent-color:${uiTokens.accent}}
.studioInsetRow .kartoSelect{height:28px;padding:0 4px}
.studioIconButton{width:26px;height:26px;border:1px solid ${uiTokens.controlRule};background:#fff;color:${palette.ink};cursor:pointer;font:600 12px ${fontFamily}}
.studioIconButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:1px}
.studioWarnings{margin:12px 0;padding:8px 10px;border-left:3px solid ${uiTokens.warning};background:#fff;font-size:12px}
.studioToast{position:fixed;right:16px;bottom:16px;background:${palette.ink};color:#fff;padding:9px 14px;font:400 12.5px ${fontFamily};z-index:50;display:none}
.studioToast.isVisible{display:block}
.studioToolbarField.isWide .kartoSelect{min-width:320px}
.studioTableScroll.isCompact{max-height:none;margin:6px 0 10px;width:fit-content;max-width:100%}
.studioMatrix th.studioRowHead{text-align:left;font-size:12px;letter-spacing:0;text-transform:none;color:${palette.ink};border-bottom:0;border-top:1px solid ${uiTokens.panelRule};white-space:nowrap}
.studioMatrix td{padding:2px 4px}
.studioMatrixCell{width:100%;min-width:92px;border:1px solid transparent;background:transparent;font:400 12.5px ${fontFamily};font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;color:${palette.ink};padding:4px 8px;text-align:right;cursor:pointer}
.studioMatrixCell:hover{background:${uiTokens.panel}}
.studioMatrixCell.isSelected{border-color:${uiTokens.accent};background:#E7F0FA;font-weight:600}
.studioMatrixCell:disabled{color:${uiTokens.muted};cursor:default}
.studioMatrixCell:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-2px}
.studioLegs{max-width:860px}
.studioLegs tr.isTotal td{font-weight:600;border-top:1px solid ${palette.ink}}
.studioCellInfo{margin:8px 0 2px;font-size:12.5px;color:${uiTokens.muted}}
.studioCards{display:grid;grid-template-columns:repeat(3,minmax(0,220px));gap:8px;margin:8px 0}
.studioCard{background:#fff;border:1px solid ${uiTokens.panelRule};padding:8px 10px}
.studioCardValue{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.studioCardCaption{font-size:12px;color:${uiTokens.muted}}
.studioCardNote{font-size:11px;color:${uiTokens.muted}}
.studioEmpty{padding:12px 0;color:${uiTokens.muted}}
.studioH2{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${uiTokens.muted};margin:4px 0 8px}
`;
