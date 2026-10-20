// Text measurement abstraction: real DOM measurement in browsers and an estimate for headless tests
import { textStyles } from "../render/styles.ts";
import type { TextStyleKey } from "../render/styles.ts";

export interface TextSize {
  width: number;
  height: number;
}

export interface TextMeasurer {
  measure(text: string, styleKey: TextStyleKey): TextSize;
}

// Width estimate from the font size, used where no layout engine exists
export class EstimatedTextMeasurer implements TextMeasurer {
  measure(text: string, styleKey: TextStyleKey): TextSize {
    const style = textStyles[styleKey];
    const widthFactor = style.condensed ? 0.5 : 0.56;
    return { width: text.length * style.fontSize * widthFactor, height: style.fontSize * 1.15 };
  }
}

// Caches measurements of an inner measurer by style and text
export class CachedTextMeasurer implements TextMeasurer {
  private readonly inner: TextMeasurer;
  private readonly cache = new Map<string, TextSize>();

  constructor(inner: TextMeasurer) {
    this.inner = inner;
  }

  measure(text: string, styleKey: TextStyleKey): TextSize {
    const key = `${styleKey}\u0000${text}`;
    let size = this.cache.get(key);
    if (!size) {
      size = this.inner.measure(text, styleKey);
      this.cache.set(key, size);
    }
    return size;
  }

  clear(): void {
    this.cache.clear();
  }
}
