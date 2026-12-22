export type ToolId =
  | 'google_search'
  | 'url_context'
  | 'live_weather'
  | 'currency_converter'
  | 'wikipedia_lookup'
  | 'calculator'
  | 'world_clock'
  | 'save_note';

export type ThinkingMode = 'minimal' | 'medium' | 'high';

export interface ToolDefinitionMeta {
  id: ToolId;
  name: string;
  description: string;
  group: 'Web' | 'Live Data' | 'Workspace';
}

export interface AgentProfile {
  id: string;
  name: string;
  description: string;
  systemInstruction: string;
  tools: ToolId[];
  thinkingMode: ThinkingMode;
  starterPrompts: string[];
  isBuiltIn?: boolean;
}

export interface TraceStep {
  id: string;
  kind: 'thought' | 'search' | 'url' | 'tool_call' | 'tool_result';
  label: string;
  detail?: string;
  output?: string;
  status?: 'running' | 'done' | 'error';
  timestamp: number;
}

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Array<{
    name: string;
    mimeType: string;
    size: number;
    previewUrl?: string;
  }>;
  trace?: TraceStep[];
  sources?: SourceCitation[];
  error?: string;
  isStreaming?: boolean;
  statusText?: string;
}

export interface Conversation {
  id: string;
  agentId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceNote {
  id: string;
  title: string;
  content: string;
  category: string;
  completed: boolean;
  createdAt: number;
}

export interface SseAgentEvent {
  type:
    | 'status'
    | 'thought'
    | 'search'
    | 'url'
    | 'tool_call'
    | 'tool_result'
    | 'delta'
    | 'sources'
    | 'note_created'
    | 'done'
    | 'error';
  message?: string;
  stepId?: string;
  label?: string;
  detail?: string;
  output?: string;
  text?: string;
  status?: 'running' | 'done' | 'error';
  sources?: SourceCitation[];
  note?: WorkspaceNote;
}
