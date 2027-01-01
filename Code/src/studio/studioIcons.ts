// Line icons of the COYPU design manual used by the studio
import addIcon from "../../assets/coypu/icons/add.svg?raw";
import closeIcon from "../../assets/coypu/icons/close.svg?raw";
import directionIcon from "../../assets/coypu/icons/direction.svg?raw";
import fitIcon from "../../assets/coypu/icons/fit.svg?raw";
import removeIcon from "../../assets/coypu/icons/remove.svg?raw";
import type { ViewerIcons } from "../viewer/dom.ts";

export const studioIcons: ViewerIcons = { zoomIn: addIcon, zoomOut: removeIcon, zoomFit: fitIcon, swap: directionIcon, close: closeIcon };
