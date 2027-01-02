// About window of the studio and the note that the application is in development. Its texts stay here, so maps, prints and exported web maps do not carry them
import type { LanguageCode } from "../core/i18n/i18n.ts";
import { h } from "../viewer/dom.ts";

const sourceUrl = "https://github.com/surovskyjk/COYPU-Karto";

export interface AboutTexts {
  title: string;
  purpose: string;
  version: string;
  developmentLabel: string;
  developmentNote: string;
  nameOrigin: string;
  licence: string;
  sourceCode: string;
  licenceText: string;
  close: string;
}

export const aboutTexts: Record<LanguageCode, AboutTexts> = {
  cs: {
    title: "O aplikaci",
    purpose: "Mapy jízdních dob železniční sítě",
    version: "Verze",
    developmentLabel: "Ve vývoji",
    developmentNote: "COYPU Karto je stále ve vývoji. Funkce, soubory i výsledky se mohou změnit. Výsledky musí před použitím zkontrolovat kvalifikovaná osoba.",
    nameOrigin: "Coypu je anglicky nutrie.",
    licence: "Licence MIT, písmo IBM Plex Sans (SIL OFL).",
    sourceCode: "Zdrojový kód",
    licenceText: "Licence",
    close: "Zavřít",
  },
  en: {
    title: "About",
    purpose: "Railway network travel time maps",
    version: "Version",
    developmentLabel: "In development",
    developmentNote: "COYPU Karto is still in development. Functions, files and results may change. A qualified person must check the results before they are used.",
    nameOrigin: "Coypu is English for nutria.",
    licence: "MIT License, font IBM Plex Sans (SIL OFL).",
    sourceCode: "Source code",
    licenceText: "Licence",
    close: "Close",
  },
};

// The words behind the letters stay in English in every language
const nameLetters: Array<[string, string]> = [["C", "Cant"], ["O", "Optimizer for"], ["Y", "Yielding"], ["P", "Potential and"], ["U", "Utilization"]];

// Modal About window, closed by its button or Esc
function buildAboutWindow(texts: AboutTexts, version: string): HTMLDialogElement {
  const link = (text: string, url: string) => h("a", { text, attributes: { href: url, target: "_blank", rel: "noopener noreferrer" } });
  const dialog = h("dialog", { className: "studioAbout", attributes: { "aria-labelledby": "studioAboutTitle" } }, [
    h("h2", { className: "studioAboutTitle", text: texts.title, attributes: { id: "studioAboutTitle" } }),
    h("div", { className: "studioAboutHead" }, [
      h("span", { className: "studioAboutLogo" }),
      h("div", {}, [
        h("div", { className: "studioAboutName" }, [h("b", { text: "COYPU" }), " Karto"]),
        h("div", { className: "studioAboutSoft", text: texts.purpose }),
        h("dl", { className: "studioAboutLetters", attributes: { lang: "en" } }, nameLetters.flatMap(([letter, word]) => [h("dt", { text: letter }), h("dd", { text: word })])),
      ]),
    ]),
    h("p", { className: "studioAboutVersion", text: `${texts.version} ${version}` }),
    h("p", { className: "studioAboutDevelopment" }, [h("b", { text: `${texts.developmentLabel}.` }), ` ${texts.developmentNote}`]),
    h("p", { className: "studioAboutSoft", text: `${texts.nameOrigin} ${texts.licence}` }),
    h("div", { className: "studioAboutFoot" }, [
      link(texts.sourceCode, sourceUrl),
      link(texts.licenceText, `${sourceUrl}/blob/main/LICENSE`),
      h("button", { className: "studioButton isSecondary", text: texts.close, attributes: { type: "button", autofocus: "" }, onClick: () => dialog.close() }),
    ]),
  ]);
  return dialog;
}

// Version number with the development label for the header, opens the About window
export function buildVersionButton(language: LanguageCode, version: string, dialogHost: HTMLElement): HTMLButtonElement {
  const texts = aboutTexts[language];
  const dialog = buildAboutWindow(texts, version);
  dialogHost.append(dialog);
  return h("button", { className: "studioVersion", text: `${version} · ${texts.developmentLabel}`, attributes: { type: "button", title: texts.title, "aria-haspopup": "dialog" }, onClick: () => dialog.showModal() });
}
