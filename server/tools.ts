import type { SourceCitation, ToolId, WorkspaceNote } from '../src/types/agent.ts';

export interface CustomToolDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const CUSTOM_TOOL_DECLARATIONS: Record<ToolId, CustomToolDeclaration> = {
  google_search: {
    type: 'function',
    name: 'web_search',
    description:
      'Search the live web for latest news, current events, and factual references. Returns real headlines, summaries, publishers, dates, and clickable URLs.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query, e.g. "latest AI news 2026" or "ISRO Chandrayaan updates".',
        },
        limit: {
          type: 'number',
          description: 'Number of results to return (default 5, max 8).',
        },
      },
      required: ['query'],
    },
  },
  url_context: {
    type: 'function',
    name: 'read_webpage',
    description:
      'Fetch and extract readable text content from a public http/https webpage URL so you can summarize or analyze it.',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Full public http or https URL to fetch.',
        },
      },
      required: ['url'],
    },
  },
  live_weather: {
    type: 'function',
    name: 'get_live_weather',
    description:
      'Fetch real-time live weather and a 3-day forecast for any city in the world using Open-Meteo.',
    parameters: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: 'City name, e.g. Mumbai, Delhi, Karachi, London, Dubai, Tokyo.',
        },
      },
      required: ['city'],
    },
  },
  currency_converter: {
    type: 'function',
    name: 'convert_currency',
    description:
      'Convert an amount from one currency to another using live exchange rates (supports USD, INR, PKR, EUR, GBP, AED, SAR, CAD, AUD, JPY, etc.).',
    parameters: {
      type: 'object',
      properties: {
        amount: {
          type: 'number',
          description: 'Numeric amount to convert.',
        },
        from: {
          type: 'string',
          description: '3-letter ISO currency code to convert from, e.g. USD.',
        },
        to: {
          type: 'string',
          description: '3-letter ISO currency code to convert to, e.g. INR, PKR, EUR.',
        },
      },
      required: ['amount', 'from', 'to'],
    },
  },
  wikipedia_lookup: {
    type: 'function',
    name: 'search_wikipedia',
    description: 'Search Wikipedia and retrieve a concise verified summary with its page URL.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Topic, person, place, or concept to look up on Wikipedia.',
        },
      },
      required: ['query'],
    },
  },
  calculator: {
    type: 'function',
    name: 'calculate_math',
    description:
      'Safely evaluate a mathematical expression (supports +, -, *, /, %, ^, parentheses, sqrt, abs, round, floor, ceil, sin, cos, tan, log, ln, pi, e).',
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: 'Math expression to evaluate, e.g. "(1250 * 0.18) + 45" or "sqrt(144) * 3^2".',
        },
      },
      required: ['expression'],
    },
  },
  world_clock: {
    type: 'function',
    name: 'get_current_datetime',
    description: 'Get the exact current live date and time for a given IANA timezone.',
    parameters: {
      type: 'object',
      properties: {
        timezone: {
          type: 'string',
          description:
            'IANA timezone name such as Asia/Kolkata, Asia/Karachi, Asia/Dubai, Europe/London, America/New_York, or UTC.',
        },
      },
      required: ['timezone'],
    },
  },
  save_note: {
    type: 'function',
    name: 'save_note',
    description:
      'Save a note, reminder, summary, or action item into the user workspace Notes drawer so they can revisit it later.',
    parameters: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short clear title for the note.',
        },
        content: {
          type: 'string',
          description: 'Body content or checklist details for the note.',
        },
        category: {
          type: 'string',
          description: 'Short category such as Task, Research, Idea, Reminder, or Personal.',
        },
      },
      required: ['title', 'content'],
    },
  },
};

export function buildSdkTools(enabledTools: ToolId[]): Array<Record<string, unknown>> {
  const sdkTools: Array<Record<string, unknown>> = [];
  const unique = new Set(enabledTools);

  for (const id of unique) {
    const decl = CUSTOM_TOOL_DECLARATIONS[id];
    if (decl) sdkTools.push(decl as unknown as Record<string, unknown>);
  }
  return sdkTools;
}

