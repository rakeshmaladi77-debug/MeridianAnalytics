import { Loader2, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { AiQueryResponse } from '../types/analytics';

interface AiAnalystDrawerProps {
  open: boolean;
  initialPrompt?: string | null;
  contextSnapshot: Record<string, unknown>;
  onClose: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Why did Meta India ROAS drop last Tuesday (2026-11-24)?',
  'Which channel delivers the lowest CAC in INR and highest ROAS right now?',
  'Which ad creatives show fatigue across Metro Tier-1 cities?',
  'Explain the ShareChat & Moj 6-hour zero-spend alert and budget impact.',
];

export function AiAnalystDrawer({
  open,
  initialPrompt,
  contextSnapshot,
  onClose,
}: AiAnalystDrawerProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiQueryResponse | null>(null);
  const [lastAsked, setLastAsked] = useState<string | null>(null);

  const runQuery = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setLastAsked(trimmed);
    try {
      const res = await fetch('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          contextSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to run AI query.');
      }
      setResult(data.result as AiQueryResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error querying Gemini.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      setQuestion(initialPrompt);
      void runQuery(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runQuery(question);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Natural Language Marketing Analyst"
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-[#0F172A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-blue-400" />
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Natural Language Analytics Query
              </h2>
              <p className="text-[11px] text-slate-400">
                Grounded in your currently filtered workspace metrics
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close AI analyst"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <div className="mb-2 text-xs font-medium text-slate-400">Quick Diagnostic Prompts</div>
            <div className="flex flex-col gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setQuestion(q);
                    void runQuery(q);
                  }}
                  className="rounded-lg border border-slate-800 bg-[#131C2E] px-3 py-2 text-left text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#131C2E] p-4 text-xs text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              <span>Analyzing filtered cross-channel metrics with Gemini...</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs leading-relaxed text-rose-200">
              <div className="font-semibold text-rose-300">Analysis Unavailable</div>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#131C2E] p-4">
              {lastAsked && (
                <div className="border-b border-slate-800 pb-2 text-xs font-medium text-blue-300">
                  Query: {lastAsked}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-400">Executive Summary</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">
                  {result.answerSummary}
                </p>
              </div>

              {result.keyDrivers?.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-400">Quantitative Drivers</h3>
                  <div className="mt-2 space-y-2">
                    {result.keyDrivers.map((d, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-medium text-slate-200">
                          <span>{d.metric}</span>
                          <span className="font-mono text-amber-300">{d.impact}</span>
                        </div>
                        <p className="mt-1 text-slate-400">{d.observation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.recommendedActions?.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-400">Recommended Actions</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-200">
                    {result.recommendedActions.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.confidenceNote && (
                <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-500">
                  Scope: {result.confidenceNote}
                </div>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-800 p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about ROAS, CPA spikes, or budget shifts..."
              className="flex-1 rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Ask
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
