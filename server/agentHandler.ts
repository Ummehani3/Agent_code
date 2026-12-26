import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  extractCitationsFromSteps,
  extractOutputTextFromSteps,
  extractThoughtText,
  formatGeminiError,
  getGeminiClient,
} from './gemini.ts';
import {
  buildSdkTools,
  executeCustomTool,
  formatToolResultPreview,
} from './tools.ts';
import type { SseAgentEvent, ThinkingMode, ToolId } from '../src/types/agent.ts';

export type NodeLikeRequest = IncomingMessage & {
  body?: unknown;
  method?: string;
};

export type NodeLikeResponse = ServerResponse & {
  flushHeaders?: () => void;
  status?: (code: number) => NodeLikeResponse;
  json?: (payload: unknown) => void;
};

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  data: string; // base64
}

interface RunAgentBody {
  messages?: IncomingChatMessage[];
  systemInstruction?: string;
  tools?: ToolId[];
  thinkingMode?: ThinkingMode;
  attachments?: IncomingAttachment[];
}

const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15 MB guard for multimodal uploads

function sendJson(res: NodeLikeResponse, statusCode: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sendSse(res: NodeLikeResponse, event: SseAgentEvent): void {
  if (res.writableEnded) return;
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

function attachmentToBlock(att: IncomingAttachment): Record<string, unknown> | null {
  const mime = att.mimeType?.toLowerCase() ?? '';
  if (!att.data || !mime) return null;
  if (mime.startsWith('image/')) {
    return { type: 'image', mime_type: mime, data: att.data };
  }
  if (mime.startsWith('audio/')) {
    return { type: 'audio', mime_type: mime, data: att.data };
  }
  if (mime.startsWith('video/')) {
    return { type: 'video', mime_type: mime, data: att.data };
  }
  return { type: 'document', mime_type: mime, data: att.data };
}

function sanitizeThinkingLevel(mode?: ThinkingMode): 'minimal' | 'medium' | 'high' {
  if (mode === 'minimal' || mode === 'medium' || mode === 'high') {
    return mode;
  }
  return 'medium';
}

async function readJsonBody(req: NodeLikeRequest): Promise<RunAgentBody> {
  // Already parsed by Express (express.json) or Vercel Node.js runtime
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return (req.body.trim() ? JSON.parse(req.body) : {}) as RunAgentBody;
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8').trim();
      return (str ? JSON.parse(str) : {}) as RunAgentBody;
    }
    if (typeof req.body === 'object') {
      return req.body as RunAgentBody;
    }
  }

  // Fallback: read raw stream directly (plain Node http.Server / unparsed runtime)
  return new Promise<RunAgentBody>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request payload exceeds the maximum allowed size.'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve((raw ? JSON.parse(raw) : {}) as RunAgentBody);
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });

    req.on('error', reject);
  });
}

export function handleHealthCheck(req: NodeLikeRequest, res: NodeLikeResponse): void {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }
  if (method === 'HEAD') {
    res.statusCode = 200;
    res.end();
    return;
  }
  sendJson(res, 200, { ok: true });
}