const WEATHER_CODES: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Heavy thunderstorm with hail',
};

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000, headers?: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function execLiveWeather(args: Record<string, unknown>) {
  const city = String(args.city ?? '').trim();
  if (!city) {
    return { error: 'Missing city name.' };
  }
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const geoData = (await fetchJsonWithTimeout(geoUrl)) as {
    results?: Array<{
      name: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }>;
  };

  const place = geoData.results?.[0];
  if (!place) {
    return { error: `No location found for "${city}".` };
  }

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`;

  const w = (await fetchJsonWithTimeout(weatherUrl)) as {
    timezone?: string;
    current?: {
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
      time: string;
    };
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
    };
  };

  const current = w.current;
  const forecast = (w.daily?.time ?? []).map((date, idx) => ({
    date,
    condition: WEATHER_CODES[w.daily?.weather_code?.[idx] ?? -1] ?? 'Variable',
    highC: w.daily?.temperature_2m_max?.[idx],
    lowC: w.daily?.temperature_2m_min?.[idx],
  }));

  return {
    location: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
    timezone: w.timezone ?? place.timezone ?? 'UTC',
    observedAt: current?.time,
    temperatureC: current?.temperature_2m,
    feelsLikeC: current?.apparent_temperature,
    humidityPercent: current?.relative_humidity_2m,
    windKmh: current?.wind_speed_10m,
    condition: WEATHER_CODES[current?.weather_code ?? -1] ?? 'Variable',
    forecast3Days: forecast,
    source: 'Open-Meteo Live Weather API',
  };
}

async function execCurrencyConvert(args: Record<string, unknown>) {
  const amount = Number(args.amount);
  const from = String(args.from ?? '').trim().toUpperCase();
  const to = String(args.to ?? '').trim().toUpperCase();

  if (!Number.isFinite(amount) || amount < 0) {
    return { error: 'Invalid numeric amount.' };
  }
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    return { error: 'Currency codes must be valid 3-letter ISO codes (e.g. USD, INR, PKR, EUR).' };
  }

  const data = (await fetchJsonWithTimeout(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`)) as {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  };

  if (data.result !== 'success' || !data.rates) {
    return { error: `Exchange rates unavailable for base currency ${from}.` };
  }
  const rate = data.rates[to];
  if (typeof rate !== 'number') {
    return { error: `Target currency ${to} is not supported.` };
  }
  const converted = Number((amount * rate).toFixed(4));
  return {
    amount,
    from,
    to,
    rate: Number(rate.toFixed(6)),
    converted,
    updatedAtUtc: data.time_last_update_utc,
    source: 'open.er-api.com Live Rates',
  };
}

async function execWikipediaSearch(args: Record<string, unknown>) {
  const query = String(args.query ?? '').trim();
  if (!query) {
    return { error: 'Missing search query.' };
  }

  const headers = { 'User-Agent': 'KaryaAgent/1.0 (https://localhost)' };
  const searchUrl =
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}` +
    `&format=json&utf8=1&srlimit=1`;

  const searchRes = (await fetchJsonWithTimeout(searchUrl, 8000, headers)) as {
    query?: { search?: Array<{ title: string }> };
  };

  const topTitle = searchRes.query?.search?.[0]?.title ?? query;
  const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/ /g, '_'))}`;
  const summary = (await fetchJsonWithTimeout(summaryUrl, 8000, headers)) as {
    title?: string;
    description?: string;
    extract?: string;
    content_urls?: { desktop?: { page?: string } };
  };

  return {
    title: summary.title ?? topTitle,
    description: summary.description,
    extract: summary.extract,
    url: summary.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle)}`,
    source: 'Wikipedia REST API',
  };
}

function safeEvaluateMath(expr: string): number {
  const sanitized = expr
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');

  if (!sanitized || sanitized.length > 200) {
    throw new Error('Expression is empty or too long.');
  }

  let pos = 0;

  function peek() {
    return sanitized[pos];
  }

  function consume(expected?: string) {
    const ch = sanitized[pos];
    if (expected && ch !== expected) {
      throw new Error(`Expected "${expected}" at position ${pos}`);
    }
    pos++;
    return ch;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else left %= right;
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume('^');
      const exponent = parsePower();
      base = Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume('+');
      return parseUnary();
    }
    if (peek() === '-') {
      consume('-');
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume('(');
      const val = parseExpression();
      consume(')');
      return val;
    }

    const numMatch = sanitized.slice(pos).match(/^(\d+(\.\d+)?|\.\d+)/);
    if (numMatch) {
      pos += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }

    const idMatch = sanitized.slice(pos).match(/^[a-zA-Z]+/);
    if (idMatch) {
      const id = idMatch[0].toLowerCase();
      pos += id.length;

      if (id === 'pi') return Math.PI;
      if (id === 'e') return Math.E;

      if (peek() !== '(') {
        throw new Error(`Unknown identifier "${id}"`);
      }
      consume('(');
      const arg = parseExpression();
      consume(')');

      switch (id) {
        case 'sqrt':
          if (arg < 0) throw new Error('sqrt of negative number');
          return Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'round':
          return Math.round(arg);
        case 'floor':
          return Math.floor(arg);
        case 'ceil':
          return Math.ceil(arg);
        case 'sin':
          return Math.sin(arg);
        case 'cos':
          return Math.cos(arg);
        case 'tan':
          return Math.tan(arg);
        case 'log':
          if (arg <= 0) throw new Error('log domain error');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('ln domain error');
          return Math.log(arg);
        default:
          throw new Error(`Unsupported function "${id}"`);
      }
    }

    throw new Error(`Unexpected token near "${sanitized.slice(pos, pos + 12)}"`);
  }

  const result = parseExpression();
  if (pos < sanitized.length) {
    throw new Error(`Unexpected trailing input "${sanitized.slice(pos)}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Result is not a finite number.');
  }
  return result;
}

