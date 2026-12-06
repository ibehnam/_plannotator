/**
 * Lossless JSON and human-editable Markdown export/import for Plannotator notes.
 *
 * - `serializeNotesJson`: writes a pretty-printed `plannotator-notes` v1 JSON bundle
 *   preserving every annotation anchor (HTML/PDF text positions, element anchors,
 *   Markdown offsets, replies, quick labels, deletions, attachments, and code notes)
 *   for exact save-and-resume round trips.
 * - `parseImportedNotes`: auto-detects and parses either JSON (our bundle, a server
 *   draft payload, or a bare Annotation[]) or Plannotator's Markdown export format
 *   (`exportAnnotations`), so previously exported or hand-edited `.md` notes import too.
 * - `mergeImportedAnnotations`: merges (with deduplication and reply-id preservation)
 *   or replaces existing annotations cleanly.
 */

import {
  parseHtmlElementAnchor,
  parseHtmlTextPosition,
} from '@plannotator/core/html-anchor';
import {
  AnnotationType,
  type Annotation,
  type AnnotationTextMeta,
  type CodeAnnotation,
  type HtmlAnnotationTarget,
  type ImageAttachment,
} from '../types';

export const NOTES_EXPORT_FORMAT = 'plannotator-notes';
export const NOTES_EXPORT_VERSION = 1;

export type NotesImportMode = 'merge' | 'replace';
export type NotesImportFormat = 'json' | 'markdown';

export interface ExportedNotesBundle {
  format: typeof NOTES_EXPORT_FORMAT;
  version: typeof NOTES_EXPORT_VERSION;
  exportedAt: string;
  document?: string;
  annotations: Annotation[];
  globalAttachments?: ImageAttachment[];
  codeAnnotations?: CodeAnnotation[];
}

