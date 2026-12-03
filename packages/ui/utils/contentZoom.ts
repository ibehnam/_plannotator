import type { PageKeyClaim } from "../components/html-viewer/linkGuard";

export const MIN_CONTENT_ZOOM = 0.5;
export const MAX_CONTENT_ZOOM = 3.0;
export const CONTENT_ZOOM_STEP = 0.1;

export function clampContentZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.round(Math.min(MAX_CONTENT_ZOOM, Math.max(MIN_CONTENT_ZOOM, zoom)) * 100) / 100;
}

export function stepContentZoom(current: number, direction: 1 | -1): number {
  const stepped = Math.round((current + direction * CONTENT_ZOOM_STEP) * 10) / 10;
  return clampContentZoom(stepped);
}

export function wheelContentZoom(current: number, deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return current;
  // Clamp per-event delta so fast wheel clicks don't jump straight to extremes.
  const clampedDelta = Math.max(-120, Math.min(120, deltaY));
  return clampContentZoom(current * Math.exp(-clampedDelta * 0.008));
}

export type ContentZoomAction = "in" | "out" | "reset";

function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return true;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
}

/**
 * Recognise Mod+= / Mod++ / Mod+- / Mod+0 for content-only zoom.
 * On macOS this requires Cmd alone (never Ctrl, preserving app/switcher chords).
 */
export function zoomActionForKey(
  e: Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "altKey">,
  apple = isApplePlatform(),
): ContentZoomAction | null {
  if (e.altKey) return null;
  const mod = apple ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!mod) return null;
  if (e.key === "=" || e.key === "+" || e.code === "Equal" || e.code === "NumpadAdd") return "in";
  if (e.key === "-" || e.key === "_" || e.code === "Minus" || e.code === "NumpadSubtract") return "out";
  if (e.key === "0" || e.code === "Digit0" || e.code === "Numpad0") return "reset";
  return null;
}

/** Page-key claims so HtmlViewer intercepts Cmd+=/-/0 inside iframes before browser zoom. */
export const ZOOM_PAGE_KEY_CLAIMS: readonly PageKeyClaim[] = [
  { key: "=", shift: false, alt: false },
  { key: "+", shift: true, alt: false },
  { key: "+", shift: false, alt: false },
  { key: "-", shift: false, alt: false },
  { key: "_", shift: true, alt: false },
  { key: "0", shift: false, alt: false },
];
