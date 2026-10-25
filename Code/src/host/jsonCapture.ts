// Streaming JSON scanner that materialises only selected paths of a large document, accepting the NaN and Infinity Python writes
export type JsonPath = ReadonlyArray<string | number>;

interface Frame {
  isObject: boolean;
  key: string | number;
  builder: unknown[] | Record<string, unknown> | null;
}

// Parser expectations between tokens
const expecting = { value: 0, afterValue: 1, key: 2, colon: 3 } as const;

const quote = 0x22;
const backslash = 0x5c;
const textDecoder = new TextDecoder();

// True for the bytes that end a bare number or literal
function isDelimiter(byte: number): boolean {
  return byte === 0x2c || byte === 0x7d || byte === 0x5d || byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09 || byte === 0x3a;
}

// Value of a bare token, Python's NaN and infinities included
function scalarOf(token: string): unknown {
  switch (token) {
    case "true": return true;
    case "false": return false;
    case "null": return null;
    case "NaN": return Number.NaN;
    case "Infinity": return Number.POSITIVE_INFINITY;
    case "-Infinity": return Number.NEGATIVE_INFINITY;
    default: {
      const value = Number(token);
      if (Number.isNaN(value)) throw new Error(`invalid JSON token ${token.slice(0, 20)}`);
      return value;
    }
  }
}

export class JsonCapture {
  private readonly shouldCapture: (path: JsonPath) => boolean;
  private readonly maxDepth: number;
  private readonly captured = new Map<string, unknown>();
  private readonly frames: Frame[] = [];
  private mode: number = expecting.value;
  private captureDepth = -1;
  private inString = false;
  private isEscaped = false;
  private stringBytes: number[] | null = null;
  private token = "";
  private inToken = false;
  private isDone = false;

  // Capture every value whose path passes the predicate, which is only asked down to maxDepth
  constructor(shouldCapture: (path: JsonPath) => boolean, maxDepth: number) {
    this.shouldCapture = shouldCapture;
    this.maxDepth = maxDepth;
  }

  // Values captured so far keyed by their path joined with slashes
  results(): ReadonlyMap<string, unknown> {
    return this.captured;
  }

  // Scan the next chunk of the document
  feed(chunk: Uint8Array): void {
    for (let index = 0; index < chunk.length; index += 1) {
      const byte = chunk[index] as number;
      if (this.inString) {
        if (this.stringBytes) this.stringBytes.push(byte);
        if (this.isEscaped) this.isEscaped = false;
        else if (byte === backslash) this.isEscaped = true;
        else if (byte === quote) this.endString();
        continue;
      }
      if (this.inToken) {
        if (!isDelimiter(byte)) {
          if (this.isCapturing) this.token += String.fromCharCode(byte);
          continue;
        }
        this.endToken();
      }
      this.structural(byte);
    }
  }

  // Finish the document, closing a trailing bare value
  finish(): ReadonlyMap<string, unknown> {
    if (this.inToken) this.endToken();
    if (this.inString || this.frames.length > 0) throw new Error("truncated JSON document");
    return this.captured;
  }

  private get isCapturing(): boolean {
    return this.captureDepth >= 0;
  }

  // Path of the value about to start, null when it lies deeper than the predicate looks
  private pendingPath(): JsonPath | null {
    if (this.frames.length > this.maxDepth) return null;
    return this.frames.map((frame) => frame.key);
  }

  // Handle a byte outside strings and bare tokens
  private structural(byte: number): void {
    if (byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09) return;
    if (this.isDone) throw new Error("unexpected data after the JSON document");
    switch (this.mode) {
      case expecting.key:
        if (byte === quote) {
          this.inString = true;
          this.stringBytes = [];
        } else if (byte === 0x7d) {
          this.closeContainer();
        } else {
          throw new Error("expected an object key");
        }
        return;
      case expecting.colon:
        if (byte !== 0x3a) throw new Error("expected a colon");
        this.mode = expecting.value;
        return;
      case expecting.afterValue:
        if (byte === 0x2c) {
          const frame = this.frames[this.frames.length - 1] as Frame;
          if (frame.isObject) this.mode = expecting.key;
          else {
            frame.key = (frame.key as number) + 1;
            this.mode = expecting.value;
          }
        } else if (byte === 0x7d || byte === 0x5d) {
          this.closeContainer();
        } else {
          throw new Error("expected a comma or the end of a container");
        }
        return;
      default:
        this.startValue(byte);
    }
  }

  // Start a value: a container, a string or a bare token, deciding whether it is captured
  private startValue(byte: number): void {
    if (byte === 0x5d) {
      this.closeContainer();
      return;
    }
    if (byte === 0x7d || byte === 0x2c || byte === 0x3a) throw new Error("expected a value");
    let isCaptureRoot = false;
    if (!this.isCapturing) {
      const path = this.pendingPath();
      if (path && this.frames.length > 0 && this.shouldCapture(path)) {
        isCaptureRoot = true;
        this.captureDepth = this.frames.length;
      }
    }
    if (byte === 0x7b || byte === 0x5b) {
      const builder = this.isCapturing ? (byte === 0x7b ? {} : []) : null;
      this.frames.push({ isObject: byte === 0x7b, key: byte === 0x7b ? "" : 0, builder });
      this.mode = byte === 0x7b ? expecting.key : expecting.value;
      return;
    }
    if (byte === quote) {
      this.inString = true;
      this.stringBytes = this.isCapturing ? [] : null;
      return;
    }
    this.inToken = true;
    this.token = this.isCapturing || isCaptureRoot ? String.fromCharCode(byte) : "";
  }

  // A string ended: an object key, or a value that may need to be kept
  private endString(): void {
    this.inString = false;
    const bytes = this.stringBytes;
    this.stringBytes = null;
    if (this.mode === expecting.key) {
      const frame = this.frames[this.frames.length - 1] as Frame;
      frame.key = JSON.parse(`"${textDecoder.decode(Uint8Array.from((bytes ?? []).slice(0, -1)))}"`) as string;
      this.mode = expecting.colon;
      return;
    }
    this.completeValue(bytes ? JSON.parse(`"${textDecoder.decode(Uint8Array.from(bytes.slice(0, -1)))}"`) : undefined);
  }

  // A bare token ended
  private endToken(): void {
    this.inToken = false;
    this.completeValue(this.isCapturing ? scalarOf(this.token) : undefined);
    this.token = "";
  }

  // Close the innermost container and hand its value to the parent
  private closeContainer(): void {
    const frame = this.frames.pop();
    if (!frame) throw new Error("unbalanced JSON document");
    this.completeValue(frame.builder ?? undefined);
  }

  // A value at the current position is complete: attach it to a captured parent or store a capture root
  private completeValue(value: unknown): void {
    const depth = this.frames.length;
    if (this.isCapturing) {
      if (depth === this.captureDepth) {
        this.captured.set(this.frames.map((frame) => String(frame.key)).join("/"), value);
        this.captureDepth = -1;
      } else {
        const parent = this.frames[depth - 1] as Frame;
        if (Array.isArray(parent.builder)) parent.builder.push(value);
        else if (parent.builder) parent.builder[parent.key as string] = value;
      }
    }
    if (depth === 0) {
      this.isDone = true;
      this.mode = expecting.afterValue;
      return;
    }
    this.mode = expecting.afterValue;
  }
}
