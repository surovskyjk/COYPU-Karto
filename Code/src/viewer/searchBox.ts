// Search input with keyboard navigable results that zoom the map to the chosen line, station or municipality
import type { MessageKey, Translator } from "../core/i18n/i18n.ts";
import { searchEntries } from "../core/search.ts";
import type { SearchEntry } from "../core/search.ts";
import { h } from "./dom.ts";

const kindMessages: Record<SearchEntry["kind"], MessageKey> = { line: "searchKindLine", station: "searchKindStation", municipality: "searchKindMunicipality" };

// Build the search box over an index, calling back with the chosen entry
export function buildSearchBox(translator: Translator, getIndex: () => SearchEntry[], onSelect: (entry: SearchEntry) => void): HTMLElement {
  const input = h("input", { attributes: { type: "search", placeholder: translator.t("searchPlaceholder"), "aria-label": translator.t("searchPlaceholder"), autocomplete: "off", spellcheck: "false" } });
  const results = h("div", { className: "kartoSearchResults", attributes: { role: "listbox" } });
  let current: SearchEntry[] = [];
  let activeIndex = 0;
  const choose = (entry: SearchEntry | undefined) => {
    if (!entry) return;
    input.value = entry.label;
    results.classList.remove("isOpen");
    onSelect(entry);
  };
  const renderResults = () => {
    results.innerHTML = "";
    if (current.length === 0) {
      results.append(h("div", { className: "kartoSearchResult", text: translator.t("searchNoResults") }));
    }
    current.forEach((entry, index) => {
      const item = h("div", { className: `kartoSearchResult${index === activeIndex ? " isActive" : ""}`, attributes: { role: "option", "aria-selected": String(index === activeIndex) } }, [
        h("span", {}, [h("span", { text: entry.label }), entry.detail ? h("div", { className: "kartoSearchDetail", text: entry.detail }) : null]),
        h("span", { className: "kartoSearchKind", text: translator.t(kindMessages[entry.kind]) }),
      ]);
      item.addEventListener("mousedown", (event) => {
        event.preventDefault();
        choose(entry);
      });
      results.append(item);
    });
    results.classList.toggle("isOpen", input.value.trim().length > 0);
  };
  input.addEventListener("input", () => {
    current = searchEntries(getIndex(), input.value);
    activeIndex = 0;
    renderResults();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") activeIndex = Math.min(activeIndex + 1, current.length - 1);
    else if (event.key === "ArrowUp") activeIndex = Math.max(activeIndex - 1, 0);
    else if (event.key === "Enter") choose(current[activeIndex]);
    else if (event.key === "Escape") results.classList.remove("isOpen");
    else return;
    event.preventDefault();
    if (event.key !== "Enter" && event.key !== "Escape") renderResults();
  });
  input.addEventListener("blur", () => results.classList.remove("isOpen"));
  return h("div", { className: "kartoSearch" }, [input, results]);
}
