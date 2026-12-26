import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  FileText,
  Menu,
  Paperclip,
  SlidersHorizontal,
  Square,
  StickyNote,
  X,
} from 'lucide-react';
import { AgentModal } from './components/AgentModal.tsx';
import { MarkdownRenderer } from './components/MarkdownRenderer.tsx';
import { NotesDrawer } from './components/NotesDrawer.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TracePanel } from './components/TracePanel.tsx';
import { AVAILABLE_TOOLS, DEFAULT_AGENTS } from './data/defaultAgents.ts';
import type {
  AgentProfile,
  Attachment,
  ChatMessage,
  Conversation,
  SseAgentEvent,
  ThinkingMode,
  TraceStep,
  WorkspaceNote,
} from './types/agent.ts';

const STORAGE_KEYS = {
  agents: 'karya_agents_v1',
  conversations: 'karya_conversations_v1',
  notes: 'karya_notes_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [agents, setAgents] = useState<AgentProfile[]>(() => {
    const stored = loadJson<AgentProfile[] | null>(STORAGE_KEYS.agents, null);
    return Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_AGENTS;
  });

  const [activeAgentId, setActiveAgentId] = useState<string>(() => {
    const stored = loadJson<AgentProfile[] | null>(STORAGE_KEYS.agents, null);
    return stored?.[0]?.id ?? DEFAULT_AGENTS[0].id;
  });

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadJson<Conversation[]>(STORAGE_KEYS.conversations, [])
  );

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const [notes, setNotes] = useState<WorkspaceNote[]>(() =>
    loadJson<WorkspaceNote[]>(STORAGE_KEYS.notes, [])
  );

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [thinkingOverride, setThinkingOverride] = useState<ThinkingMode | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [agentModal, setAgentModal] = useState<{ open: boolean; mode: 'create' | 'edit' }>({
    open: false,
    mode: 'create',
  });
  const [noteToast, setNoteToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === activeAgentId) ?? agents[0] ?? DEFAULT_AGENTS[0],
    [agents, activeAgentId]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const currentThinkingMode: ThinkingMode = thinkingOverride ?? activeAgent.thinkingMode;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.agents, JSON.stringify(agents));
    } catch {
      // ignore storage quota errors
    }
  }, [agents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // ignore storage quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    } catch {
      // ignore storage quota errors
    }
  }, [notes]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, isRunning]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const showToast = (msg: string) => {
    setNoteToast(msg);
    setTimeout(() => setNoteToast(null), 3200);
  };

  const handleSelectAgent = (agentId: string) => {
    setActiveAgentId(agentId);
    setThinkingOverride(null);
    if (activeConversation && activeConversation.agentId !== agentId) {
      setActiveConversationId(null);
    }
  };

  const handleNewChat = () => {
    if (isRunning) {
      abortRef.current?.abort();
    }
    setActiveConversationId(null);
    setInput('');
    setAttachments([]);
    setAttachmentError('');
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSelectConversation = (conversationId: string) => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    if (isRunning) abortRef.current?.abort();
    setActiveConversationId(conversationId);
    setActiveAgentId(conv.agentId);
    setThinkingOverride(null);
  };

  const handleDeleteConversation = (conversationId: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
  };

  const handleSaveAgent = (saved: AgentProfile) => {
    setAgents((prev) => {
      const exists = prev.some((a) => a.id === saved.id);
      if (exists) return prev.map((a) => (a.id === saved.id ? saved : a));
      return [...prev, saved];
    });
    setActiveAgentId(saved.id);
    setThinkingOverride(null);
  };

  const handleDeleteAgent = (agentId: string) => {
    setAgents((prev) => {
      const next = prev.filter((a) => a.id !== agentId);
      if (next.length === 0) return DEFAULT_AGENTS;
      if (activeAgentId === agentId) {
        setActiveAgentId(next[0].id);
      }
      return next;
    });
  };

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError('');
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const MAX_BYTES = 8 * 1024 * 1024;
    const accepted: Attachment[] = [];

    for (const file of files.slice(0, 4)) {
      if (file.size > MAX_BYTES) {
        setAttachmentError(`"${file.name}" exceeds the 8 MB limit.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      }).catch(() => '');

      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) continue;
      accepted.push({
        id: createId('att'),
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        data: dataUrl.slice(commaIdx + 1),
        size: file.size,
      });
    }

    if (accepted.length > 0) {
      setAttachments((prev) => [...prev, ...accepted].slice(0, 4));
    }
    e.target.value = '';
  };

  const updateAssistantMessage = (
    convId: string,
    msgId: string,
    updater: (msg: ChatMessage) => ChatMessage
  ) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c;
        return {
          ...c,
          updatedAt: Date.now(),
          messages: c.messages.map((m) => (m.id === msgId ? updater(m) : m)),
        };
      })
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleSend = async (promptOverride?: string) => {
    const rawPrompt = (promptOverride ?? input).trim();
    if ((!rawPrompt && attachments.length === 0) || isRunning) return;

    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);
    setAttachmentError('');

    const userMsg: ChatMessage = {
      id: createId('msg-u'),
      role: 'user',
      content: rawPrompt,
      createdAt: Date.now(),
      attachments:
        currentAttachments.length > 0
          ? currentAttachments.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              size: a.size,
              previewUrl: a.mimeType.startsWith('image/')
                ? `data:${a.mimeType};base64,${a.data}`
                : undefined,
            }))
          : undefined,
    };

    const assistantMsgId = createId('msg-a');
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      trace: [],
      sources: [],
      isStreaming: true,
      statusText: 'Connecting to agent...',
    };

    let convId = activeConversationId;
    let historyForServer: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    if (!convId || !conversations.some((c) => c.id === convId)) {
      convId = createId('conv');
      const titleBase = rawPrompt || currentAttachments[0]?.name || 'New Chat';
      const newConv: Conversation = {
        id: convId,
        agentId: activeAgent.id,
        title: titleBase.length > 42 ? `${titleBase.slice(0, 42)}…` : titleBase,
        messages: [userMsg, assistantMsg],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      historyForServer = [{ role: 'user', content: rawPrompt || 'Analyze the attached file(s).' }];
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(convId);
    } else {
      const existing = conversations.find((c) => c.id === convId)!;
      historyForServer = [
        ...existing.messages
          .filter((m) => !m.error && (m.content.trim().length > 0 || m.role === 'user'))
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: rawPrompt || 'Analyze the attached file(s).' },
      ];
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, userMsg, assistantMsg],
              }
            : c
        )
      );
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);

    try {
      const response = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForServer,
          systemInstruction: activeAgent.systemInstruction,
          tools: activeAgent.tools,
          thinkingMode: currentThinkingMode,
          attachments: currentAttachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        const text = await response.text().catch(() => '');
        const looksLikeHtml =
          contentType.includes('text/html') || /^\s*<!doctype|^\s*<html/i.test(text);

        if (looksLikeHtml) {
          throw new Error(
            response.status === 404
              ? 'Agent API endpoint not found (404). Make sure your backend (/api/agent/run) is deployed on this host.'
              : `Server returned an unexpected HTML error page (HTTP ${response.status}).`
          );
        }

        let parsedMessage = '';
        if (text) {
          try {
            const json = JSON.parse(text) as { error?: string; message?: string };
            parsedMessage = json.error || json.message || '';
          } catch {
            parsedMessage = text.slice(0, 240);
          }
        }
        throw new Error(parsedMessage || `Server returned HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const dataLine = frame
            .split('\n')
            .find((line) => line.startsWith('data:'));
          if (!dataLine) continue;

          let evt: SseAgentEvent;
          try {
            evt = JSON.parse(dataLine.slice(5).trim()) as SseAgentEvent;
          } catch {
            continue;
          }

          if (evt.type === 'status' && evt.message) {
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              statusText: evt.message,
            }));
          } else if (evt.type === 'thought' || evt.type === 'search' || evt.type === 'url') {
            const newStep: TraceStep = {
              id: evt.stepId || createId('step'),
              kind: evt.type,
              label: evt.label || evt.type,
              detail: evt.detail,
              status: evt.status || 'done',
              timestamp: Date.now(),
            };
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              trace: [...(m.trace ?? []), newStep],
            }));
          } else if (evt.type === 'tool_call') {
            const newStep: TraceStep = {
              id: evt.stepId || createId('tool'),
              kind: 'tool_call',
              label: evt.label || 'Tool Call',
              detail: evt.detail,
              status: 'running',
              timestamp: Date.now(),
            };
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              trace: [...(m.trace ?? []), newStep],
            }));
          } else if (evt.type === 'tool_result') {
            updateAssistantMessage(convId, assistantMsgId, (m) => {
              const existingTrace = [...(m.trace ?? [])];
              const idx = existingTrace.findIndex((t) => t.id === evt.stepId);
              const updatedStep: TraceStep = {
                id: evt.stepId || createId('tool'),
                kind: 'tool_call',
                label: evt.label || 'Tool Result',
                detail: evt.detail,
                output: evt.output,
                status: evt.status || 'done',
                timestamp: Date.now(),
              };
              if (idx >= 0) existingTrace[idx] = updatedStep;
              else existingTrace.push(updatedStep);
              return { ...m, trace: existingTrace };
            });
          } else if (evt.type === 'sources' && evt.sources) {
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              sources: evt.sources,
            }));
          } else if (evt.type === 'note_created' && evt.note) {
            setNotes((prev) => [evt.note!, ...prev]);
            showToast(`Saved note: ${evt.note.title}`);
          } else if (evt.type === 'delta' && evt.text) {
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              content: m.content + evt.text,
              statusText: 'Writing response...',
            }));
          } else if (evt.type === 'error') {
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              error: evt.message || 'An error occurred.',
              isStreaming: false,
              statusText: undefined,
            }));
          } else if (evt.type === 'done') {
            updateAssistantMessage(convId, assistantMsgId, (m) => ({
              ...m,
              isStreaming: false,
              statusText: undefined,
            }));
          }
        }
      }

      // Ensure streaming flag cleared
      updateAssistantMessage(convId, assistantMsgId, (m) => ({
        ...m,
        isStreaming: false,
        statusText: undefined,
      }));
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        updateAssistantMessage(convId, assistantMsgId, (m) => ({
          ...m,
          isStreaming: false,
          statusText: undefined,
          content: m.content || 'Stopped.',
        }));
      } else {
        updateAssistantMessage(convId, assistantMsgId, (m) => ({
          ...m,
          isStreaming: false,
          statusText: undefined,
          error: err instanceof Error ? err.message : 'Unable to reach the agent server.',
        }));
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Clipboard may be restricted
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const enabledToolNames = useMemo(
    () =>
      activeAgent.tools
        .map((id) => AVAILABLE_TOOLS.find((t) => t.id === id)?.name)
        .filter((n): n is string => Boolean(n)),
    [activeAgent.tools]
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#f7f8fa] text-slate-900">
      <Sidebar
        agents={agents}
        activeAgentId={activeAgent.id}
        conversations={conversations}
        activeConversationId={activeConversationId}
        noteCount={notes.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectAgent={handleSelectAgent}
        onCreateAgent={() => setAgentModal({ open: true, mode: 'create' })}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenNotes={() => setNotesOpen(true)}
      />

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col h-full">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">Workspace</span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeAgent.name}</span>
              <span aria-hidden="true" className="hidden md:inline text-slate-300">·</span>
              <span className="hidden md:inline text-xs text-slate-500 tabular-nums whitespace-nowrap">
                {activeAgent.tools.length} {activeAgent.tools.length === 1 ? 'tool' : 'tools'} enabled
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAgentModal({ open: true, mode: 'edit' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Configure</span>
            </button>
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <StickyNote className="h-3.5 w-3.5" />
              <span>Notes</span>
              {notes.length > 0 && (
                <span className="text-slate-400 tabular-nums">({notes.length})</span>
              )}
            </button>
          </div>
        </header>

        {/* Subtle toast for note creation */}
        {noteToast && (
          <div className="pointer-events-none fixed right-5 top-16 z-30">
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-sm cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-teal-700" />
              <span>{noteToast}</span>
            </button>
          </div>
        )}

        {/* Chat Viewport */}
        <main className="custom-scroll flex-1 overflow-y-auto">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-[780px] flex-col justify-center px-5 py-12 lg:px-8">
              <div className="space-y-3">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                  {activeAgent.name}
                </h1>
                <p className="max-w-xl text-[15px] leading-relaxed text-slate-600">
                  {activeAgent.description}
                </p>
                {enabledToolNames.length > 0 && (
                  <p className="pt-1 text-xs text-slate-500 leading-relaxed">
                    Active tools: {enabledToolNames.join(' · ')}
                  </p>
                )}
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeAgent.starterPrompts.slice(0, 4).map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="group rounded-xl border border-slate-200 bg-white p-4 text-left text-sm leading-relaxed text-slate-700 transition-colors hover:border-teal-600/50 hover:bg-teal-50/25 cursor-pointer"
                  >
                    <span className="block font-medium text-slate-900 group-hover:text-teal-900">
                      {prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[780px] px-4 py-8 lg:px-8 space-y-7">
              {activeConversation.messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] space-y-2">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap justify-end gap-2">
                            {msg.attachments.map((att, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1.5 pr-3 text-xs text-slate-700"
                              >
                                {att.previewUrl ? (
                                  <img
                                    src={att.previewUrl}
                                    alt={att.name}
                                    referrerPolicy="no-referrer"
                                    className="h-9 w-9 rounded object-cover"
                                  />
                                ) : (
                                  <div className="flex h-9 w-9 items-center justify-center rounded bg-slate-100 text-slate-500">
                                    <FileText className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="max-w-[140px] truncate font-medium">{att.name}</div>
                                  <div className="text-[11px] text-slate-400 tabular-nums">
                                    {formatFileSize(att.size)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        {msg.content && (
                          <div className="rounded-2xl rounded-tr-sm bg-slate-900 px-4 py-3 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words">
                            {msg.content}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{activeAgent.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <TracePanel
                      trace={msg.trace ?? []}
                      sources={msg.sources}
                      isStreaming={msg.isStreaming}
                      statusText={msg.statusText}
                    />

                    {msg.error && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        <div className="leading-relaxed break-words">{msg.error}</div>
                      </div>
                    )}

                    {msg.content && (
                      <div className="pt-0.5">
                        <MarkdownRenderer content={msg.content} />
                      </div>
                    )}

                    {!msg.isStreaming && msg.content && !msg.error && (
                      <div className="pt-1 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800 cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-teal-700" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 border-t border-slate-200 bg-[#f7f8fa] px-4 py-3 lg:px-6">
          <div className="mx-auto max-w-[780px]">
            {attachmentError && (
              <p className="mb-2 text-xs font-medium text-red-600">{attachmentError}</p>
            )}

            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="max-w-[160px] truncate font-medium">{att.name}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatFileSize(att.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      aria-label={`Remove ${att.name}`}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-slate-300 bg-white shadow-xs transition-colors focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Ask ${activeAgent.name} anything... (English, Hindi, or Hinglish)`}
                className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none max-h-40"
              />
              <div className="flex items-center justify-between gap-3 px-3 pb-2.5 pt-1">
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,application/pdf,.txt,.md,.csv,.json"
                    onChange={handleAddFiles}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach image or document"
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Attach</span>
                  </button>

                  <div
                    role="group"
                    aria-label="Reasoning depth"
                    className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
                  >
                    {(
                      [
                        { id: 'minimal', label: 'Fast' },
                        { id: 'medium', label: 'Balanced' },
                        { id: 'high', label: 'Deep' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setThinkingOverride(opt.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          currentThinkingMode === opt.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isRunning ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop generation"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-700 shrink-0 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!input.trim() && attachments.length === 0}
                    aria-label="Send message"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white transition-colors hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </footer>
      </div>

      <AgentModal
        open={agentModal.open}
        mode={agentModal.mode}
        initialAgent={agentModal.mode === 'edit' ? activeAgent : undefined}
        onClose={() => setAgentModal((s) => ({ ...s, open: false }))}
        onSave={handleSaveAgent}
        onDelete={handleDeleteAgent}
      />

      <NotesDrawer
        open={notesOpen}
        notes={notes}
        onClose={() => setNotesOpen(false)}
        onAddNote={(title, content, category) => {
          setNotes((prev) => [
            {
              id: createId('note'),
              title,
              content,
              category,
              completed: false,
              createdAt: Date.now(),
            },
            ...prev,
          ]);
        }}
        onToggleComplete={(id) => {
          setNotes((prev) =>
            prev.map((n) => (n.id === id ? { ...n, completed: !n.completed } : n))
          );
        }}
        onDeleteNote={(id) => {
          setNotes((prev) => prev.filter((n) => n.id !== id));
        }}
      />
    </div>
  );
}
