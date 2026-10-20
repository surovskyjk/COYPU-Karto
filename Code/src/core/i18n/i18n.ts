// Translation lookup with parameter substitution and locale aware number formatting
import cs from "./cs.json" with { type: "json" };
import en from "./en.json" with { type: "json" };

export type MessageKey = keyof typeof cs;
export type LanguageCode = "cs" | "en";

const dictionaries: Record<LanguageCode, Record<string, string>> = { cs, en };
export const languageCodes: readonly LanguageCode[] = ["cs", "en"];

export interface Translator {
  language: LanguageCode;
  locale: string;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  formatInteger: (value: number) => string;
  formatDecimal: (value: number, fractionDigits: number) => string;
}

// Translator for a language, falling back to Czech for missing keys and unknown languages
export function createTranslator(language: string): Translator {
  const code: LanguageCode = language === "en" ? "en" : "cs";
  const dictionary = dictionaries[code];
  const locale = code === "cs" ? "cs-CZ" : "en-GB";
  const integerFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return {
    language: code,
    locale,
    t: (key, params) => {
      const template = dictionary[key] ?? cs[key] ?? key;
      return template.replace(/\{(\w+)\}/g, (match, name: string) => (params && name in params ? String(params[name]) : match));
    },
    formatInteger: (value) => integerFormat.format(value),
    formatDecimal: (value, fractionDigits) => new Intl.NumberFormat(locale, { maximumFractionDigits: fractionDigits, minimumFractionDigits: fractionDigits }).format(value),
  };
}