function execCurrentDateTime(args: Record<string, unknown>) {
  const tz = String(args.timezone ?? 'UTC').trim() || 'UTC';
  try {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now);
    return { timezone: tz, localTime: formatted, isoUtc: now.toISOString() };
  } catch {
    return { error: `Invalid IANA timezone "${tz}". Try Asia/Kolkata, Asia/Karachi, Asia/Dubai, Europe/London, or UTC.` };
  }
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (host === '::1' || host === '[::1]') return true;
  // IPv4 private/loopback/link-local ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

async function execWebSearch(args: Record<string, unknown>): Promise<{
  payload: Record<string, unknown>;
  sources: SourceCitation[];
}> {
  const query = String(args.query ?? '').trim();
  const rawLimit = Number(args.limit ?? 5);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), 8) : 5;

  if (!query) {
    return { payload: { error: 'Missing search query.' }, sources: [] };
  }

  const results: Array<{
    title: string;
    url: string;
    source: string;
    publishedAt?: string;
    snippet?: string;
  }> = [];

  // 1. Live Google News RSS (free, fast, no API key required)
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'KaryaAgent/1.0' },
    });
    if (res.ok) {
      const xml = await res.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      let match: RegExpExecArray | null;
      while ((match = itemRegex.exec(xml)) !== null && results.length < limit) {
        const block = match[1];
        const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
        const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '';
        const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? '';
        const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? '';

        const title = decodeXmlEntities(titleRaw).trim();
        const url = decodeXmlEntities(linkRaw).trim();
        const publisher = decodeXmlEntities(sourceRaw).trim() || 'Web';
        if (title && url.startsWith('http')) {
          results.push({
            title,
            url,
            source: publisher,
            publishedAt: pubRaw ? new Date(pubRaw).toISOString().split('T')[0] : undefined,
          });
        }
      }
    }
  } catch {
    // Continue to Wikipedia fallback if RSS fails
  } finally {
    clearTimeout(timer);
  }

  // 2. Also include top Wikipedia factual hits when fewer than 3 news hits or general query
  if (results.length < 3) {
    try {
      const wikiUrl =
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}` +
        `&format=json&utf8=1&srlimit=3`;
      const wikiData = (await fetchJsonWithTimeout(wikiUrl, 7000, {
        'User-Agent': 'KaryaAgent/1.0 (https://localhost)',
      })) as {
        query?: { search?: Array<{ title: string; snippet?: string }> };
      };
      for (const hit of wikiData.query?.search ?? []) {
        if (results.length >= limit) break;
        const cleanSnippet = decodeXmlEntities((hit.snippet ?? '').replace(/<[^>]+>/g, '')).trim();
        const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`;
        results.push({
          title: hit.title,
          url: pageUrl,
          source: 'Wikipedia',
          snippet: cleanSnippet,
        });
      }
    } catch {
      // ignore fallback error
    }
  }

  if (results.length === 0) {
    return {
      payload: { query, results: [], message: 'No live results found for this query.' },
      sources: [],
    };
  }

  const sources: SourceCitation[] = results.map((r) => ({
    url: r.url,
    title: r.source ? `${r.title} (${r.source})` : r.title,
  }));

  return {
    payload: { query, count: results.length, results },
    sources,
  };
}

