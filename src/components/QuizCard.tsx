import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types/study';
import { getQuestionCorrectText } from '../utils/exportStudy';

export interface MissedQuestion {
  question: string;
  userAnswer: string;
  correctAnswer: string;
}

interface QuizCardProps {
  questions: QuizQuestion[];
  onAnswer?: (correct: boolean) => void;
  onFinish?: (score: number, total: number, missed: MissedQuestion[]) => void;
}

function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/^(?:a|an|the)\s+/i, '')
    .replace(/[.,!?;:'"()[\]{}]/g, '')
    .replace(/\s+/g, ' ');
}

function isIdentificationMatch(input: string, q: QuizQuestion): boolean {
  const userNorm = normalizeAnswer(input);
  if (!userNorm) return false;
  const candidates = [
    q.answerText ?? '',
    ...(q.acceptableAnswers ?? []),
  ]
    .map(normalizeAnswer)
    .filter(Boolean);

  return candidates.includes(userNorm);
}

export default function QuizCard({ questions, onAnswer, onFinish }: QuizCardProps) {
  const [deck, setDeck] = useState<QuizQuestion[]>(questions);
  const [isRetryRun, setIsRetryRun] = useState(false);
  const [index, setIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<MissedQuestion[]>([]);
  const [missedItems, setMissedItems] = useState<QuizQuestion[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDeck(questions);
    setIsRetryRun(false);
    setIndex(0);
    setSelectedIndex(null);
    setTypedAnswer('');
    setSubmitted(false);
    setIsCorrect(false);
    setScore(0);
    setMissed([]);
    setMissedItems([]);
    setDone(false);
  }, [questions]);

  const current = deck[index];
  if (!current) return null;

  const qType = current.type ?? 'mcq';
  const options =
    qType === 'tf'
      ? ['True', 'False']
      : current.options;
  const correctText = getQuestionCorrectText(current);

  const recordResult = (ok: boolean, userAnsText: string) => {
    setSubmitted(true);
    setIsCorrect(ok);
    onAnswer?.(ok);
    if (ok) {
      setScore((s) => s + 1);
    } else {
      setMissed((m) => [
        ...m,
        {
          question: current.question,
          userAnswer: userAnsText || '(No answer)',
          correctAnswer: correctText,
        },
      ]);
      setMissedItems((items) => [...items, current]);
    }
  };

  const handleOptionSelect = (optIdx: number) => {
    if (submitted) return;
    setSelectedIndex(optIdx);
    const ok = optIdx === current.answerIndex;
    recordResult(ok, options[optIdx] ?? '');
  };

  const handleIdentificationSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitted || !typedAnswer.trim()) return;
    const ok = isIdentificationMatch(typedAnswer, current);
    recordResult(ok, typedAnswer.trim());
  };

  const handleRevealSkip = () => {
    if (submitted) return;
    recordResult(false, '(Skipped)');
  };

  const handleNext = () => {
    if (index + 1 < deck.length) {
      setIndex((i) => i + 1);
      setSelectedIndex(null);
      setTypedAnswer('');
      setSubmitted(false);
      setIsCorrect(false);
    } else {
      setDone(true);
      if (!isRetryRun) {
        onFinish?.(score, deck.length, missed);
      }
    }
  };

  const startRun = (nextDeck: QuizQuestion[], retry: boolean) => {
    setDeck(nextDeck);
    setIsRetryRun(retry);
    setIndex(0);
    setSelectedIndex(null);
    setTypedAnswer('');
    setSubmitted(false);
    setIsCorrect(false);
    setScore(0);
    setMissed([]);
    setMissedItems([]);
    setDone(false);
  };

  if (done) {
    const pct = Math.round((score / deck.length) * 100);
    return (
      <div className="rounded-2xl border border-pink-200 dark:border-pink-500/30 bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-pink-500">
              {isRetryRun ? 'Missed Questions Drill Complete' : 'Quiz Complete'}
            </p>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Score: {score} / {deck.length} ({pct}%)
            </h3>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          {missedItems.length === 0
            ? 'Clean sweep! Not a single mistake.'
            : `You missed ${missedItems.length} ${missedItems.length === 1 ? 'question' : 'questions'}. Drill them right now while they're fresh.`}
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {missedItems.length > 0 && (
            <button
              type="button"
              onClick={() => startRun(missedItems, true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-pink-500 px-4 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-pink-600 transition-colors"
            >
              <RotateCcw size={14} />
              Retry Missed ({missedItems.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => startRun(questions, false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-pink-300 hover:text-pink-600 transition-colors"
          >
            Restart Full Quiz
          </button>
        </div>
      </div>
    );
  }

  const typeBadge =
    qType === 'identification'
      ? 'Identification'
      : qType === 'tf'
        ? 'True / False'
        : 'Multiple Choice';

  return (
    <div className="rounded-2xl border border-pink-200 dark:border-pink-500/30 bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-pink-500">
          {isRetryRun ? 'Retry' : 'Question'} {index + 1} / {deck.length}
        </span>
        <span className="rounded-full bg-purple-100/80 dark:bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300">
          {typeBadge}
        </span>
      </div>

      <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 leading-snug">
        {current.question}
      </p>

      {qType === 'identification' ? (
        <form onSubmit={handleIdentificationSubmit} className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              disabled={submitted}
              placeholder="Type your exact answer..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-pink-400 disabled:opacity-75"
            />
            {!submitted && (
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!typedAnswer.trim()}
                  className="rounded-xl bg-pink-500 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-pink-600 disabled:opacity-40 transition-colors"
                >
                  Check
                </button>
                <button
                  type="button"
                  onClick={handleRevealSkip}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-500 hover:text-pink-500 transition-colors"
                >
                  Skip
                </button>
              </div>
            )}
          </div>
        </form>
      ) : (
        <div className={qType === 'tf' ? 'grid grid-cols-2 gap-2.5' : 'space-y-2'}>
          {options.map((opt, idx) => {
            const isRight = idx === current.answerIndex;
            const isChosen = idx === selectedIndex;
            let style =
              'border-slate-200 dark:border-slate-700 hover:border-pink-300 dark:hover:border-pink-500/50 bg-white dark:bg-slate-900';
            if (submitted) {
              if (isRight) {
                style =
                  'border-emerald-400 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200';
              } else if (isChosen) {
                style =
                  'border-red-400 bg-red-50/90 dark:bg-red-500/15 text-red-900 dark:text-red-200';
              } else {
                style = 'border-slate-200/60 dark:border-slate-800 opacity-55';
              }
            }

            const letters = ['A', 'B', 'C', 'D'];
            return (
              <button
                key={idx}
                type="button"
                disabled={submitted}
                onClick={() => handleOptionSelect(idx)}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${style}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {qType !== 'tf' && (
                    <span className="shrink-0 font-semibold text-pink-500">
                      {letters[idx] ?? idx + 1}.
                    </span>
                  )}
                  <span className="break-words">{opt}</span>
                </span>
                {submitted && isRight && <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />}
                {submitted && isChosen && !isRight && <XCircle size={16} className="shrink-0 text-red-500" />}
              </button>
            );
          })}
        </div>
      )}

      {submitted && (
        <div
          className={`rounded-xl border p-3 text-xs sm:text-sm space-y-1 ${
            isCorrect
              ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : 'border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-950 dark:text-amber-200'
          }`}
        >
          <p className="font-semibold">
            {isCorrect ? 'Correct!' : `Answer: ${correctText}`}
          </p>
          <p className="leading-relaxed opacity-90">{current.explanation}</p>
        </div>
      )}

      {submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleNext}
            className="rounded-full bg-pink-500 px-4 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-pink-600 transition-colors"
          >
            {index + 1 < deck.length ? 'Next Question' : 'See Results'}
          </button>
        </div>
      )}
    </div>
  );
}