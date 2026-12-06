import { useState } from 'react';
import type { Expression } from '../types/study';

const FALLBACK: Record<Expression, string> = {
  idle: 'from-pink-500 to-purple-400',
  thinking: 'from-purple-400 to-slate-400',
  explaining: 'from-pink-500 to-rose-400',
  proud: 'from-pink-400 to-amber-300',
};

export default function NinoAvatar({ expression, className = '' }: { expression: Expression; className?: string }) {
  const [failed, setFailed] = useState<Expression[]>([]);
  if (failed.includes(expression)) {
    return (
      <div
        role="img"
        aria-label={`Nino (${expression})`}
        className={`bg-gradient-to-br ${FALLBACK[expression]} flex items-center justify-center font-bold text-white ${className}`}
      >
        N
      </div>
    );
  }
  return (
    <img
      src={`/assets/${expression}.png`}
      alt={`Nino (${expression})`}
      onError={() => setFailed((f) => [...f, expression])}
      className={`object-cover ${className}`}
    />
  );
}