async function execReadWebpage(args: Record<string, unknown>): Promise<{
  payload: Record<string, unknown>;
  sources: SourceCitation[];
}> {
  const rawUrl = String(args.url ?? '').trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { payload: { error: 'Invalid URL. Please provide a full http:// or https:// URL.' }, sources: [] };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { payload: { error: 'Only http:// and https:// URLs are supported.' }, sources: [] };
  }
  if (isBlockedPrivateHost(parsed.hostname)) {
    return { payload: { error: 'Private or local network URLs are not allowed.' }, sources: [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; KaryaAgent/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    if (!res.ok) {
      return {
        payload: { error: `Website returned HTTP ${res.status} for ${parsed.hostname}.` },
        sources: [],
      };
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    const rawText = await res.text();

    let title = parsed.hostname;
    let bodyText = rawText;

    if (contentType.includes('html') || rawText.trimStart().startsWith('<')) {
      const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch) title = decodeXmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim();

      bodyText = decodeXmlEntities(
        rawText
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
          .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
      )
        .replace(/\s+/g, ' ')
        .trim();
    }

    const truncated = bodyText.slice(0, 6000);
    return {
      payload: {
        url: parsed.toString(),
        title,
        contentLength: bodyText.length,
        excerpt: truncated,
      },
      sources: [{ url: parsed.toString(), title }],
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface ToolExecutionResult {
  payload: Record<string, unknown>;
  createdNote?: WorkspaceNote;
  sources?: SourceCitation[];
  displayLabel: string;
}

export async function executeCustomTool(
  name: string,
  rawArgs: unknown
): Promise<ToolExecutionResult> {
  const args =
    rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {};

  try {
    switch (name) {
      case 'web_search': {
        const { payload, sources } = await execWebSearch(args);
        return {
          payload,
          sources,
          displayLabel: `Web Search · ${String(args.query ?? '')}`,
        };
      }
      case 'read_webpage': {
        const { payload, sources } = await execReadWebpage(args);
        return {
          payload,
          sources,
          displayLabel: `Read URL · ${String(args.url ?? '')}`,
        };
      }
      case 'get_live_weather': {
        const payload = await execLiveWeather(args);
        return { payload, displayLabel: `Weather · ${String(args.city ?? '')}` };
      }
      case 'convert_currency': {
        const payload = await execCurrencyConvert(args);
        return {
          payload,
          displayLabel: `Currency · ${String(args.amount ?? '')} ${String(args.from ?? '').toUpperCase()} → ${String(args.to ?? '').toUpperCase()}`,
        };
      }
      case 'search_wikipedia': {
        const payload = await execWikipediaSearch(args);
        const sources: SourceCitation[] =
          typeof payload.url === 'string' && payload.url.startsWith('http')
            ? [{ url: payload.url, title: `${String(payload.title ?? 'Wikipedia')} (Wikipedia)` }]
            : [];
        return {
          payload,
          sources,
          displayLabel: `Wikipedia · ${String(args.query ?? '')}`,
        };
      }
      case 'calculate_math': {
        const expr = String(args.expression ?? '');
        const value = safeEvaluateMath(expr);
        return {
          payload: { expression: expr, result: Number(value.toPrecision(12)) },
          displayLabel: `Calculator · ${expr}`,
        };
      }
      case 'get_current_datetime': {
        const payload = execCurrentDateTime(args);
        return { payload, displayLabel: `World Clock · ${String(args.timezone ?? 'UTC')}` };
      }
      case 'save_note': {
        const title = String(args.title ?? '').trim() || 'Untitled Note';
        const content = String(args.content ?? '').trim();
        const category = String(args.category ?? 'General').trim() || 'General';
        const note: WorkspaceNote = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title,
          content,
          category,
          completed: false,
          createdAt: Date.now(),
        };
        return {
          payload: { saved: true, noteId: note.id, title: note.title, category: note.category },
          createdNote: note,
          displayLabel: `Save Note · ${title}`,
        };
      }
      default:
        return {
          payload: { error: `Unknown tool "${name}"` },
          displayLabel: name,
        };
    }
  } catch (err) {
    return {
      payload: { error: err instanceof Error ? err.message : String(err) },
      displayLabel: name,
    };
  }
}

export function formatToolResultPreview(name: string, payload: Record<string, unknown>): string {
  if (payload.error) return `Error: ${String(payload.error)}`;
  switch (name) {
    case 'web_search':
      return `Found ${String(payload.count ?? 0)} live web results for "${String(payload.query ?? '')}"`;
    case 'read_webpage':
      return `Loaded "${String(payload.title ?? 'page')}" (${String(payload.contentLength ?? 0)} chars)`;
    case 'get_live_weather':
      return `${String(payload.location)}: ${String(payload.temperatureC)}°C, ${String(payload.condition)} (Humidity ${String(payload.humidityPercent)}%)`;
    case 'convert_currency':
      return `${String(payload.amount)} ${String(payload.from)} = ${String(payload.converted)} ${String(payload.to)} (Rate ${String(payload.rate)})`;
    case 'search_wikipedia':
      return `${String(payload.title)}: ${String(payload.extract ?? '').slice(0, 140)}...`;
    case 'calculate_math':
      return `${String(payload.expression)} = ${String(payload.result)}`;
    case 'get_current_datetime':
      return `${String(payload.localTime)} (${String(payload.timezone)})`;
    case 'save_note':
      return `Saved "${String(payload.title)}" in ${String(payload.category)}`;
    default:
      return JSON.stringify(payload).slice(0, 180);
  }
}