export type ParsedNotesResult =
  | {
      ok: true;
      format: NotesImportFormat;
      documentName?: string;
      annotations: Annotation[];
      globalAttachments: ImageAttachment[];
      codeAnnotations: CodeAnnotation[];
      skippedCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export interface NotesImportOutcome {
  success: boolean;
  format?: NotesImportFormat;
  importedCount: number;
  importedAttachments?: number;
  importedCodeAnnotations?: number;
  skippedDuplicates: number;
  mode: NotesImportMode;
  documentName?: string;
  error?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

let idSeq = 0;
function makeImportedId(prefix = 'imp'): string {
  idSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSeq.toString(36)}`;
}

/** Build a clean download filename from a document name, e.g. `main-annotations.json`. */
export function notesExportFilename(documentName: string | undefined, ext: 'json' | 'md'): string {
  const raw = (documentName ?? '').trim().split(/[\\/]/).pop() ?? '';
  const stem = raw.replace(/\.(html|htm|md|markdown|pdf|txt)$/i, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return stem ? `${stem}-annotations.${ext}` : `annotations.${ext}`;
}

/** Strip host-only fields (such as `mentions`) before exporting. */
function cleanAnnotationForExport(ann: Annotation): Annotation {
  const copy: Annotation = { ...ann };
  delete copy.mentions;
  return copy;
}

/** Serialize current session notes as a pretty-printed, lossless JSON bundle. */
export function serializeNotesJson(input: {
  annotations: readonly Annotation[];
  globalAttachments?: readonly ImageAttachment[];
  codeAnnotations?: readonly CodeAnnotation[];
  documentName?: string;
  exportedAt?: string;
}): string {
  const bundle: ExportedNotesBundle = {
    format: NOTES_EXPORT_FORMAT,
    version: NOTES_EXPORT_VERSION,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    ...(input.documentName?.trim() ? { document: input.documentName.trim() } : {}),
    annotations: input.annotations.map(cleanAnnotationForExport),
    ...(input.globalAttachments && input.globalAttachments.length > 0
      ? { globalAttachments: input.globalAttachments.map((g) => ({ ...g })) }
      : {}),
    ...(input.codeAnnotations && input.codeAnnotations.length > 0
      ? { codeAnnotations: input.codeAnnotations.map((c) => ({ ...c })) }
      : {}),
  };
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

function parseImageAttachment(value: unknown): ImageAttachment | null {
  if (!isRecord(value)) return null;
  if (typeof value.path !== 'string' || !value.path.trim()) return null;
  if (typeof value.name !== 'string' || !value.name.trim()) return null;
  const out: ImageAttachment = { path: value.path, name: value.name };
  if (value.kind === 'file') out.kind = 'file';
  return out;
}

function parseTextMeta(value: unknown): AnnotationTextMeta | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.parentTagName === 'string' &&
    typeof value.parentIndex === 'number' &&
    Number.isFinite(value.parentIndex) &&
    typeof value.textOffset === 'number' &&
    Number.isFinite(value.textOffset)
  ) {
    return {
      parentTagName: value.parentTagName,
      parentIndex: Math.floor(value.parentIndex),
      textOffset: Math.floor(value.textOffset),
    };
  }
  return undefined;
}

function parseAdditionalTargets(value: unknown): HtmlAnnotationTarget[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const targets: HtmlAnnotationTarget[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const anchor = item.anchor !== undefined ? parseHtmlElementAnchor(item.anchor) ?? undefined : undefined;
    const text = typeof item.text === 'string' ? item.text : '';
    if (!anchor && !text) continue;
    targets.push({
      text,
      ...(anchor ? { anchor } : {}),
      ...(typeof item.label === 'string' ? { label: item.label } : {}),
      ...(isRecord(item.context) ? { context: item.context as unknown as HtmlAnnotationTarget['context'] } : {}),
    });
  }
  return targets.length > 0 ? targets : undefined;
}

function parseCodeAnnotation(value: unknown): CodeAnnotation | null {
  if (!isRecord(value)) return null;
  if (typeof value.filePath !== 'string' || !value.filePath.trim()) return null;
  if (typeof value.lineStart !== 'number' || !Number.isFinite(value.lineStart)) return null;
  if (typeof value.lineEnd !== 'number' || !Number.isFinite(value.lineEnd)) return null;
  const images = Array.isArray(value.images)
    ? value.images.map(parseImageAttachment).filter((x): x is ImageAttachment => x !== null)
    : undefined;
  const type =
    value.type === 'suggestion' || value.type === 'concern' ? value.type : 'comment';
  const side = value.side === 'old' ? 'old' : 'new';
  const scope =
    value.scope === 'line' || value.scope === 'file' || value.scope === 'general'
      ? value.scope
      : undefined;
  return {
    id: typeof value.id === 'string' && value.id.trim() ? value.id : makeImportedId('code'),
    type,
    ...(scope ? { scope } : {}),
    filePath: value.filePath,
    lineStart: Math.max(1, Math.floor(value.lineStart)),
    lineEnd: Math.max(1, Math.floor(value.lineEnd)),
    side,
    ...(typeof value.originalCode === 'string' ? { originalCode: value.originalCode } : {}),
    ...(typeof value.suggestedCode === 'string' ? { suggestedCode: value.suggestedCode } : {}),
    ...(typeof value.text === 'string' ? { text: value.text } : {}),
    createdAt: typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) ? value.createdAt : Date.now(),
    ...(typeof value.author === 'string' ? { author: value.author } : {}),
    ...(typeof value.source === 'string' ? { source: value.source } : {}),
    ...(images && images.length > 0 ? { images } : {}),
  };
}

function sanitizeJsonAnnotation(value: unknown): Annotation | null {
  if (!isRecord(value)) return null;
  const rawType = value.type;
  if (
    rawType !== AnnotationType.COMMENT &&
    rawType !== AnnotationType.DELETION &&
    rawType !== AnnotationType.GLOBAL_COMMENT
  ) {
    return null;
  }
  const originalText = typeof value.originalText === 'string' ? value.originalText : '';
  const text = typeof value.text === 'string' ? value.text : undefined;
  const htmlAnchor = value.htmlAnchor !== undefined ? parseHtmlElementAnchor(value.htmlAnchor) ?? undefined : undefined;
  const htmlTextPosition =
    value.htmlTextPosition !== undefined ? parseHtmlTextPosition(value.htmlTextPosition) ?? undefined : undefined;
  const htmlAdditionalTargets = parseAdditionalTargets(value.htmlAdditionalTargets);
  const images = Array.isArray(value.images)
    ? value.images.map(parseImageAttachment).filter((x): x is ImageAttachment => x !== null)
    : undefined;

  // Reject completely empty entries with no text, quote, anchor, or attachments.
  if (
    rawType === AnnotationType.GLOBAL_COMMENT &&
    !(text && text.trim()) &&
    !(images && images.length > 0)
  ) {
    return null;
  }
  if (
    rawType !== AnnotationType.GLOBAL_COMMENT &&
    !originalText.trim() &&
    !(text && text.trim()) &&
    !htmlAnchor &&
    !(images && images.length > 0)
  ) {
    return null;
  }

  const startMeta = parseTextMeta(value.startMeta);
  const endMeta = parseTextMeta(value.endMeta);

  const ann: Annotation = {
    id: typeof value.id === 'string' && value.id.trim() ? value.id : makeImportedId('ann'),
    blockId: typeof value.blockId === 'string' ? value.blockId : '',
    startOffset:
      typeof value.startOffset === 'number' && Number.isFinite(value.startOffset) && value.startOffset >= 0
        ? Math.floor(value.startOffset)
        : 0,
    endOffset:
      typeof value.endOffset === 'number' && Number.isFinite(value.endOffset) && value.endOffset >= 0
        ? Math.floor(value.endOffset)
        : 0,
    type: rawType,
    originalText,
    createdA:
      typeof value.createdA === 'number' && Number.isFinite(value.createdA) ? value.createdA : Date.now(),
    ...(text !== undefined ? { text } : {}),
    ...(typeof value.author === 'string' ? { author: value.author } : {}),
    ...(typeof value.source === 'string' ? { source: value.source } : {}),
    ...(images && images.length > 0 ? { images } : {}),
    ...(value.isQuickLabel === true ? { isQuickLabel: true } : {}),
    ...(typeof value.quickLabelTip === 'string' ? { quickLabelTip: value.quickLabelTip } : {}),
    ...(typeof value.pageUrl === 'string' ? { pageUrl: value.pageUrl } : {}),
    ...(typeof value.inReplyTo === 'string' && value.inReplyTo.trim() ? { inReplyTo: value.inReplyTo } : {}),
    ...(htmlAnchor ? { htmlAnchor } : {}),
    ...(htmlAdditionalTargets ? { htmlAdditionalTargets } : {}),
    ...(htmlTextPosition ? { htmlTextPosition } : {}),
    ...(startMeta ? { startMeta } : {}),
    ...(endMeta ? { endMeta } : {}),
    ...(isRecord(value.elementContext) ? { elementContext: value.elementContext as unknown as Annotation['elementContext'] } : {}),
    ...(isRecord(value.diagramAnchor) ? { diagramAnchor: value.diagramAnchor as unknown as Annotation['diagramAnchor'] } : {}),
    ...(isRecord(value.htmlBlockAnchor) ? { htmlBlockAnchor: value.htmlBlockAnchor as unknown as Annotation['htmlBlockAnchor'] } : {}),
    ...(isRecord(value.imageRegion) ? { imageRegion: value.imageRegion as unknown as Annotation['imageRegion'] } : {}),
    ...(isRecord(value.questionAnswer) ? { questionAnswer: value.questionAnswer as unknown as Annotation['questionAnswer'] } : {}),
    ...(isRecord(value.artifact) ? { artifact: value.artifact as unknown as Annotation['artifact'] } : {}),
    ...(value.diffContext === 'added' || value.diffContext === 'removed' || value.diffContext === 'modified'
      ? { diffContext: value.diffContext }
      : {}),
    ...(typeof value.prUrl === 'string' ? { prUrl: value.prUrl } : {}),
    ...(Array.isArray(value.mathTargets) ? { mathTargets: value.mathTargets as Annotation['mathTargets'] } : {}),
  };
  return ann;
}

function parseJsonNotes(raw: string): ParsedNotesResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : 'could not parse'}`,
    };
  }

  let rawAnnotations: unknown[];
  let rawGlobal: unknown[] = [];
  let rawCode: unknown[] = [];
  let documentName: string | undefined;

  if (Array.isArray(parsed)) {
    rawAnnotations = parsed;
  } else if (isRecord(parsed) && Array.isArray(parsed.annotations)) {
    rawAnnotations = parsed.annotations;
    if (Array.isArray(parsed.globalAttachments)) rawGlobal = parsed.globalAttachments;
    if (Array.isArray(parsed.codeAnnotations)) rawCode = parsed.codeAnnotations;
    if (typeof parsed.document === 'string' && parsed.document.trim()) {
      documentName = parsed.document.trim();
    }
  } else {
    return {
      ok: false,
      error: 'JSON file does not contain a Plannotator notes bundle (`annotations` array missing).',
    };
  }

  const annotations: Annotation[] = [];
  let skippedCount = 0;
  for (const entry of rawAnnotations) {
    const clean = sanitizeJsonAnnotation(entry);
    if (clean) annotations.push(clean);
    else skippedCount += 1;
  }

  const globalAttachments = rawGlobal
    .map(parseImageAttachment)
    .filter((x): x is ImageAttachment => x !== null);
  const codeAnnotations = rawCode
    .map(parseCodeAnnotation)
    .filter((x): x is CodeAnnotation => x !== null);

  if (annotations.length === 0 && globalAttachments.length === 0 && codeAnnotations.length === 0) {
    return { ok: false, error: 'No valid annotations found in JSON file.' };
  }

  return {
    ok: true,
    format: 'json',
    documentName,
    annotations,
    globalAttachments,
    codeAnnotations,
    skippedCount,
  };
}

