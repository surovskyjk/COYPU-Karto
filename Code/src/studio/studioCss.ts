// Studio layout stylesheet, colours and font only from the COYPU values: header with tabs, scenario sidebar and the work areas of each tab
import headLogo from "../../assets/coypu/logo/head.svg?url";
import headLogoOnDark from "../../assets/coypu/logo/headOnDark.svg?url";
import windowLogo from "../../assets/coypu/logo/window.svg?url";
import windowLogoOnDark from "../../assets/coypu/logo/windowOnDark.svg?url";
import { studioUiVariables, uiTokens } from "../viewer/uiTheme.ts";

export const studioCss = `
:root{${studioUiVariables}}
html,body{margin:0;height:100%;background:${uiTokens.panel};color:${uiTokens.ink};font-family:${uiTokens.font}}
#studioRoot{height:100%}
.studio{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:100%}
.studioHeader{display:flex;align-items:center;gap:18px;padding:0 14px;height:48px;background:var(--surface);color:var(--ink);box-shadow:inset 0 -1px 0 var(--line-strong)}
.studioBrand{display:flex;align-items:center;gap:8px;white-space:nowrap}
.studioBrandLogo{width:28px;height:28px;flex:none;background:url("${windowLogo}") center/contain no-repeat}
:root[data-theme="dark"] .studioBrandLogo{background-image:url("${windowLogoOnDark}")}
.studioBrandName{font-size:var(--size-title)}
.studioBrandName b{font-weight:600}
.studioVersion{height:28px;padding:0 6px;border:0;border-radius:var(--radius-control);background:transparent;color:var(--ink-soft);font:400 var(--size-note) ${uiTokens.font};white-space:nowrap;cursor:pointer}
.studioVersion:hover{background:var(--hover);color:var(--ink)}
.studioVersion:focus-visible,.studioAbout a:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.studioAbout{box-sizing:border-box;width:min(480px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:20px 24px;border:1px solid var(--line-strong);border-radius:var(--radius-floating);background:var(--surface);color:var(--ink);font-size:var(--size-text);line-height:1.5}
.studioAbout p{margin:12px 0 0}
.studioAboutTitle{margin:0 0 16px;font-size:var(--size-title);font-weight:600}
.studioAboutHead{display:flex;gap:24px;align-items:flex-start}
.studioAboutLogo{width:120px;height:120px;flex:none;background:url("${headLogo}") center/contain no-repeat}
:root[data-theme="dark"] .studioAboutLogo{background-image:url("${headLogoOnDark}")}
.studioAboutName{font-size:var(--size-heading)}
.studioAboutName b{font-weight:600}
.studioAboutSoft{color:var(--ink-soft)}
.studioAboutLetters{display:grid;grid-template-columns:20px 1fr;margin:10px 0 0}
.studioAboutLetters dt{font-weight:600}
.studioAboutLetters dd{margin:0}
.studioAbout .studioAboutVersion{font-weight:600}
.studioAboutFoot{display:flex;align-items:center;gap:16px;margin-top:16px}
.studioAboutFoot a{color:var(--accent)}
.studioAboutFoot .studioButton{margin:0 0 0 auto}
.studioBrandSub{font-size:var(--size-note);color:var(--ink-soft)}
.studioTabs{display:flex;height:100%}
.studioTab{white-space:nowrap;border:0;background:transparent;color:var(--ink-soft);font:400 13px ${uiTokens.font};padding:3px 14px 0;cursor:pointer;border-bottom:3px solid transparent}
.studioTab:hover{color:var(--ink)}
.studioTab.isActive{color:var(--ink);border-bottom-color:var(--accent);font-weight:600}
.studioTab:focus-visible{outline:2px solid var(--accent);outline-offset:-4px}
.studioHeaderRight{margin-left:auto;min-width:0;display:flex;align-items:center;gap:10px}
.studioHeaderRight .kartoSearch{width:300px;flex:0 1 auto;min-width:150px}
.studioHeaderRight .kartoSelect{width:auto;height:28px;flex:none}
@media (max-width:1560px){.studioBrandSub{display:none}}
@media (max-width:1279px){
.studioHeader{flex-wrap:wrap;height:auto;gap:0 12px}
.studioTabs{height:40px}
.studioHeaderRight{flex:1 0 100%;padding-bottom:8px}
.studioHeaderRight .kartoSearch{flex:1 1 230px;width:auto}
}
@media (max-width:700px){.studioBrandName{display:none}}
.studioBody{display:grid;grid-template-columns:310px minmax(0,1fr);min-height:0}
.studioSide{background:${uiTokens.panel};border-right:1px solid ${uiTokens.panelRule};overflow:auto;padding:12px 14px}
.studioMain{position:relative;min-width:0;min-height:0;background:var(--surface)}
.studioPane{position:absolute;inset:0;display:none}
.studioPane.isActive{display:block}
.studioForm{display:grid;grid-template-columns:340px minmax(0,1fr);height:100%}
.studioFormSide{border-right:1px solid ${uiTokens.panelRule};background:${uiTokens.panel};overflow:auto;padding:12px 14px}
.studioPreview{position:relative;background:var(--ground);min-width:0}
.studioPreview iframe{position:absolute;inset:12px;width:calc(100% - 24px);height:calc(100% - 24px);border:0;color-scheme:light}
.studioButton{height:32px;padding:0 14px;border:1px solid var(--fill);border-radius:var(--radius-control);background:var(--fill);color:var(--on-fill);font:600 12.5px ${uiTokens.font};cursor:pointer;margin:4px 6px 4px 0}
.studioButton:hover{background:color-mix(in srgb,var(--fill) 86%,#000000)}
.studioButton.isSecondary{background:var(--surface);color:var(--ink);border-color:var(--line-strong);font-weight:400}
.studioButton.isSecondary:hover{background:var(--hover)}
.studioButton:disabled{background:var(--surface);border-color:var(--line);color:var(--ink-off);font-weight:400;cursor:default}
.studioButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:2px}
.studioInput{width:100%;height:28px;border:1px solid ${uiTokens.controlRule};background:var(--surface);font:400 12.5px ${uiTokens.font};padding:0 6px;box-sizing:border-box;border-radius:var(--radius-control);color:${uiTokens.ink}}
.studioInput:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-1px}
.studioRow2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.studioCredit{margin-top:10px;font-size:10px;line-height:1.4;color:${uiTokens.muted}}
.studioStatus{margin-top:8px;font-size:12px;color:${uiTokens.muted};white-space:pre-wrap;word-break:break-word}
.studioStatus.isError{color:${uiTokens.error}}
.studioStatus a{color:${uiTokens.accent}}
.studioReport{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;margin:6px 0}
.studioReport td{border-top:1px solid ${uiTokens.panelRule};padding:3px 0}
.studioReport td:last-child{text-align:right}
.studioSnippet{width:100%;height:150px;border:1px solid ${uiTokens.controlRule};font:400 11px/1.4 Consolas,"Cascadia Mono",monospace;padding:6px;box-sizing:border-box;resize:vertical;background:var(--surface);color:${uiTokens.ink}}
.studioData{padding:16px 20px;overflow:auto;height:100%;box-sizing:border-box;background:${uiTokens.panel}}
.studioTable{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;background:var(--surface);border:1px solid ${uiTokens.panelRule}}
.studioTable th{text-align:left;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:${uiTokens.muted};border-bottom:1px solid ${uiTokens.ink};padding:6px 8px}
.studioTable td{border-top:1px solid ${uiTokens.panelRule};padding:5px 8px;vertical-align:top}
.studioState{display:inline-block;padding:0 5px;border:1px solid currentColor;font-size:11px;font-weight:600}
.studioState.isOk{color:var(--ok)}
.studioState.isStale,.studioState.isMissing{color:${uiTokens.warning}}
.studioState.isNoDataset,.studioState.isInvalid{color:${uiTokens.error}}
.studioToolbar{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin:8px 0}
.studioToolbarSearch{flex:0 1 280px}
.studioToolbarField{display:flex;flex-direction:column;gap:2px;font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;color:${uiTokens.muted}}
.studioToolbarField .kartoSelect{width:auto;min-width:120px}
.studioToolbar .studioButton{margin:0}
.studioTableScroll{overflow:auto;max-height:calc(100vh - 250px);border:1px solid ${uiTokens.panelRule};background:var(--surface)}
.studioTable.isLines{border:0;white-space:nowrap}
.studioTable.isLines thead th{position:sticky;top:0;z-index:2;background:var(--surface);padding:0}
.studioTable.isLines .isStickyFirst{position:sticky;left:0;z-index:1;background:var(--surface)}
.studioTable.isLines .isStickySecond{position:sticky;left:58px;z-index:1;background:var(--surface);box-shadow:1px 0 0 ${uiTokens.panelRule}}
.studioTable.isLines thead .isStickyFirst,.studioTable.isLines thead .isStickySecond{z-index:3}
.studioTable.isLines th.isPlain{padding:6px 8px}
.studioTable.isLines th.isStickyFirst{min-width:42px}
.studioTable.isLines tbody tr:hover td{background:var(--hover)}
.studioTable .isCenter{text-align:center}
.studioTable .isNumber{text-align:right}
.studioTable .isStrong{font-weight:600}
.studioTable .isDate{color:${uiTokens.muted}}
.studioTable .isMessage{white-space:normal;min-width:220px;color:${uiTokens.muted}}
.studioTable .isWrap{white-space:normal;min-width:160px;max-width:240px}
.studioTable.isLines td{vertical-align:middle}
.studioTable.isLines .kartoSelect{height:24px;width:auto;min-width:130px}
.studioTable input[type=checkbox]{width:15px;height:15px;accent-color:var(--fill);cursor:pointer}
.studioSortButton{border:0;background:transparent;font:600 10.5px ${uiTokens.font};letter-spacing:.06em;text-transform:uppercase;color:${uiTokens.muted};padding:6px 8px;cursor:pointer;width:100%;text-align:inherit;white-space:nowrap}
.studioSortButton:hover{color:${uiTokens.ink}}
.studioSortButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-2px}
.studioFileName{font-weight:600}
.studioFileMeta{font-size:11px;color:${uiTokens.muted}}
.studioTableFooter{margin-top:8px;font-size:12.5px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.studioH2.isSpaced{margin-top:16px}
.studioInsets{margin-bottom:8px}
.studioInsetRow{display:grid;grid-template-columns:auto minmax(0,1fr) 50px 76px 26px;gap:6px;align-items:center;margin:4px 0}
.studioInsetRow input[type=checkbox]{width:15px;height:15px;accent-color:var(--fill)}
.studioInsetRow .kartoSelect{height:28px;padding:0 4px}
.studioIconButton{width:26px;height:26px;border:1px solid ${uiTokens.controlRule};background:var(--surface);color:${uiTokens.ink};cursor:pointer;font:600 12px ${uiTokens.font}}
.studioIconButton:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:1px}
.studioWarnings{margin:12px 0;padding:7px 10px 7px 12px;border:1px solid var(--warning);border-radius:var(--radius-panel);background:var(--warning-soft);font-size:12px}
.studioToast{position:fixed;right:16px;bottom:16px;background:var(--ink);color:var(--surface);border-radius:var(--radius-floating);padding:9px 14px;font:400 12.5px ${uiTokens.font};z-index:50;display:none}
.studioToast.isVisible{display:block}
.studioToolbarField.isWide .kartoSelect{min-width:320px}
.studioTableScroll.isCompact{max-height:none;margin:6px 0 10px;width:fit-content;max-width:100%}
.studioMatrix th.studioRowHead{text-align:left;font-size:12px;letter-spacing:0;text-transform:none;color:${uiTokens.ink};border-bottom:0;border-top:1px solid ${uiTokens.panelRule};white-space:nowrap}
.studioMatrix td{padding:2px 4px}
.studioMatrixCell{width:100%;min-width:92px;border:1px solid transparent;background:transparent;font:400 12.5px ${uiTokens.font};font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;color:${uiTokens.ink};padding:4px 8px;text-align:right;cursor:pointer}
.studioMatrixCell:hover{background:var(--hover)}
.studioMatrixCell.isSelected{border-color:${uiTokens.accent};background:var(--soft);font-weight:600}
.studioMatrixCell:disabled{color:${uiTokens.muted};cursor:default}
.studioMatrixCell:focus-visible{outline:2px solid ${uiTokens.accent};outline-offset:-2px}
.studioLegs{max-width:860px}
.studioLegs tr.isTotal td{font-weight:600;border-top:1px solid ${uiTokens.ink}}
.studioCellInfo{margin:8px 0 2px;font-size:12.5px;color:${uiTokens.muted}}
.studioCards{display:grid;grid-template-columns:repeat(3,minmax(0,220px));gap:8px;margin:8px 0}
.studioCard{background:var(--surface);border:1px solid ${uiTokens.panelRule};padding:8px 10px}
.studioCardValue{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.studioCardCaption{font-size:12px;color:${uiTokens.muted}}
.studioCardNote{font-size:11px;color:${uiTokens.muted}}
.studioEmpty{padding:12px 0;color:${uiTokens.muted}}
.studioH2{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${uiTokens.muted};margin:4px 0 8px}
`;
