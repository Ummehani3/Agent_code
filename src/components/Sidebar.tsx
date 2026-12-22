import {
  Bot,
  MessageSquare,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { AgentProfile, Conversation } from '../types/agent.ts';

interface SidebarProps {
  agents: AgentProfile[];
  activeAgentId: string;
  conversations: Conversation[];
  activeConversationId: string | null;
  noteCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectAgent: (agentId: string) => void;
  onCreateAgent: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onOpenNotes: () => void;
}

export function Sidebar({
  agents,
  activeAgentId,
  conversations,
  activeConversationId,
  noteCount,
  mobileOpen,
  onCloseMobile,
  onSelectAgent,
  onCreateAgent,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenNotes,
}: SidebarProps) {
  const sidebarContent = (
    <div className="flex h-full w-[264px] flex-col border-r border-slate-200 bg-white">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-slate-100 shrink-0">
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Karya
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary New Chat button */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Scrollable sections */}
      <div className="custom-scroll flex-1 overflow-y-auto px-3 pb-4 space-y-6">
        {/* Agents */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <h2 className="text-xs font-semibold text-slate-500">Agents</h2>
            <button
              type="button"
              onClick={() => {
                onCreateAgent();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Create</span>
            </button>
          </div>
          <div className="space-y-0.5">
            {agents.map((agent) => {
              const isActive = agent.id === activeAgentId;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => {
                    onSelectAgent(agent.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 font-medium text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Bot
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate flex-1">{agent.name}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {agent.tools.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Conversations */}
        <div>
          <div className="px-2 mb-1.5">
            <h2 className="text-xs font-semibold text-slate-500">Recent Chats</h2>
          </div>
          {conversations.length === 0 ? (
            <p className="px-2 py-2 text-xs text-slate-400 leading-relaxed">
              Your conversations will appear here automatically.
            </p>
          ) : (
            <div className="space-y-0.5">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                      isActive
                        ? 'bg-slate-100 font-medium text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      aria-label={`Delete chat ${conv.title}`}
                      className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-red-600 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom workspace shortcut */}
      <div className="border-t border-slate-100 p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenNotes();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <StickyNote className="h-4 w-4 text-slate-400" />
            <span className="font-medium">Saved Notes</span>
          </span>
          <span className="text-xs text-slate-500 tabular-nums">{noteCount}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block h-full shrink-0">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