/** Walk Markdown lines tracking whether each line sits inside a fenced code block. */
function walkMarkdownLines(text: string): Array<{ start: number; line: string; inside: boolean }> {
  const lines = text.split(/(?<=\n)/);
  const out: Array<{ start: number; line: string; inside: boolean }> = [];
  let fence = '';
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const bare = line.replace(/\r?\n$/, '');
    const nextBare = (lines[i + 1] ?? '').replace(/\r?\n$/, '');
    let inside = true;
    if (bare === '```' && nextBare.startsWith("> I don't want this in the ")) {
      fence = '';
    } else if (fence) {
      if (bare.startsWith(fence) && bare.replace(/`/g, '') === '') fence = '';
    } else {
      const m = /^(`{3,})/.exec(bare);
      if (m) fence = m[1];
      else inside = false;
    }
    out.push({ start: offset, line, inside });
    offset += line.length;
  }
  return out;
}

const CONTEXT_PREFIXES = [
  '- **',
  '**Also applies to',
  '**Replies:**',
  '````',
  '**Attached images:**',
  '**Attached files:**',
  '**Skills referenced:**',
];

function extractQuotedComment(text: string): string {
  const lines = text.split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    if (CONTEXT_PREFIXES.some((prefix) => line.startsWith(prefix))) break;
    if (/^#{2,4} /.test(line)) break;
    if (line.startsWith('> ')) {
      kept.push(line.slice(2));
    } else if (line === '>') {
      kept.push('');
    } else {
      kept.push(line);
    }
  }
  return kept.join('\n').trim();
}

