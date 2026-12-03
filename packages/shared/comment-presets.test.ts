import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCommentPresetsFromEnv, parseCommentPresetsYaml } from "./comment-presets";

describe("comment-presets", () => {
  test("parses labels, optional instructions, plain strings, and skips invalid entries", () => {
    const yaml = [
      "# comment",
      '- label: "This is vague and out of the blue and I didn\'t understand it. Write better."',
      "- label: Drop this",
      "- label: Missing overview",
      '  instruction: "Provide a narrative overview: why and how."',
      "- Clarify this",
      "- instruction: missing label",
      "- label: [not-a-scalar]",
    ].join("\n");

    expect(parseCommentPresetsYaml(yaml)).toEqual([
      { label: "This is vague and out of the blue and I didn't understand it. Write better." },
      { label: "Drop this" },
      { label: "Missing overview", instruction: "Provide a narrative overview: why and how." },
      { label: "Clarify this" },
    ]);
  });

  test("returns [] on invalid yaml or missing file", () => {
    expect(parseCommentPresetsYaml("- label: [unclosed\n")).toEqual([]);
    expect(loadCommentPresetsFromEnv({})).toEqual([]);
    expect(loadCommentPresetsFromEnv({ PLANNOTATOR_PRESETS_FILE: "/nonexistent/presets.yaml" })).toEqual([]);
  });

  test("loads presets from PLANNOTATOR_PRESETS_FILE", () => {
    const dir = mkdtempSync(join(tmpdir(), "plannotator-presets-"));
    try {
      const file = join(dir, "presets.yaml");
      writeFileSync(file, "- label: First\n- label: Second\n  instruction: Do the second thing.\n", "utf8");
      expect(loadCommentPresetsFromEnv({ PLANNOTATOR_PRESETS_FILE: file })).toEqual([
        { label: "First" },
        { label: "Second", instruction: "Do the second thing." },
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
