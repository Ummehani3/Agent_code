import type { AgentProfile, ToolDefinitionMeta, ToolId } from '../types/agent.ts';

export const AVAILABLE_TOOLS: ToolDefinitionMeta[] = [
  {
    id: 'google_search',
    name: 'Web Search',
    description: 'Live web & news search with clickable source links (free)',
    group: 'Web',
  },
  {
    id: 'url_context',
    name: 'URL Reader',
    description: 'Fetch and summarize live content from any web link you share',
    group: 'Web',
  },
  {
    id: 'live_weather',
    name: 'Live Weather',
    description: 'Real-time weather and 3-day forecast via Open-Meteo',
    group: 'Live Data',
  },
  {
    id: 'currency_converter',
    name: 'Currency Exchange',
    description: 'Live conversion rates for USD, INR, PKR, EUR, GBP, AED and more',
    group: 'Live Data',
  },
  {
    id: 'wikipedia_lookup',
    name: 'Wikipedia',
    description: 'Factual topic summaries directly from Wikipedia',
    group: 'Live Data',
  },
  {
    id: 'world_clock',
    name: 'World Clock',
    description: 'Exact current date and time across global timezones',
    group: 'Live Data',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Exact math evaluator for budgets, formulas, and percentages',
    group: 'Workspace',
  },
  {
    id: 'save_note',
    name: 'Save Note',
    description: 'Creates persistent notes and tasks inside your Notes drawer',
    group: 'Workspace',
  },
];

export const ALL_TOOL_IDS: ToolId[] = AVAILABLE_TOOLS.map((t) => t.id);

export const DEFAULT_AGENTS: AgentProfile[] = [
  {
    id: 'agent-general',
    name: 'General Agent',
    description: 'All-purpose autonomous agent with live search, weather, currency, Wikipedia, calculator, and notes.',
    systemInstruction:
      'You are Karya, a sharp, reliable AI agent. Always reply in the exact language and tone the user uses (English, Hindi, or Hinglish). Use real tools whenever the question asks for live facts, weather, exchange rates, current events, URLs, calculations, or saving notes. Keep answers well-structured and concise.',
    tools: [
      'google_search',
      'url_context',
      'live_weather',
      'currency_converter',
      'wikipedia_lookup',
      'world_clock',
      'calculator',
      'save_note',
    ],
    thinkingMode: 'minimal',
    starterPrompts: [
      'Aaj Mumbai mein weather kaisa hai aur 100 USD ko INR mein convert karo',
      'Latest AI news summary nikalo with source links',
      'Calculate monthly EMI planning for 500000 at 9% and save a note',
      'What time is it right now in Dubai, Delhi, and London?',
    ],
    isBuiltIn: true,
  },
  {
    id: 'agent-research',
    name: 'Web Researcher',
    description: 'Deep fact-finding agent focused on live Google Search, URL summaries, and Wikipedia.',
    systemInstruction:
      'You are a careful research agent. Ground factual claims with Google Search, URL Context, and Wikipedia tools. Structure responses into Key Takeaways, Verified Facts, and Open Questions. Cite sources cleanly and avoid speculation. Match the user language.',
    tools: ['google_search', 'url_context', 'wikipedia_lookup', 'save_note'],
    thinkingMode: 'high',
    starterPrompts: [
      'Compare the latest React and Next.js release highlights with sources',
      'Summarize https://en.wikipedia.org/wiki/Artificial_intelligence into 5 points',
      'Top electric vehicles launching in India in 2026 with verified specs',
      'Research the history of ISRO Chandrayaan missions and save a brief note',
    ],
    isBuiltIn: true,
  },
  {
    id: 'agent-builder',
    name: 'Code & Tech',
    description: 'Engineering specialist for debugging, API design, architecture, and live doc lookups.',
    systemInstruction:
      'You are a senior software engineering agent. Write clean, production-ready code with clear explanations. Use Google Search or URL Reader when asked about recent library APIs or docs. Prefer simple, maintainable solutions over unnecessary abstractions. Match the user language.',
    tools: ['google_search', 'url_context', 'calculator', 'save_note'],
    thinkingMode: 'high',
    starterPrompts: [
      'Build a clean REST API rate limiter middleware in Express + TypeScript',
      'Explain React 19 server actions vs standard client fetching',
      'Help me design a PostgreSQL schema for a multi-tenant SaaS app',
      'Check latest Tailwind CSS v4 breaking changes from official docs',
    ],
    isBuiltIn: true,
  },
  {
    id: 'agent-hinglish',
    name: 'Hinglish Assistant',
    description: 'Friendly daily planner, writer, and task agent speaking natural Hinglish.',
    systemInstruction:
      'Tum ek smart, friendly Hinglish AI agent ho. Hamesha simple, natural aur clear Hinglish mein jawab do (Roman script mein). Jab user bole to live weather, currency, search, ya calculation tools use karo aur important tasks ya reminders ko save_note tool se save kar do.',
    tools: [
      'google_search',
      'live_weather',
      'currency_converter',
      'calculator',
      'world_clock',
      'save_note',
    ],
    thinkingMode: 'minimal',
    starterPrompts: [
      'Aaj ka Delhi weather check karo aur ek short travel checklist note mein save karo',
      '1500 AED ko INR aur PKR dono mein convert karo',
      'Instagram reel ke liye 5 catchy Hinglish hooks likho ek tech product ke liye',
      'Mujhe 7 din ka healthy vegetarian meal plan bana kar note save kar do',
    ],
    isBuiltIn: true,
  },
];
