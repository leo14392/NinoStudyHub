import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Check, HelpCircle, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import type { Flashcard } from '../types/study';

interface FlashcardCardProps {
  cards: Flashcard[];
  onAskWhy?: (front: string, back: string) => Promise<string>;
}

export default function FlashcardCard({ cards, onAskWhy }: FlashcardCardProps) {
  const [deck, setDeck] = useState<Flashcard[]>(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredCount, setMasteredCount] = useState(0);
  const [reviewAgain, setReviewAgain] = useState<Flashcard[]>([]);
  const [roundDone, setRoundDone] = useState(false);
  const [explanations, setExplanations] = useState<Record<string, string>>({});
  const [loadingWhy, setLoadingWhy] = useState(false);
  const [whyError, setWhyError] = useState<string | null>(null);

  useEffect(() => {
    setDeck(cards);
    setIndex(0);
    setFlipped(false);
    setMasteredCount(0);
    setReviewAgain([]);
    setRoundDone(false);
    setExplanations({});
    setLoadingWhy(false);
    setWhyError(null);
  }, [cards]);

  if (cards.length === 0) return null;

  const current = deck[index];
  const pct = Math.round((masteredCount / cards.length) * 100);
  const cardKey = current ? `${current.front}::${current.back}` : '';
  const currentExplanation = cardKey ? explanations[cardKey] : undefined;

  const advanceCard = (gotIt: boolean) => {
    if (!current) return;
    setWhyError(null);
    if (gotIt) {
      setMasteredCount((m) => Math.min(cards.length, m + 1));
    } else {
      setReviewAgain((list) => [...list, current]);
    }

    if (index + 1 < deck.length) {
      setIndex((i) => i + 1);
      setFlipped(false);
    } else {
      setRoundDone(true);
    }
  };

  const handleAskWhy = async () => {
    if (!current || !onAskWhy || loadingWhy || currentExplanation) return;
    setLoadingWhy(true);
    setWhyError(null);
    try {
      const reply = await onAskWhy(current.front, current.back);
      setExplanations((prev) => ({ ...prev, [cardKey]: reply }));
    } catch (err) {
      setWhyError(err instanceof Error ? err.message : 'Could not get an explanation.');
    } finally {
      setLoadingWhy(false);
    }
  };

  const drillMissed = () => {
    if (reviewAgain.length === 0) return;
    setDeck(reviewAgain);
    setIndex(0);
    setFlipped(false);
    setReviewAgain([]);
    setRoundDone(false);
    setWhyError(null);
  };

  const resetAll = () => {
    setDeck(cards);
    setIndex(0);
    setFlipped(false);
    setMasteredCount(0);
    setReviewAgain([]);
    setRoundDone(false);
    setWhyError(null);
  };

  return (
    <div className="rounded-2xl border border-purple-200 dark:border-purple-500/30 bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-purple-600 dark:text-purple-300">
          {roundDone ? 'Pass Complete' : `Card ${index + 1} / ${deck.length}`}
        </span>
        <span className="font-medium text-emerald-600 dark:text-emerald-400">
          Mastered: {masteredCount} / {cards.length} ({pct}%)
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {roundDone ? (
        <div className="rounded-xl border border-purple-100 dark:border-purple-500/20 bg-purple-50/60 dark:bg-purple-500/10 p-4 text-center space-y-3">
          {reviewAgain.length === 0 ? (
            <>
              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-300">
                <Sparkles size={16} />
                All {cards.length} cards mastered!
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Not bad—you actually memorized the whole deck.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {reviewAgain.length} {reviewAgain.length === 1 ? 'card still needs' : 'cards still need'} review
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Loop through the ones you missed until every single one sticks.
              </p>
            </>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            {reviewAgain.length > 0 && (
              <button
                type="button"
                onClick={drillMissed}
                className="inline-flex items-center gap-1.5 rounded-full bg-purple-600 px-4 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-purple-700 transition-colors"
              >
                <RotateCcw size={14} />
                Study Missed ({reviewAgain.length})
              </button>
            )}
            <button
              type="button"
              onClick={resetAll}
              className="rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-purple-300 transition-colors"
            >
              Reset Deck
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-36 rounded-xl border border-purple-200/80 dark:border-purple-500/25 bg-gradient-to-br from-purple-50/80 via-white to-pink-50/70 dark:from-slate-800/90 dark:via-slate-900 dark:to-purple-950/30 p-5 text-center flex flex-col items-center justify-center gap-2 hover:border-pink-300 transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {flipped ? 'Answer · Tap to flip back' : 'Prompt · Tap to reveal'}
            </span>
            <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
              {flipped ? current?.back : current?.front}
            </p>
          </button>

          {flipped ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => advanceCard(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 py-2 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100/80 transition-colors"
                >
                  <RotateCcw size={14} />
                  Review Again
                </button>
                <button
                  type="button"
                  onClick={() => advanceCard(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-500/10 py-2 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 transition-colors"
                >
                  <Check size={14} />
                  Got It
                </button>
              </div>

              {onAskWhy && !currentExplanation && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => void handleAskWhy()}
                    disabled={loadingWhy}
                    className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 dark:border-pink-500/30 bg-pink-50/70 dark:bg-pink-500/10 px-3.5 py-1 text-xs font-medium text-pink-600 dark:text-pink-300 hover:bg-pink-100/80 dark:hover:bg-pink-500/20 disabled:opacity-60 transition-colors"
                  >
                    {loadingWhy ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Nino is thinking...
                      </>
                    ) : (
                      <>
                        <HelpCircle size={13} />
                        Ask Nino Why
                      </>
                    )}
                  </button>
                </div>
              )}

              {whyError && (
                <p className="text-center text-xs text-red-500">
                  Tch, couldn&apos;t load that explanation: {whyError}
                </p>
              )}

              {currentExplanation && (
                <div className="rounded-xl border border-pink-200/80 dark:border-pink-500/30 bg-pink-50/70 dark:bg-pink-950/30 p-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-1">
                  <p className="font-semibold text-pink-600 dark:text-pink-300 flex items-center gap-1.5">
                    <Sparkles size={13} />
                    Nino&apos;s Breakdown
                  </p>
                  <div className="leading-relaxed space-y-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_code]:bg-white/80 dark:[&_code]:bg-slate-800 [&_code]:px-1 [&_code]:rounded">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {currentExplanation}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="rounded-full border border-purple-200 dark:border-purple-500/30 px-4 py-1.5 text-xs font-medium text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-colors"
              >
                Flip Card
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}