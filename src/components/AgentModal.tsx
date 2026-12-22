import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { AVAILABLE_TOOLS } from '../data/defaultAgents.ts';
import type { AgentProfile, ThinkingMode, ToolId } from '../types/agent.ts';

interface AgentModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialAgent?: AgentProfile;
  onClose: () => void;
  onSave: (agent: AgentProfile) => void;
  onDelete?: (agentId: string) => void;
}

export function AgentModal({
  open,
  mode,
  initialAgent,
  onClose,
  onSave,
  onDelete,
}: AgentModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemInstruction, setSystemInstruction] = useState('');
  const [tools, setTools] = useState<ToolId[]>(['google_search', 'live_weather', 'calculator', 'save_note']);
  const [thinkingMode, setThinkingMode] = useState<ThinkingMode>('medium');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (mode === 'edit' && initialAgent) {
      setName(initialAgent.name);
      setDescription(initialAgent.description);
      setSystemInstruction(initialAgent.systemInstruction);
      setTools([...initialAgent.tools]);
      setThinkingMode(initialAgent.thinkingMode);
    } else {
      setName('');
      setDescription('');
      setSystemInstruction(
        'You are a helpful, focused AI agent. Reply naturally in the user language (English, Hindi, or Hinglish) and use your enabled tools whenever live or factual data is needed.'
      );
      setTools(['google_search', 'url_context', 'live_weather', 'currency_converter', 'calculator', 'save_note']);
      setThinkingMode('medium');
    }
  }, [open, mode, initialAgent]);

  if (!open) return null;

  const toggleTool = (toolId: ToolId) => {
    setTools((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a name for your agent.');
      return;
    }

    const saved: AgentProfile = {
      id:
        mode === 'edit' && initialAgent
          ? initialAgent.id
          : `agent-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      description: description.trim() || 'Custom AI agent configured with live server-side tools.',
      systemInstruction: systemInstruction.trim(),
      tools,
      thinkingMode,
      starterPrompts:
        mode === 'edit' && initialAgent?.starterPrompts?.length
          ? initialAgent.starterPrompts
          : [
              'Aaj Mumbai ka weather aur USD to INR rate check karo',
              'Summarize latest news about AI agents with source links',
              'Help me plan my week and save a task note',
              'Explain a complex topic in simple Hinglish',
            ],
      isBuiltIn: mode === 'edit' ? initialAgent?.isBuiltIn : false,
    };

    onSave(saved);
    onClose();
  };

  const toolGroups: Array<'Web' | 'Live Data' | 'Workspace'> = ['Web', 'Live Data', 'Workspace'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-modal-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 shrink-0">
          <h2 id="agent-modal-title" className="text-base font-semibold text-slate-900">
            {mode === 'edit' ? `Configure ${initialAgent?.name || 'Agent'}` : 'Create Custom Agent'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="custom-scroll flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="agent-name" className="block text-xs font-semibold text-slate-700">
              Agent Name
            </label>
            <input
              id="agent-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Travel Planner, Sales Assistant, Study Tutor"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="agent-desc" className="block text-xs font-semibold text-slate-700">
              Short Description
            </label>
            <input
              id="agent-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this agent help you accomplish?"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="agent-instructions" className="block text-xs font-semibold text-slate-700">
              System Instructions
            </label>
            <textarea
              id="agent-instructions"
              rows={4}
              value={systemInstruction}
              onChange={(e) => setSystemInstruction(e.target.value)}
              placeholder="Define the agent's role, tone, language (e.g. Hinglish, Hindi, English), and rules..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">Default Reasoning Depth</span>
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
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
                  onClick={() => setThinkingMode(opt.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    thinkingMode === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Live Agent Tools</span>
              <span className="text-xs text-slate-500 tabular-nums">{tools.length} selected</span>
            </div>
            <div className="space-y-4">
              {toolGroups.map((group) => {
                const items = AVAILABLE_TOOLS.filter((t) => t.group === group);
                return (
                  <div key={group} className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">{group}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {items.map((tool) => {
                        const checked = tools.includes(tool.id);
                        return (
                          <label
                            key={tool.id}
                            className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors cursor-pointer ${
                              checked
                                ? 'border-teal-600/40 bg-teal-50/40'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTool(tool.id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900">{tool.name}</div>
                              <div className="text-[11px] leading-snug text-slate-500 mt-0.5">
                                {tool.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer actions inside form for Enter submit */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div>
              {mode === 'edit' && initialAgent && !initialAgent.isBuiltIn && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(initialAgent.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Agent</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                {mode === 'edit' ? 'Save Changes' : 'Create Agent'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
