import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lightbulb,
  Wrench,
  AlertCircle,
  Check,
} from 'lucide-react';
import type { SourceCitation, TraceStep } from '../types/agent.ts';

interface TracePanelProps {
  trace: TraceStep[];
  sources?: SourceCitation[];
  isStreaming?: boolean;
  statusText?: string;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function TracePanel({ trace, sources = [], isStreaming, statusText }: TracePanelProps) {
  const [expanded, setExpanded] = useState(isStreaming ?? false);

  const hasTrace = trace.length > 0;
  const hasSources = sources.length > 0;

  if (!hasTrace && !hasSources && !isStreaming) return null;

  const toolCount = trace.filter((t) => t.kind === 'tool_call' || t.kind === 'search' || t.kind === 'url').length;
  const thoughtCount = trace.filter((t) => t.kind === 'thought').length;

  const summaryParts: string[] = [];
  if (isStreaming && statusText) {
    summaryParts.push(statusText);
  } else {
    if (toolCount > 0) summaryParts.push(`${toolCount} ${toolCount === 1 ? 'tool step' : 'tool steps'}`);
    if (thoughtCount > 0) summaryParts.push(`${thoughtCount} ${thoughtCount === 1 ? 'thought' : 'thoughts'}`);
    if (summaryParts.length === 0 && hasSources) summaryParts.push(`${sources.length} sources`);
  }

  return (
    <div className="mb-3 space-y-2.5">
      {(hasTrace || isStreaming) && (
        <div className="rounded-lg border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs text-slate-600 transition-colors hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              {isStreaming ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-teal-700" />
              ) : expanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              <span className="font-medium text-slate-700 truncate">
                {isStreaming ? statusText || 'Working...' : 'Activity trace'}
              </span>
              {!isStreaming && summaryParts.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500 tabular-nums whitespace-nowrap">
                    {summaryParts.join(' · ')}
                  </span>
                </>
              )}
            </span>
            {hasTrace && (
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                {expanded ? 'Hide' : 'Show'}
              </span>
            )}
          </button>

          {expanded && hasTrace && (
            <div className="border-t border-slate-100 divide-y divide-slate-100">
              {trace.map((step) => {
                const Icon =
                  step.kind === 'thought'
                    ? Lightbulb
                    : step.kind === 'search'
                      ? Globe
                      : step.kind === 'url'
                        ? Link2
                        : step.status === 'error'
                          ? AlertCircle
                          : step.status === 'running'
                            ? Loader2
                            : Wrench;

                return (
                  <div key={step.id} className="px-3.5 py-2.5 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Icon
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          step.status === 'running'
                            ? 'animate-spin text-teal-700'
                            : step.status === 'error'
                              ? 'text-red-600'
                              : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 truncate">{step.label}</span>
                          {step.status === 'done' && step.kind === 'tool_call' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-teal-700 shrink-0">
                              <Check className="h-3 w-3" />
                              Done
                            </span>
                          )}
                          {step.status === 'error' && (
                            <span className="text-[11px] font-medium text-red-600 shrink-0">Failed</span>
                          )}
                        </div>
                        {step.detail && (
                          <p className="text-slate-600 leading-relaxed whitespace-pre-wrap break-words font-mono text-[11.5px]">
                            {step.detail}
                          </p>
                        )}
                        {step.output && (
                          <p className="rounded bg-slate-50 px-2.5 py-1.5 text-[11.5px] leading-relaxed text-slate-700 border border-slate-100 break-words">
                            {step.output}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {hasSources && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-slate-500">
          <span className="font-medium text-slate-600">Sources:</span>
          {sources.map((src, idx) => (
            <a
              key={`${src.url}-${idx}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-600 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-teal-700 hover:decoration-teal-700 max-w-[260px]"
            >
              <span className="truncate">{src.title || getHostname(src.url)}</span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
