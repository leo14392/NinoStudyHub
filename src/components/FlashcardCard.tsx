import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Flashcard } from '../types/study';

export default function FlashcardCard({ cards }: { cards: Flashcard[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const card = cards[index];

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, []);

  if (!card) return null;
  const go = (i: number) => {
    setIndex(Math.min(Math.max(i, 0), cards.length - 1));
    setFlipped(false);
  };

  return (
    <section
      ref={ref}
      tabIndex={0}
      className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 outline-none focus:ring-2 ring-pink-300"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-pink-500">Card {index + 1} of {cards.length}</span>
        <span className="text-slate-400">Click or press Space to flip</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div className="h-full bg-pink-500 transition-all" style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>
      <div className="[perspective:1000px]">
        <button
          onClick={() => setFlipped((f) => !f)}
          aria-label="Flip card"
          className={`relative w-full h-44 transition-transform duration-500 [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}
        >
          <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-pink-200 bg-pink-50 dark:bg-pink-500/10 p-4 text-center font-medium [backface-visibility:hidden]">
            {card.front}
          </div>
          <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-purple-200 bg-purple-50 dark:bg-purple-500/10 p-4 text-center text-sm [backface-visibility:hidden] [transform:rotateY(180deg)]">
            {card.back}
          </div>
        </button>
      </div>
      <div className="flex items-center justify-between">
        <button aria-label="Previous card" onClick={() => go(index - 1)} disabled={index === 0} className="p-1 text-slate-500 disabled:opacity-30">
          <ChevronLeft size={20} />
        </button>
        <button onClick={() => setFlipped((f) => !f)} className="rounded-full bg-slate-900 text-white px-4 py-1.5 text-sm">
          {flipped ? 'Hide answer' : 'Show answer'}
        </button>
        <button aria-label="Next card" onClick={() => go(index + 1)} disabled={index === cards.length - 1} className="p-1 text-slate-500 disabled:opacity-30">
          <ChevronRight size={20} />
        </button>
      </div>
      <button onClick={() => setShowAll((s) => !s)} className="flex items-center gap-1 text-sm text-purple-500">
        <ChevronDown size={16} className={showAll ? 'rotate-180' : ''} /> All {cards.length} cards
      </button>
      {showAll && (
        <ul className="space-y-2 text-sm">
          {cards.map((c, i) => (
            <li key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2">
              <p className="font-medium">{c.front}</p>
              <p className="text-slate-500">{c.back}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
