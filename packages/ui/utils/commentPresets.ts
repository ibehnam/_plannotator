import { createContext } from "react";

export interface CommentPreset {
  label: string;
  instruction?: string;
}

/** Text inserted into the comment field for a preset: its instruction if present, else its label. */
export function commentPresetText(preset: CommentPreset): string {
  const instruction = preset.instruction?.trim();
  return instruction || preset.label.trim();
}

export function normalizeCommentPresets(value: unknown): CommentPreset[] {
  if (!Array.isArray(value)) return [];
  const out: CommentPreset[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.label !== "string") continue;
    const label = rec.label.trim();
    if (!label) continue;
    const instruction = typeof rec.instruction === "string" ? rec.instruction.trim() : "";
    out.push(instruction ? { label, instruction } : { label });
  }
  return out;
}

export const CommentPresetsContext = createContext<readonly CommentPreset[]>([]);
