/**
 * Import Modal for loading saved notes (.json / .md) or teammate annotations from a share URL.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import type { ImportResult } from '../hooks/useSharing';
import {
  parseImportedNotes,
  type NotesImportMode,
  type NotesImportOutcome,
} from '../utils/notesExchange';

type ImportTab = 'notes' | 'share';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (url: string) => Promise<ImportResult>;
  shareBaseUrl?: string;
  /** Whether share-link import is available for the current session. */
  sharingEnabled?: boolean;
  /** Import exported JSON or Markdown notes directly into the current review. */
  onImportNotes?: (raw: string, mode: NotesImportMode) => NotesImportOutcome;
  /** Current number of annotations (used to label Merge vs Replace). */
  existingAnnotationCount?: number;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  shareBaseUrl,
  sharingEnabled = true,
  onImportNotes,
  existingAnnotationCount = 0,
}) => {
  const canImportNotes = !!onImportNotes;
  const defaultTab: ImportTab = canImportNotes ? 'notes' : 'share';
  const [activeTab, setActiveTab] = useState<ImportTab>(defaultTab);

  // Share-URL state
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [shareResult, setShareResult] = useState<ImportResult | null>(null);

  // File / pasted notes state
  const [notesRaw, setNotesRaw] = useState('');
  const [fileName, setFileName] = useState('');
  const [importMode, setImportMode] = useState<NotesImportMode>('merge');
  const [notesResult, setNotesResult] = useState<NotesImportOutcome | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(canImportNotes ? 'notes' : 'share');
    }
  }, [isOpen, canImportNotes]);

  const resetState = () => {
    if (autoCloseTimer.current) {
      clearTimeout(autoCloseTimer.current);
      autoCloseTimer.current = null;
    }
    setUrl('');
    setShareResult(null);
    setNotesRaw('');
    setFileName('');
    setNotesResult(null);
    setImportMode('merge');
    setIsDragging(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const preview = useMemo(() => {
    if (!notesRaw.trim()) return null;
    return parseImportedNotes(notesRaw);
  }, [notesRaw]);

  if (!isOpen) return null;

  const handleShareImport = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setShareResult(null);
    const res = await onImport(url.trim());
    setShareResult(res);
    setLoading(false);
    if (res.success && res.count > 0) {
      autoCloseTimer.current = setTimeout(() => {
        autoCloseTimer.current = null;
        resetState();
        onClose();
      }, 1500);
    }
  };

  const loadFile = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setNotesResult(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNotesRaw(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    loadFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    loadFile(e.dataTransfer.files?.[0]);
  };

  const handleNotesImport = () => {
    if (!onImportNotes || !notesRaw.trim()) return;
    const res = onImportNotes(notesRaw, importMode);
    setNotesResult(res);
    const totalImported =
      res.importedCount + (res.importedAttachments ?? 0) + (res.importedCodeAnnotations ?? 0);
    if (res.success && totalImported > 0) {
      autoCloseTimer.current = setTimeout(() => {
        autoCloseTimer.current = null;
        resetState();
        onClose();
      }, 1200);
    }
  };

  const handleShareKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleShareImport();
    }
  };

  const showTabs = canImportNotes && sharingEnabled;

  return (
    <div
      data-import-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
      onClick={handleClose}
    >
      <div
        className="bg-card border border-border rounded-xl w-full max-w-lg flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-sm">
              {canImportNotes ? 'Import Notes' : 'Import Teammate Review'}
            </h3>
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {showTabs && (
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeTab === 'notes'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Notes File (.json / .md)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('share')}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeTab === 'share'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Share Link
              </button>
            </div>
          )}

          {activeTab === 'notes' && canImportNotes ? (
            <div className="space-y-3">
              {/* File drop zone & chooser */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border border-dashed rounded-lg p-3 text-center transition-colors ${
                  isDragging ? 'border-primary bg-primary/10' : 'border-border bg-muted/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  data-import-file-input="true"
                  type="file"
                  accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground truncate">
                    {fileName ? `Loaded: ${fileName}` : 'Drop an exported .json or .md notes file here'}
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-background border border-border hover:bg-muted transition-colors shrink-0"
                  >
                    Choose File…
                  </button>
                </div>
              </div>

              {/* Paste textarea */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                  Or paste exported JSON / Markdown notes
                </label>
                <textarea
                  data-import-notes-input="true"
                  value={notesRaw}
                  onChange={(e) => {
                    setNotesRaw(e.target.value);
                    setNotesResult(null);
                  }}
                  placeholder="Paste contents of annotations.json or annotations.md..."
                  className="w-full h-32 bg-muted rounded-lg p-3 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-accent/50"
                />
              </div>

              {/* Live parse preview */}
              {preview && (
                <div
                  data-import-preview="true"
                  className={`rounded-lg px-3 py-2 text-xs ${
                    preview.ok
                      ? 'bg-muted text-foreground'
                      : 'bg-destructive/10 text-destructive'
                  }`}
                >
                  {preview.ok ? (
                    <span>
                      Detected <strong>{preview.format === 'json' ? 'JSON (lossless)' : 'Markdown'}</strong>:{' '}
                      {preview.annotations.length} annotation{preview.annotations.length !== 1 ? 's' : ''}
                      {preview.globalAttachments.length > 0
                        ? `, ${preview.globalAttachments.length} attachment${preview.globalAttachments.length !== 1 ? 's' : ''}`
                        : ''}
                      {preview.codeAnnotations.length > 0
                        ? `, ${preview.codeAnnotations.length} code note${preview.codeAnnotations.length !== 1 ? 's' : ''}`
                        : ''}
                      {preview.documentName ? ` (${preview.documentName})` : ''}.
                    </span>
                  ) : (
                    <span>{'error' in preview ? preview.error : 'Invalid notes content.'}</span>
                  )}
                </div>
              )}

              {/* Merge vs Replace mode when current document already has notes */}
              {existingAnnotationCount > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">When importing:</span>
                  <div className="flex gap-1 bg-muted rounded-md p-0.5">
                    <button
                      type="button"
                      data-import-mode="merge"
                      onClick={() => setImportMode('merge')}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                        importMode === 'merge'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Merge ({existingAnnotationCount} kept)
                    </button>
                    <button
                      type="button"
                      data-import-mode="replace"
                      onClick={() => setImportMode('replace')}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                        importMode === 'replace'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Replace all
                    </button>
                  </div>
                </div>
              )}

              {/* Import outcome */}
              {notesResult && (() => {
                const extraAttachments = notesResult.importedAttachments ?? 0;
                const extraCode = notesResult.importedCodeAnnotations ?? 0;
                const totalImported = notesResult.importedCount + extraAttachments + extraCode;
                return (
                <div
                  data-import-result="true"
                  className={`rounded-lg px-3 py-2 text-xs ${
                    notesResult.success && totalImported > 0
                      ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                      : notesResult.success && totalImported === 0
                      ? 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
                      : 'bg-destructive/10 text-destructive'
                  }`}
                >
                  {notesResult.success && totalImported > 0 && (
                    <span>
                      Imported{' '}
                      {notesResult.importedCount > 0
                        ? `${notesResult.importedCount} annotation${notesResult.importedCount !== 1 ? 's' : ''}`
                        : `${totalImported} item${totalImported !== 1 ? 's' : ''}`}
                      {notesResult.format ? ` (${notesResult.format.toUpperCase()})` : ''}
                      {notesResult.skippedDuplicates > 0
                        ? ` · ${notesResult.skippedDuplicates} duplicate${notesResult.skippedDuplicates !== 1 ? 's' : ''} skipped`
                        : ''}
                    </span>
                  )}
                  {notesResult.success && totalImported === 0 && (
                    <span>{notesResult.error || 'No new annotations to import (all already exist)'}</span>
                  )}
                  {!notesResult.success && (
                    <span>{notesResult.error || 'Failed to import notes'}</span>
                  )}
                </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-2">
                  Plannotator Share Link
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={handleShareKeyDown}
                  placeholder={`${shareBaseUrl || 'https://share.plannotator.ai'}/#...`}
                  className="w-full bg-muted rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-accent/50"
                  disabled={loading}
                  autoFocus
                />
              </div>

              <p className="text-xs text-muted-foreground">
                Paste a share link from a teammate to import their annotations into the current plan review.
              </p>

              {shareResult && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs ${
                    shareResult.success && shareResult.count > 0
                      ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                      : shareResult.success && shareResult.count === 0
                      ? 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
                      : 'bg-destructive/10 text-destructive'
                  }`}
                >
                  {shareResult.success && shareResult.count > 0 && (
                    <span>
                      Imported {shareResult.count} annotation{shareResult.count !== 1 ? 's' : ''} from &quot;{shareResult.planTitle}&quot;
                    </span>
                  )}
                  {shareResult.success && shareResult.count === 0 && (
                    <span>{shareResult.error || 'No new annotations to import (all already exist)'}</span>
                  )}
                  {!shareResult.success && (
                    <span>{shareResult.error || 'Failed to import'}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-muted hover:bg-muted/80 transition-colors"
          >
            Cancel
          </button>
          {activeTab === 'notes' && canImportNotes ? (
            <button
              type="button"
              data-import-submit="true"
              onClick={handleNotesImport}
              disabled={!preview || !preview.ok}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Import Notes
            </button>
          ) : (
            <button
              type="button"
              onClick={handleShareImport}
              disabled={!url.trim() || loading}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Importing...' : 'Import'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
