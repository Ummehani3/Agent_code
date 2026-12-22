import React, { useState } from 'react';
import { Check, Copy, Plus, StickyNote, Trash2, X } from 'lucide-react';
import type { WorkspaceNote } from '../types/agent.ts';

interface NotesDrawerProps {
  open: boolean;
  notes: WorkspaceNote[];
  onClose: () => void;
  onAddNote: (title: string, content: string, category: string) => void;
  onToggleComplete: (id: string) => void;
  onDeleteNote: (id: string) => void;
}

export function NotesDrawer({
  open,
  notes,
  onClose,
  onAddNote,
  onToggleComplete,
  onDeleteNote,
}: NotesDrawerProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    onAddNote(title.trim() || 'Quick Note', content.trim(), 'Personal');
    setTitle('');
    setContent('');
  };

  const handleCopy = async (note: WorkspaceNote) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.content}`);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard may be restricted
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 shrink-0">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">Saved Notes</h2>
            <span className="text-xs text-slate-400 tabular-nums">· {notes.length}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Manual quick add */}
        <form onSubmit={handleCreate} className="border-b border-slate-200 p-4 space-y-2.5 bg-slate-50/60 shrink-0">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New note title..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Details, checklist, or reminder..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none resize-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Note</span>
            </button>
          </div>
        </form>

        {/* Notes list */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 space-y-3">
          {notes.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700">No notes yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Ask your agent to save a summary, checklist, or reminder and it will appear here automatically.
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className="rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300"
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={note.completed}
                    onChange={() => onToggleComplete(note.id)}
                    aria-label={`Mark ${note.title} completed`}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold truncate ${
                          note.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {note.title}
                      </h3>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(note)}
                          aria-label={`Copy ${note.title}`}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        >
                          {copiedId === note.id ? (
                            <Check className="h-3.5 w-3.5 text-teal-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label={`Delete ${note.title}`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {note.content && (
                      <p
                        className={`mt-1.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                          note.completed ? 'text-slate-400' : 'text-slate-600'
                        }`}
                      >
                        {note.content}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                      <span>{note.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(note.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