function parseAttachmentsFromChunk(chunk: string): ImageAttachment[] {
  const images: ImageAttachment[] = [];
  const lines = chunk.split('\n');
  let section: 'image' | 'file' | null = null;
  for (const line of lines) {
    if (line.startsWith('**Attached images:**')) {
      section = 'image';
      continue;
    }
    if (line.startsWith('**Attached files:**')) {
      section = 'file';
      continue;
    }
    if (section) {
      const m = /^- \[([^\]]+)\] `([^`]+)`/.exec(line.trim());
      if (m) {
        images.push(section === 'file' ? { name: m[1], path: m[2], kind: 'file' } : { name: m[1], path: m[2] });
      } else if (line.trim() !== '') {
        section = null;
      }
    }
  }
  return images;
}

function parseRepliesFromChunk(chunk: string, parent: Annotation, baseTs: number): Annotation[] {
  const marker = '**Replies:**\n';
  const idx = chunk.indexOf(marker);
  if (idx < 0) return [];
  const block = chunk.slice(idx + marker.length);
  const replies: Annotation[] = [];
  const lines = block.split('\n');
  let cur: { author?: string; textLines: string[] } | null = null;

  const flush = () => {
    if (!cur) return;
    const text = cur.textLines.join('\n').trim();
    if (!text) return;
    replies.push({
      id: makeImportedId('md-reply'),
      blockId: parent.blockId,
      startOffset: parent.startOffset,
      endOffset: parent.endOffset,
      type: AnnotationType.COMMENT,
      originalText: parent.originalText,
      text,
      createdA: baseTs + replies.length + 1,
      inReplyTo: parent.id,
      ...(cur.author && cur.author !== 'reply' ? { author: cur.author } : {}),
    });
  };

  for (const line of lines) {
    const m = /^\s*- \*\*Reply \(([^)]+)\):\*\*\s*(.*)$/.exec(line);
    if (m) {
      flush();
      cur = { author: m[1].trim(), textLines: [m[2]] };
    } else if (cur && (/^\s{2,}\S/.test(line) || line.trim() === '')) {
      if (line.trim().startsWith('- [')) continue;
      cur.textLines.push(line.trim());
    } else if (cur) {
      break;
    }
  }
  flush();
  return replies;
}

/**
 * Parse Plannotator's exported Markdown feedback (`annotations.md`) back into
 * Annotations + Reference Images so users can re-import previously exported or
 * hand-edited Markdown notes.
 */
function parseMarkdownNotes(raw: string): ParsedNotesResult {
  const normalized = raw.replace(/\r\n?/g, '\n');
  const walked = walkMarkdownLines(normalized);

  // Stop the primary document section at the first top-level `---` outside code fences
  // (before Label Summary / Linked Document Feedback / Code File Feedback).
  let mainEnd = normalized.length;
  for (const entry of walked) {
    const bare = entry.line.replace(/\n$/, '');
    if (!entry.inside && bare === '---') {
      mainEnd = entry.start;
      break;
    }
  }
  const mainBody = normalized.slice(0, mainEnd);

  // Extract ## Reference Images if present
  const globalAttachments: ImageAttachment[] = [];
  const refIdx = mainBody.search(/^#{2,3} Reference Images\s*$/m);
  if (refIdx >= 0) {
    const afterRef = mainBody.slice(refIdx);
    const refLines = afterRef.split('\n').slice(1);
    for (const line of refLines) {
      if (/^#{1,4} /.test(line)) break;
      const m = /^\d+\.\s+\[([^\]]+)\]\s+`([^`]+)`/.exec(line.trim());
      if (m) globalAttachments.push({ name: m[1], path: m[2] });
    }
  }

  // Locate numbered entries (`## 1. ...` or `### 1. ...`) outside code fences
  const mainWalked = walkMarkdownLines(mainBody);
  const entryStarts: Array<{ start: number; headerEnd: number; pageUrl?: string }> = [];
  let currentPageUrl: string | undefined;
  for (const entry of mainWalked) {
    if (entry.inside) continue;
    const bare = entry.line.replace(/\n$/, '');
    const pageMatch = /^#{2,3} Page:\s+(.+)$/.exec(bare);
    if (pageMatch) {
      currentPageUrl = pageMatch[1].trim();
      continue;
    }
    const itemMatch = /^#{2,4} \d+\.\s+/.exec(bare);
    if (itemMatch) {
      entryStarts.push({
        start: entry.start,
        headerEnd: entry.start + itemMatch[0].length,
        pageUrl: currentPageUrl,
      });
    }
  }

  const annotations: Annotation[] = [];
  const baseTs = Date.now();

  for (let i = 0; i < entryStarts.length; i++) {
    const { headerEnd, pageUrl } = entryStarts[i];
    const nextStart = i + 1 < entryStarts.length ? entryStarts[i + 1].start : mainBody.length;
    let chunk = mainBody.slice(headerEnd, nextStart).trim();
    if (!chunk) continue;

    // Strip optional `(line N)` / `(lines N–M)` or `[In diff content]` prefix
    chunk = chunk.replace(/^(?:\[In diff content\]\s+|\((?:line \d+|lines \d+[–-]\d+)\)\s+)/, '');

    const images = parseAttachmentsFromChunk(chunk);
    const selMatch = /^- \*\*selection\*\* `([^`]+)` chars (\d+)-(\d+)$/m.exec(chunk);
    const selectorMatch = /^- \*\*selector\*\* `([^`]+)`$/m.exec(chunk);
    const htmlOutlineMatch = /````html\n<([a-zA-Z][a-zA-Z0-9-]*)\b/.exec(chunk);
    const inferredTag = (selector: string): string => {
      if (htmlOutlineMatch) return htmlOutlineMatch[1].toLowerCase();
      if (/^#p\d+-\d+$/.test(selector)) return 'span';
      const tail = selector.trim().split(/[\s>+~]+/).pop() ?? '';
      const tagMatch = /^([a-zA-Z][a-zA-Z0-9-]*)(?:[.#:\[]|$)/.exec(tail);
      if (tagMatch) return tagMatch[1].toLowerCase();
      return 'span';
    };

    const htmlTextPosition = selMatch
      ? parseHtmlTextPosition({
          anchor: { selector: selMatch[1], tagName: inferredTag(selMatch[1]) },
          start: Number(selMatch[2]),
          end: Number(selMatch[3]),
        }) ?? undefined
      : undefined;

    const id = makeImportedId('md');
    let ann: Annotation | null = null;

    if (chunk.startsWith('Remove this')) {
      const rest = chunk.slice('Remove this'.length).trimStart();
      let deleted = '';
      if (rest.startsWith('```')) {
        const bodyAfterOpen = rest.replace(/^```[^\n]*\n?/, '');
        const closeIdx = bodyAfterOpen.search(/\n```\n> I don't want this in the |\n```(?:\n|$)/);
        deleted = closeIdx >= 0 ? bodyAfterOpen.slice(0, closeIdx) : bodyAfterOpen.replace(/```$/, '');
      }
      if (deleted) {
        ann = {
          id,
          blockId: '',
          startOffset: 0,
          endOffset: 0,
          type: AnnotationType.DELETION,
          originalText: deleted,
          createdA: baseTs + i * 10,
          ...(htmlTextPosition ? { htmlTextPosition } : {}),
          ...(images.length > 0 ? { images } : {}),
          ...(pageUrl ? { pageUrl } : {}),
        };
      }
    } else if (chunk.startsWith('General feedback about the ')) {
      const nl = chunk.indexOf('\n');
      const rest = nl >= 0 ? chunk.slice(nl + 1) : '';
      const comment = extractQuotedComment(rest);
      if (comment || images.length > 0) {
        ann = {
          id,
          blockId: '',
          startOffset: 0,
          endOffset: 0,
          type: AnnotationType.GLOBAL_COMMENT,
          originalText: '',
          text: comment,
          createdA: baseTs + i * 10,
          ...(images.length > 0 ? { images } : {}),
          ...(pageUrl ? { pageUrl } : {}),
        };
      }
    } else {
      let quickLabel: string | null = null;
      let rest = chunk;
      const labelMatch = /^\[([^\]\n]+)\]\s+/.exec(rest);
      if (labelMatch) {
        quickLabel = labelMatch[1].trim();
        rest = rest.slice(labelMatch[0].length);
      }

      if (rest.startsWith('Feedback on: "')) {
        const body = rest.slice('Feedback on: "'.length);
        // Closing quote is followed by `\n> ` or `\n` or end of string
        let endIdx = body.indexOf('"\n> ');
        let comment = '';
        let quote = '';
        if (endIdx >= 0) {
          quote = body.slice(0, endIdx);
          comment = extractQuotedComment(body.slice(endIdx + 2));
        } else {
          endIdx = body.indexOf('"\n');
          if (endIdx >= 0) {
            quote = body.slice(0, endIdx);
            const trailing = body.slice(endIdx + 2);
            if (trailing.startsWith('> ')) comment = extractQuotedComment(trailing);
          } else {
            quote = body.endsWith('"') ? body.slice(0, -1) : body;
          }
        }
        if (quote) {
          ann = {
            id,
            blockId: '',
            startOffset: 0,
            endOffset: 0,
            type: AnnotationType.COMMENT,
            originalText: quote,
            text: quickLabel ?? comment,
            ...(quickLabel ? { isQuickLabel: true, ...(comment ? { quickLabelTip: comment } : {}) } : {}),
            createdA: baseTs + i * 10,
            ...(htmlTextPosition ? { htmlTextPosition } : {}),
            ...(images.length > 0 ? { images } : {}),
            ...(pageUrl ? { pageUrl } : {}),
          };
        }
      } else {
        // Pinned element / image comment (`Comment on ...`)
        const nl = rest.indexOf('\n');
        const afterHeader = nl >= 0 ? rest.slice(nl + 1) : '';
        const quoteLine = /^- \*\*text\*\* "(.*)"$/m.exec(rest);
        const originalText = quoteLine ? quoteLine[1] : '';
        const comment = extractQuotedComment(afterHeader);
        const htmlAnchor = selectorMatch
          ? parseHtmlElementAnchor({
              selector: selectorMatch[1],
              tagName: inferredTag(selectorMatch[1]),
              ...(originalText ? { text: originalText } : {}),
            }) ?? undefined
          : undefined;
        if (originalText || comment || htmlAnchor || images.length > 0) {
          ann = {
            id,
            blockId: '',
            startOffset: 0,
            endOffset: 0,
            type: AnnotationType.COMMENT,
            originalText,
            text: quickLabel ?? comment,
            ...(quickLabel ? { isQuickLabel: true, ...(comment ? { quickLabelTip: comment } : {}) } : {}),
            createdA: baseTs + i * 10,
            ...(htmlAnchor ? { htmlAnchor } : {}),
            ...(htmlTextPosition ? { htmlTextPosition } : {}),
            ...(images.length > 0 ? { images } : {}),
            ...(pageUrl ? { pageUrl } : {}),
          };
        }
      }
    }

    if (ann) {
      annotations.push(ann);
      const replies = parseRepliesFromChunk(chunk, ann, baseTs + i * 10);
      annotations.push(...replies);
    }
  }

  if (annotations.length === 0 && globalAttachments.length === 0) {
    return {
      ok: false,
      error: 'No Plannotator annotations found. Upload an exported `.json` or `.md` notes file.',
    };
  }

  return {
    ok: true,
    format: 'markdown',
    annotations,
    globalAttachments,
    codeAnnotations: [],
    skippedCount: 0,
  };
}

/** Auto-detect and parse either a Plannotator JSON bundle or exported Markdown notes. */
export function parseImportedNotes(raw: string): ParsedNotesResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'The imported notes content is empty.' };
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseJsonNotes(trimmed);
  }
  return parseMarkdownNotes(raw);
}

function annotationSignature(ann: Annotation): string {
  const pos = ann.htmlTextPosition
    ? `${ann.htmlTextPosition.anchor.selector}:${ann.htmlTextPosition.start}-${ann.htmlTextPosition.end}`
    : '';
  const anchor = ann.htmlAnchor?.selector ?? '';
  return JSON.stringify([
    ann.type,
    ann.originalText,
    ann.text ?? '',
    ann.isQuickLabel === true,
    pos,
    anchor,
    ann.pageUrl ?? '',
  ]);
}

/**
 * Merge or replace annotations, guaranteeing unique IDs and preserving `inReplyTo`
 * parent links when IDs are regenerated to avoid collisions.
 */
export function mergeImportedAnnotations(
  existing: readonly Annotation[],
  incoming: readonly Annotation[],
  mode: NotesImportMode,
): { next: Annotation[]; added: Annotation[]; skippedDuplicates: number } {
  if (mode === 'replace') {
    const usedIds = new Set<string>();
    const remap = new Map<string, string>();
    const cloned = incoming.map((ann) => {
      let id = ann.id || makeImportedId('ann');
      if (usedIds.has(id)) {
        const nextId = makeImportedId('ann');
        remap.set(ann.id, nextId);
        id = nextId;
      }
      usedIds.add(id);
      return { ...ann, id };
    });
    const next = cloned.map((ann) =>
      ann.inReplyTo && remap.has(ann.inReplyTo) ? { ...ann, inReplyTo: remap.get(ann.inReplyTo) } : ann,
    );
    return { next, added: next, skippedDuplicates: 0 };
  }

  const existingIds = new Set(existing.map((a) => a.id));
  const existingSigs = new Set(existing.map(annotationSignature));
  const remap = new Map<string, string>();
  const added: Annotation[] = [];
  let skippedDuplicates = 0;

  for (const ann of incoming) {
    const sig = annotationSignature(ann);
    if (existingSigs.has(sig)) {
      skippedDuplicates += 1;
      continue;
    }
    existingSigs.add(sig);
    let id = ann.id || makeImportedId('ann');
    if (existingIds.has(id)) {
      const nextId = makeImportedId('ann');
      remap.set(ann.id, nextId);
      id = nextId;
    }
    existingIds.add(id);
    added.push({ ...ann, id });
  }

  const fixedAdded = added.map((ann) =>
    ann.inReplyTo && remap.has(ann.inReplyTo) ? { ...ann, inReplyTo: remap.get(ann.inReplyTo) } : ann,
  );
  return {
    next: [...existing, ...fixedAdded],
    added: fixedAdded,
    skippedDuplicates,
  };
}
