import { readFileSync, statSync } from "node:fs";

export interface CommentPreset {
  label: string;
  instruction?: string;
}

const MAX_PRESETS_FILE_BYTES = 256 * 1024;

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") return parsed;
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  // Strip unquoted trailing comment (" # ...")
  const commentIdx = trimmed.indexOf(" #");
  return (commentIdx >= 0 ? trimmed.slice(0, commentIdx) : trimmed).trim();
}

function parseSimplePresetsYaml(raw: string): unknown {
  const items: Array<string | Record<string, string>> = [];
  let current: Record<string, string> | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const itemMatch = line.match(/^\s*-\s+(.*)$/);
    if (itemMatch) {
      const body = itemMatch[1].trim();
      const kv = body.match(/^(label|instruction)\s*:\s*(.*)$/);
      if (kv) {
        current = { [kv[1]]: unquoteYamlScalar(kv[2]) };
        items.push(current);
      } else {
        current = null;
        items.push(unquoteYamlScalar(body));
      }
      continue;
    }
    const propMatch = line.match(/^\s+(label|instruction)\s*:\s*(.*)$/);
    if (propMatch && current) {
      current[propMatch[1]] = unquoteYamlScalar(propMatch[2]);
    }
  }
  return items;
}

/**
 * Parse an Annotate presets YAML file (a list of `- Plain string` or
 * `- label: ...` with optional `instruction: ...`). Invalid entries are
 * skipped; malformed YAML yields an empty list.
 */
export function parseCommentPresetsYaml(raw: string): CommentPreset[] {
  let parsed: unknown;
  try {
    const bunYaml = (globalThis as { Bun?: { YAML?: { parse?: (text: string) => unknown } } }).Bun?.YAML;
    parsed = bunYaml?.parse ? bunYaml.parse(raw) : parseSimplePresetsYaml(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const out: CommentPreset[] = [];
  for (const entry of parsed) {
    if (typeof entry === "string") {
      const label = entry.trim();
      if (label) out.push({ label });
      continue;
    }
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const rec = entry as Record<string, unknown>;
      if (typeof rec.label !== "string") continue;
      const label = rec.label.trim();
      if (!label) continue;
      if (rec.instruction !== undefined && typeof rec.instruction !== "string") continue;
      const instruction = typeof rec.instruction === "string" ? rec.instruction.trim() : "";
      out.push(instruction ? { label, instruction } : { label });
    }
  }
  return out;
}

/**
 * Load comment presets from `PLANNOTATOR_PRESETS_FILE` when set and readable.
 * Absent or unreadable files return `[]` without throwing.
 */
export function loadCommentPresetsFromEnv(
  env: Record<string, string | undefined> = process.env,
): CommentPreset[] {
  const filePath = env.PLANNOTATOR_PRESETS_FILE?.trim();
  if (!filePath) return [];
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size > MAX_PRESETS_FILE_BYTES) return [];
    return parseCommentPresetsYaml(readFileSync(filePath, "utf8"));
  } catch {
    return [];
  }
}
