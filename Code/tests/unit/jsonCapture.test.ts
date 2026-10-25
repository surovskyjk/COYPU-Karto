// Streaming JSON scanner tests: selected paths only, Python NaN and infinities, escapes, chunk boundaries and malformed input
import { describe, expect, it } from "vitest";
import { JsonCapture } from "../../src/host/jsonCapture.ts";
import type { JsonPath } from "../../src/host/jsonCapture.ts";
import { isTravelTimePath, numbersOf } from "../../src/host/coypuProject.ts";

const document = '{"skip":{"deep":[1,2,{"x":"y"}]},"keep":{"a":[1.5,NaN,-Infinity,Infinity,true,null],"b":"Ne\\"rat\\u00f6vice ř"},"list":[{"v":1},{"v":2}],"tail":-3e2}';

// Scan a document split into chunks of a size, capturing the given top level paths
function scan(text: string, chunkSize: number, wanted: (path: JsonPath) => boolean): ReadonlyMap<string, unknown> {
  const scanner = new JsonCapture(wanted, 2);
  const bytes = new TextEncoder().encode(text);
  for (let offset = 0; offset < bytes.length; offset += chunkSize) scanner.feed(bytes.subarray(offset, offset + chunkSize));
  return scanner.finish();
}

describe("JsonCapture", () => {
  it("materialises only the selected values whatever the chunk size", () => {
    for (const chunkSize of [1, 2, 3, 7, 64, 4096]) {
      const captured = scan(document, chunkSize, (path) => path[0] === "keep" || path[0] === "tail" || (path[0] === "list" && path[1] === 1));
      expect([...captured.keys()].sort()).toEqual(["keep", "list/1", "tail"]);
      const keep = captured.get("keep") as { a: unknown[]; b: string };
      expect(keep.a[0]).toBe(1.5);
      expect(Number.isNaN(keep.a[1])).toBe(true);
      expect(keep.a.slice(2)).toEqual([Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, true, null]);
      expect(keep.b).toBe('Ne"ratövice ř');
      expect(captured.get("list/1")).toEqual({ v: 2 });
      expect(captured.get("tail")).toBe(-300);
    }
  });

  it("rejects truncated and malformed documents", () => {
    expect(() => scan('{"keep":[1,2', 4, () => true)).toThrow();
    expect(() => scan('{"keep":}', 4, () => true)).toThrow();
    expect(() => scan('{"keep":1} 2', 4, () => true)).toThrow();
  });

  it("selects the travel time parts of a COYPU project and unwraps numpy arrays", () => {
    expect(isTravelTimePath(["calculationCache", "dataStorage", "kinematicsTimeS_0"])).toBe(true);
    expect(isTravelTimePath(["calculationCache", "dataStorage", "kinematicsSpeedM_0"])).toBe(true);
    expect(isTravelTimePath(["calculationCache", "dataStorage", "kinematicsAcceleration_0"])).toBe(false);
    expect(isTravelTimePath(["calculationCache", "dataStorage", "scenarioMatrix"])).toBe(true);
    expect(isTravelTimePath(["vehicleConfiguration", "settingsData", "vehicles"])).toBe(true);
    expect(isTravelTimePath(["alignmentsData", "landXml", "stationHorizontal"])).toBe(false);
    expect(numbersOf(JSON.parse('{"__ndarray__":true,"dtype":"float64","values":[1,2.5]}'))).toEqual([1, 2.5]);
    expect(numbersOf([3, 4])).toEqual([3, 4]);
    expect(numbersOf(null)).toEqual([]);
  });
});
