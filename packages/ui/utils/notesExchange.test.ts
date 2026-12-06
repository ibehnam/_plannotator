import { describe, expect, test } from 'bun:test';
import { AnnotationType, type Annotation, type CodeAnnotation, type ImageAttachment } from '../types';
import { exportAnnotations } from './parser';
import {
  mergeImportedAnnotations,
  notesExportFilename,
  parseImportedNotes,
  serializeNotesJson,
} from './notesExchange';

describe('notesExchange', () => {
  const sampleAnnotations: Annotation[] = [
    {
      id: 'ann-1',
      blockId: 'block-2',
      startOffset: 4,
      endOffset: 10,
      type: AnnotationType.COMMENT,
      originalText: 'alters',
      text: 'Clarify the mechanism here.',
      createdA: 1700000001000,
      htmlTextPosition: {
        anchor: { selector: '#p9-88', tagName: 'span', text: 'alters ' },
        start: 0,
        end: 6,
      },
      mentions: ['internal-host-id'],
    },
    {
      id: 'ann-2',
      blockId: '',
      startOffset: 0,
      endOffset: 0,
      type: AnnotationType.DELETION,
      originalText: 'redundant sentence\n---\nwith rule inside',
      createdA: 1700000002000,
    },
    {
      id: 'ann-3',
      blockId: '',
      startOffset: 0,
      endOffset: 0,
      type: AnnotationType.COMMENT,
      originalText: 'vague claim',
      text: 'Needs evidence',
      isQuickLabel: true,
      quickLabelTip: 'Cite Table 2.',
      createdA: 1700000003000,
    },
    {
      id: 'ann-4',
      blockId: '',
      startOffset: 0,
      endOffset: 0,
      type: AnnotationType.GLOBAL_COMMENT,
      originalText: '',
      text: 'Strong intro overall.\nCheck section 4 wording.',
      createdA: 1700000004000,
    },
  ];

  const sampleGlobal: ImageAttachment[] = [{ name: 'figure-1', path: '/tmp/fig1.png' }];
  const sampleCode: CodeAnnotation[] = [
    {
      id: 'code-1',
      type: 'comment',
      filePath: 'src/model.py',
      lineStart: 10,
      lineEnd: 12,
      side: 'new',
      originalCode: 'x = 1',
      text: 'Use constant',
      createdAt: 1700000005000,
    },
  ];

  test('round-trips lossless JSON bundle with anchors, attachments, and code notes while stripping host mentions', () => {
    const json = serializeNotesJson({
      annotations: sampleAnnotations,
      globalAttachments: sampleGlobal,
      codeAnnotations: sampleCode,
      documentName: 'main.pdf',
      exportedAt: '2026-12-06T22:00:00.000Z',
    });

    expect(json).not.toContain('internal-host-id');
    const parsed = parseImportedNotes(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.format).toBe('json');
    expect(parsed.documentName).toBe('main.pdf');
    expect(parsed.annotations).toHaveLength(4);
    expect(parsed.annotations[0].htmlTextPosition).toEqual({
      anchor: { selector: '#p9-88', tagName: 'span', text: 'alters ' },
      start: 0,
      end: 6,
    });
    expect(parsed.annotations[0].blockId).toBe('block-2');
    expect(parsed.annotations[0].startOffset).toBe(4);
    expect(parsed.annotations[2].isQuickLabel).toBe(true);
    expect(parsed.annotations[2].quickLabelTip).toBe('Cite Table 2.');
    expect(parsed.globalAttachments).toEqual(sampleGlobal);
    expect(parsed.codeAnnotations).toEqual(sampleCode);
  });

  test('imports raw Plannotator draft JSON and bare Annotation[] arrays', () => {
    const draftPayload = JSON.stringify({ annotations: [sampleAnnotations[0]], globalAttachments: [], ts: 123 });
    const fromDraft = parseImportedNotes(draftPayload);
    expect(fromDraft.ok).toBe(true);
    if (fromDraft.ok) expect(fromDraft.annotations).toHaveLength(1);

    const bareArray = JSON.stringify([sampleAnnotations[0], sampleAnnotations[3]]);
    const fromArray = parseImportedNotes(bareArray);
    expect(fromArray.ok).toBe(true);
    if (fromArray.ok) expect(fromArray.annotations).toHaveLength(2);
  });

  test('parses exported Markdown notes back into annotations including PDF selection positions, deletions, quick labels, and globals', () => {
    const md = exportAnnotations([], sampleAnnotations, sampleGlobal, 'File Feedback', 'file');
    const parsed = parseImportedNotes(md);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.format).toBe('markdown');
    expect(parsed.globalAttachments).toEqual(sampleGlobal);
    expect(parsed.annotations).toHaveLength(4);

    const alters = parsed.annotations.find((a) => a.originalText === 'alters');
    expect(alters?.type).toBe(AnnotationType.COMMENT);
    expect(alters?.text).toBe('Clarify the mechanism here.');
    expect(alters?.htmlTextPosition).toEqual({
      anchor: { selector: '#p9-88', tagName: 'span' },
      start: 0,
      end: 6,
    });

    const del = parsed.annotations.find((a) => a.type === AnnotationType.DELETION);
    expect(del?.originalText).toBe('redundant sentence\n---\nwith rule inside');

    const label = parsed.annotations.find((a) => a.isQuickLabel);
    expect(label?.text).toBe('Needs evidence');
    expect(label?.quickLabelTip).toBe('Cite Table 2.');
    expect(label?.originalText).toBe('vague claim');

    const global = parsed.annotations.find((a) => a.type === AnnotationType.GLOBAL_COMMENT);
    expect(global?.text).toBe('Strong intro overall.\nCheck section 4 wording.');
  });

  test('merge deduplicates identical notes and remaps colliding IDs while preserving reply links; replace swaps all notes', () => {
    const existing: Annotation[] = [sampleAnnotations[0]];
    const incoming: Annotation[] = [
      sampleAnnotations[0], // duplicate
      {
        ...sampleAnnotations[3],
        id: 'ann-1', // collides with existing id, different content
      },
      {
        id: 'reply-1',
        blockId: '',
        startOffset: 0,
        endOffset: 0,
        type: AnnotationType.COMMENT,
        originalText: '',
        text: 'Follow-up note',
        createdA: 1700000009000,
        inReplyTo: 'ann-1',
      },
    ];

    const merged = mergeImportedAnnotations(existing, incoming, 'merge');
    expect(merged.skippedDuplicates).toBe(1);
    expect(merged.added).toHaveLength(2);
    expect(merged.next).toHaveLength(3);
    expect(merged.added[0].id).not.toBe('ann-1');
    expect(merged.added[1].inReplyTo).toBe(merged.added[0].id);

    const replaced = mergeImportedAnnotations(existing, [sampleAnnotations[3]], 'replace');
    expect(replaced.next).toHaveLength(1);
    expect(replaced.next[0].type).toBe(AnnotationType.GLOBAL_COMMENT);
  });

  test('rejects empty or invalid payloads cleanly and formats filenames', () => {
    expect(parseImportedNotes('').ok).toBe(false);
    expect(parseImportedNotes('{not-json').ok).toBe(false);
    expect(parseImportedNotes('{"foo": 1}').ok).toBe(false);
    expect(parseImportedNotes('Just some random prose').ok).toBe(false);
    expect(notesExportFilename('/tmp/paper/main.pdf', 'json')).toBe('main-annotations.json');
    expect(notesExportFilename('notes.md', 'md')).toBe('notes-annotations.md');
    expect(notesExportFilename(undefined, 'json')).toBe('annotations.json');
  });
});