export async function handleRunAgent(
  req: NodeLikeRequest,
  res: NodeLikeResponse
): Promise<void> {
  const method = (req.method ?? 'POST').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: RunAgentBody;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Invalid request body.',
    });
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  try {
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const validMessages = rawMessages.filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string'
    );

    if (validMessages.length === 0) {
      sendSse(res, { type: 'error', message: 'Please enter a message to run the agent.' });
      res.end();
      return;
    }

    const ai = getGeminiClient();
    const enabledTools = Array.isArray(body.tools) ? body.tools : [];
    const sdkTools = buildSdkTools(enabledTools);
    const thinkingLevel = sanitizeThinkingLevel(body.thinkingMode);
    const baseSystemInstruction =
      typeof body.systemInstruction === 'string' && body.systemInstruction.trim()
        ? body.systemInstruction.trim()
        : 'You are Karya, a capable AI agent. Use your enabled tools whenever they provide live, factual, or computed information. Match the user language naturally (English, Hindi, or Hinglish).';

    const todayStr = new Date().toISOString().split('T')[0];
    const systemInstruction = `${baseSystemInstruction}\n\nToday's date (UTC): ${todayStr}. When you use live tools or search results, clearly summarize the facts in a helpful, structured way. Never fabricate tool outputs.`;

    const attachments = Array.isArray(body.attachments) ? body.attachments : [];

    // Build initial stateless conversation input preserving multi-turn context
    const loopInput: Array<Record<string, unknown>> = [];
    for (let i = 0; i < validMessages.length; i++) {
      const msg = validMessages[i];
      const isLastUserTurn = i === validMessages.length - 1 && msg.role === 'user';

      if (msg.role === 'user') {
        const contentBlocks: Array<Record<string, unknown>> = [];
        if (isLastUserTurn && attachments.length > 0) {
          for (const att of attachments) {
            const block = attachmentToBlock(att);
            if (block) contentBlocks.push(block);
          }
        }
        contentBlocks.push({
          type: 'text',
          text: msg.content || 'Please analyze the attached file(s).',
        });
        loopInput.push({ type: 'user_input', content: contentBlocks });
      } else {
        loopInput.push({
          type: 'model_output',
          content: [{ type: 'text', text: msg.content }],
        });
      }
    }

    const MAX_ROUNDS = 6;
    const allSourcesMap = new Map<string, { url: string; title?: string }>();
    const seenThoughtIds = new Set<string>();
    const seenSearchIds = new Set<string>();
    const seenUrlIds = new Set<string>();
    let finalText = '';

    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (clientClosed) break;

      sendSse(res, {
        type: 'status',
        message: round === 0 ? 'Thinking and planning...' : 'Analyzing tool results...',
      });

      const requestParams: Record<string, unknown> = {
        model: 'gemini-helium',
        input: loopInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: thinkingLevel },
        store: false,
      };

      if (sdkTools.length > 0) {
        requestParams.tools = sdkTools;
      }

      const interaction = await ai.interactions.create(
        requestParams as unknown as Parameters<typeof ai.interactions.create>[0]
      );

      if (clientClosed) break;

      const steps = Array.isArray((interaction as { steps?: unknown[] }).steps)
        ? (interaction as { steps: unknown[] }).steps
        : [];

      const pendingFunctionCalls: Array<{
        id: string;
        name: string;
        arguments: unknown;
      }> = [];

      for (let sIdx = 0; sIdx < steps.length; sIdx++) {
        const step = steps[sIdx] as Record<string, unknown>;
        const stepType = String(step?.type ?? '');

        if (stepType === 'thought') {
          const text = extractThoughtText(step);
          const key = String(step.signature ?? `${round}-${sIdx}-${text.slice(0, 24)}`);
          if (text && !seenThoughtIds.has(key)) {
            seenThoughtIds.add(key);
            sendSse(res, {
              type: 'thought',
              stepId: `thought-${round}-${sIdx}`,
              label: 'Reasoning',
              detail: text,
              status: 'done',
            });
          }
        } else if (stepType === 'google_search_call') {
          const rawQueries = (step.arguments as { queries?: unknown } | undefined)?.queries;
          const queryText = Array.isArray(rawQueries)
            ? rawQueries.map(String).join(', ')
            : JSON.stringify(step.arguments ?? '');
          const key = `gs-${round}-${sIdx}-${queryText}`;
          if (!seenSearchIds.has(key)) {
            seenSearchIds.add(key);
            sendSse(res, {
              type: 'search',
              stepId: `search-${round}-${sIdx}`,
              label: 'Google Search',
              detail: queryText || 'Live web search',
              status: 'done',
            });
          }
        } else if (stepType === 'url_context_call') {
          const rawUrls = (step.arguments as { urls?: unknown } | undefined)?.urls;
          const urlText = Array.isArray(rawUrls)
            ? rawUrls.map(String).join(', ')
            : JSON.stringify(step.arguments ?? '');
          const key = `url-${round}-${sIdx}-${urlText}`;
          if (!seenUrlIds.has(key)) {
            seenUrlIds.add(key);
            sendSse(res, {
              type: 'url',
              stepId: `url-${round}-${sIdx}`,
              label: 'URL Context',
              detail: urlText || 'Reading page content',
              status: 'done',
            });
          }
        } else if (stepType === 'function_call') {
          pendingFunctionCalls.push({
            id: String(step.id ?? `call-${round}-${sIdx}`),
            name: String(step.name ?? ''),
            arguments: step.arguments,
          });
        }
      }

      const roundCitations = extractCitationsFromSteps(steps);
      for (const c of roundCitations) {
        if (!allSourcesMap.has(c.url)) {
          allSourcesMap.set(c.url, c);
        }
      }

      if (pendingFunctionCalls.length === 0) {
        const convenienceText = (interaction as { output_text?: string }).output_text;
        finalText = (convenienceText ?? extractOutputTextFromSteps(steps) ?? '').trim();
        break;
      }

      loopInput.push(...(steps as Array<Record<string, unknown>>));

      const resultSteps: Array<Record<string, unknown>> = [];
      for (const call of pendingFunctionCalls) {
        if (clientClosed) break;

        const callStepId = `tool-${call.id}`;
        const argsPreview =
          call.arguments && typeof call.arguments === 'object'
            ? Object.entries(call.arguments as Record<string, unknown>)
                .map(([k, v]) => `${k}: ${String(v)}`)
                .join(' · ')
            : '';

        sendSse(res, {
          type: 'tool_call',
          stepId: callStepId,
          label: call.name,
          detail: argsPreview,
          status: 'running',
        });

        sendSse(res, {
          type: 'status',
          message: `Running ${call.name.replace(/_/g, ' ')}...`,
        });

        const {
          payload,
          createdNote,
          sources: toolSources,
          displayLabel,
        } = await executeCustomTool(call.name, call.arguments);

        if (toolSources?.length) {
          for (const s of toolSources) {
            if (s.url && !allSourcesMap.has(s.url)) {
              allSourcesMap.set(s.url, s);
            }
          }
        }

        const isError = Boolean(payload.error);
        sendSse(res, {
          type: 'tool_result',
          stepId: callStepId,
          label: displayLabel,
          detail: argsPreview,
          output: formatToolResultPreview(call.name, payload),
          status: isError ? 'error' : 'done',
        });

        if (createdNote) {
          sendSse(res, { type: 'note_created', note: createdNote });
        }

        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(payload),
        });
      }

      loopInput.push(...resultSteps);
    }

    if (clientClosed) {
      res.end();
      return;
    }

    const sources = Array.from(allSourcesMap.values());
    if (sources.length > 0) {
      sendSse(res, { type: 'sources', sources });
    }

    if (!finalText) {
      finalText =
        'The agent completed its steps but returned an empty response. Please try rephrasing your prompt.';
    }

    // Stream text cleanly in progressive chunks for responsive reading experience
    const chunkSize = 28;
    for (let i = 0; i < finalText.length; i += chunkSize) {
      if (clientClosed) break;
      sendSse(res, { type: 'delta', text: finalText.slice(i, i + chunkSize) });
      await new Promise((r) => setTimeout(r, 8));
    }

    sendSse(res, { type: 'done' });
    res.end();
  } catch (err) {
    console.error('Agent execution error:', err);
    sendSse(res, { type: 'error', message: formatGeminiError(err) });
    res.end();
  }
}
