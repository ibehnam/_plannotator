import { describe, expect, test } from "bun:test";
import { stepContentZoom, wheelContentZoom, zoomActionForKey } from "./contentZoom";

describe("contentZoom", () => {
  test("steps zoom in 10% increments within bounds", () => {
    expect(stepContentZoom(1, 1)).toBe(1.1);
    expect(stepContentZoom(1, -1)).toBe(0.9);
    expect(stepContentZoom(3, 1)).toBe(3);
    expect(stepContentZoom(0.5, -1)).toBe(0.5);
  });

  test("pinch wheel zooms smoothly and clamps", () => {
    expect(wheelContentZoom(1, -20)).toBeGreaterThan(1);
    expect(wheelContentZoom(1, 20)).toBeLessThan(1);
    expect(wheelContentZoom(3, -100)).toBe(3);
    expect(wheelContentZoom(0.5, 100)).toBe(0.5);
  });

  test("matches Cmd zoom keys on macOS and never claims Ctrl chords", () => {
    const mk = (over: Partial<KeyboardEvent>) => ({
      key: "=", code: "Equal", metaKey: false, ctrlKey: false, altKey: false, ...over,
    });
    expect(zoomActionForKey(mk({ metaKey: true, key: "=", code: "Equal" }), true)).toBe("in");
    expect(zoomActionForKey(mk({ metaKey: true, key: "+", code: "Equal" }), true)).toBe("in");
    expect(zoomActionForKey(mk({ metaKey: true, key: "-", code: "Minus" }), true)).toBe("out");
    expect(zoomActionForKey(mk({ metaKey: true, key: "0", code: "Digit0" }), true)).toBe("reset");
    // macOS never claims Ctrl chords
    expect(zoomActionForKey(mk({ ctrlKey: true, key: "=", code: "Equal" }), true)).toBeNull();
    expect(zoomActionForKey(mk({ metaKey: true, ctrlKey: true, key: "=" }), true)).toBeNull();
    // Non-macOS uses Ctrl
    expect(zoomActionForKey(mk({ ctrlKey: true, key: "=", code: "Equal" }), false)).toBe("in");
  });
});
