import { useState, useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import type { QuizQuestion } from '../types/study';

const LETTERS = ['A', 'B', 'C', 'D'];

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

export default function QuizCard({ questions, onAnswer, onFinish }: QuizCardProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const reportedRef = useRef(false);

  const q = questions[index];
  const chosen = answers[index] ?? null;
  const score = answers.filter((a, i) => a === questions[i]?.answerIndex).length;
  const finished = questions.length > 0 && answers.every((a) => a !== null);

  useEffect(() => {
    if (!finished || reportedRef.current || !onFinish) return;
    reportedRef.current = true;

    const missed: MissedQuestion[] = [];
    questions.forEach((item, i) => {
      const picked = answers[i];
      if (picked !== null && picked !== item.answerIndex) {
        const opts = item.options.slice(0, 4);
        missed.push({
          question: item.question,
          userAnswer: opts[picked] ?? 'Unknown',
          correctAnswer: opts[item.answerIndex] ?? 'Unknown',
        });
      }
    });

    onFinish(score, questions.length, missed);
  }, [finished, answers, questions, score, onFinish]);

  if (!q) return null;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="font-semibold text-pink-500">Question {index + 1} of {questions.length}</span>
        {finished && <span>Score {score}/{questions.length}</span>}
      </div>
      <p className="font-medium text-sm sm:text-base">{q.question}</p>
      <div className="space-y-2">
        {q.options.slice(0, 4).map((opt, oi) => {
          let style = 'border-slate-200 dark:border-slate-700 hover:border-pink-400';
          if (chosen !== null) {
            if (oi === q.answerIndex) style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15';
            else if (oi === chosen) style = 'border-red-500 bg-red-50 dark:bg-red-500/15';
            else style = 'border-slate-200 dark:border-slate-700 opacity-60';
          }
          return (
            <button
              key={oi}
              disabled={chosen !== null}
              onClick={() => {
                setAnswers((a) => a.map((v, i) => (i === index ? oi : v)));
                onAnswer?.(oi === q.answerIndex);
              }}
              className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition ${style}`}
            >
              <span className="w-6 h-6 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center">
                {LETTERS[oi]}
              </span>
              <span className="flex-1">{opt}</span>
              {chosen !== null && oi === q.answerIndex && <Check size={16} className="text-emerald-500" />}
              {chosen !== null && oi === chosen && oi !== q.answerIndex && <X size={16} className="text-red-500" />}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <p className="text-sm border-l-2 border-purple-400 pl-3 text-slate-600 dark:text-slate-300">
          {chosen === q.answerIndex ? 'Correct. ' : 'Wrong! '}
          {q.explanation}
        </p>
      )}
      <div className="flex justify-between pt-1">
        <button
          onClick={() => setIndex((i) => i - 1)}
          disabled={index === 0}
          className="rounded-full border border-slate-200 dark:border-slate-700 px-4 py-1 text-sm disabled:opacity-40"
        >
          Previous
        </button>
        <button
          onClick={() => setIndex((i) => i + 1)}
          disabled={index === questions.length - 1}
          className="rounded-full bg-pink-500 text-white px-4 py-1 text-sm disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </section>
  );
}