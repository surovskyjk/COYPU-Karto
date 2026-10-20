// Text helpers shared by station merging, search and identifiers

// Lower case text without diacritics and with collapsed whitespace, for matching and sorting keys
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// ASCII camelCase slug usable inside identifiers
export function slugify(text: string): string {
  const words = foldText(text).split(" ").filter((word) => word.length > 0);
  if (words.length === 0) return "x";
  return words.map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))).join("");
}

// Natural order comparison so that line 92 sorts before 110 and 092 equals 92 in order
export function compareNatural(left: string, right: string): number {
  return left.localeCompare(right, "cs", { numeric: true, sensitivity: "base" });
}

// Deterministic string comparison independent of the runtime locale
export function compareOrdinal(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
