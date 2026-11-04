// Line categories COYPU assigns: TEN-T, national and regional lines, user-defined categories and lines without one; their order, labels and colours
import type { Translator } from "./i18n/i18n.ts";
import type { LineCategory } from "./model/types.ts";
import { foldText } from "./text.ts";

// Built-in categories from the most to the least important
export const builtInCategories = ["tent", "national", "regional"] as const;
export const customCategoryPrefix = "custom:";

// Codes and names COYPU and its users may write for each built-in category, compared without case, diacritics or separators
const categoryAliases: ReadonlyArray<[LineCategory, readonly string[]]> = [
  ["tent", ["tent", "tentcore", "tentcomprehensive", "transeuropeantransportnetwork"]],
  ["national", ["national", "celostatni", "celostatnidraha", "celostatnidrahy", "nationaltent", "celostatnitent"]],
  ["regional", ["regional", "regionalni", "regionalnidraha", "regionalnidrahy"]],
  ["unspecified", ["", "none", "unspecified", "nezarazena", "nezarazeno", "notspecified"]],
];

// Codes that mark a user-defined category whose name is stored in a separate field
const customCodes = new Set(["custom", "user", "userdefined", "own", "vlastni", "uzivatelska"]);

// Colours of the built-in categories: TEN-T crimson, national navy, regional blue, colourblind safe against each other
const builtInColors: Record<string, string> = { tent: "#9B1B30", national: "#0A2C57", regional: "#3C82C4", unspecified: "#7A8CA0" };

// Colours given to user-defined categories by their name, distinct from the built-in ones
const customColors = ["#2E7D4F", "#C47A00", "#6B4C9A", "#00838F", "#8D5B3E", "#B0407A"] as const;

// Code compared without case, diacritics, spaces, dashes or slashes
function codeKey(text: string): string {
  return foldText(text).replace(/ /g, "");
}

// User-defined category of a name
export function customCategory(name: string): LineCategory {
  return `${customCategoryPrefix}${name.trim()}`;
}

// True for a user-defined category
export function isCustomCategory(category: string): category is `custom:${string}` {
  return category.startsWith(customCategoryPrefix);
}

// Category of the line category code COYPU stores, with the name of a user-defined one when it is stored separately
export function categoryFromCoypu(code: unknown, customName: unknown = ""): LineCategory {
  const text = typeof code === "string" ? code.trim() : "";
  const name = typeof customName === "string" ? customName.trim() : "";
  const key = codeKey(text);
  if (customCodes.has(key)) return name ? customCategory(name) : "unspecified";
  for (const [category, aliases] of categoryAliases) if (aliases.includes(key)) return category;
  return customCategory(text);
}

// Rank of a category from the most important: TEN-T, national, regional, user-defined, unspecified
export function categoryRank(category: LineCategory): number {
  const index = (builtInCategories as readonly string[]).indexOf(category);
  if (index >= 0) return index;
  return isCustomCategory(category) ? builtInCategories.length : builtInCategories.length + 1;
}

// Order of categories by importance, user-defined ones by name
export function compareCategories(left: LineCategory, right: LineCategory): number {
  return categoryRank(left) - categoryRank(right) || left.localeCompare(right, "cs");
}

// Categories drawn as main lines in the network view
export function isMainCategory(category: LineCategory): boolean {
  return category === "tent" || category === "national";
}

// Display name of a category, the plural form names the lines of the category
export function categoryLabel(category: LineCategory, translator: Translator, isPlural = false): string {
  if (isCustomCategory(category)) return category.slice(customCategoryPrefix.length) || translator.t("categoryCustom");
  if (category === "tent") return translator.t(isPlural ? "categoryTentLines" : "categoryTent");
  if (category === "national") return translator.t(isPlural ? "categoryNationalLines" : "categoryNational");
  if (category === "regional") return translator.t(isPlural ? "categoryRegionalLines" : "categoryRegional");
  return translator.t("categoryUnspecified");
}

// Colour of a category: the colour COYPU stored for a user-defined one, otherwise a fixed one
export function categoryColorOf(category: LineCategory, storedColor: string | null = null): string {
  if (isCustomCategory(category)) {
    if (storedColor) return storedColor;
    let hash = 2166136261;
    for (const character of category) hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619) >>> 0;
    return customColors[hash % customColors.length] as string;
  }
  return builtInColors[category] ?? (builtInColors["unspecified"] as string);
}

// Colour COYPU stored with a category when it is a hex colour, else null
export function storedCategoryColor(value: unknown): string | null {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim().toUpperCase() : null;
}
