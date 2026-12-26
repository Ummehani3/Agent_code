import { GoogleGenAI } from '@google/genai';
import type { SourceCitation } from '../src/types/agent.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your environment variables (Vercel Project Settings > Environment Variables, or Settings > Secrets / local .env) and try again.'
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function extractThoughtText(step: unknown): string {
  if (!step || typeof step !== 'object') return '';
  const summary = (step as { summary?: unknown }).summary;
  if (!Array.isArray(summary)) return '';
  return summary
    .filter(
      (part): part is { type: 'text'; text: string } =>
        Boolean(part) &&
        typeof part === 'object' &&
        (part as { type?: string }).type === 'text' &&
        typeof (part as { text?: unknown }).text === 'string'
    )
    .map((part) => part.text)
    .join('')
    .trim();
}

export function extractOutputTextFromSteps(steps: unknown[]): string {
  let out = '';
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown };
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (
          block &&
          typeof block === 'object' &&
          (block as { type?: string }).type === 'text' &&
          typeof (block as { text?: unknown }).text === 'string'
        ) {
          out += (block as { text: string }).text;
        }
      }
    }
  }
  return out;
}

export function extractCitationsFromSteps(steps: unknown[]): SourceCitation[] {
  const byUrl = new Map<string, SourceCitation>();
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown };
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as { type?: string; annotations?: unknown };
        if (b.type === 'text' && Array.isArray(b.annotations)) {
          for (const ann of b.annotations) {
            if (!ann || typeof ann !== 'object') continue;
            const a = ann as { type?: string; url?: unknown; title?: unknown };
            if (a.type === 'url_citation' && typeof a.url === 'string' && a.url.startsWith('http')) {
              if (!byUrl.has(a.url)) {
                byUrl.set(a.url, {
                  url: a.url,
                  title: typeof a.title === 'string' && a.title.trim() ? a.title.trim() : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values());
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('gemini_api_key is not configured')) {
    return raw;
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || raw.includes('400')) {
    if (lower.includes('key') || lower.includes('invalid_argument')) {
      return 'Your Gemini API key appears invalid or rejected. Please verify GEMINI_API_KEY in your environment variables (Vercel Project Settings > Environment Variables or Settings > Secrets).';
    }
  }
  if (lower.includes('permission_denied') || raw.includes('403')) {
    return 'Access denied by the Gemini API (403). Please check your API key permissions in your environment variables (Vercel Project Settings > Environment Variables or Settings > Secrets).';
  }
  if (lower.includes('resource_exhausted') || raw.includes('429')) {
    return 'Rate limit or quota reached (429). Wait a moment and retry, or check your API key quota in your environment variables (Vercel Project Settings > Environment Variables or Settings > Secrets).';
  }
  if (lower.includes('not_found') || raw.includes('404')) {
    return 'The requested Gemini model endpoint was not found (404). Please try again shortly.';
  }
  return raw || 'An unexpected error occurred while contacting the Gemini API.';
}
