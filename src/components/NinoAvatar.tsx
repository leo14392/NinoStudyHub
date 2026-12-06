import { useState } from 'react';
import type { Expression } from '../types/study';

const FALLBACK: Record<Expression, string> = {
  idle: 'from-rose-500 to-pink-400',
  thinking: 'from-pink-400 to-slate-400',
  explaining: 'from-rose-500 to-pink-400',
  proud: 'from-pink-400 to-amber-300',
};

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

const sizeClasses: Record<AvatarSize, string> = {
  xs: 'w-5 h-5 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-base',
  lg: 'w-28 h-28 text-4xl',
};

interface NinoAvatarProps {
  expression?: Expression;
  size?: AvatarSize;
  isSpeaking?: boolean;
  onClick?: () => void;
  className?: string;
}

export default function NinoAvatar({
  expression = 'idle',
  size = 'md',
  isSpeaking = false,
  onClick,
  className = '',
}: NinoAvatarProps) {
  const [failed, setFailed] = useState(false);
  const baseClasses = `${sizeClasses[size]} rounded-full border-2 border-rose-300 object-cover object-top ${className}`;
  const speakingClasses = isSpeaking ? 'ring-2 ring-rose-400 animate-pulse' : '';
  const clickableClasses = onClick ? 'cursor-pointer hover:border-rose-400 transition-colors' : '';

  if (failed) {
    return (
      <div
        role="img"
        aria-label={`Nino (${expression})`}
        onClick={onClick}
        className={`${baseClasses} ${speakingClasses} ${clickableClasses} bg-gradient-to-br ${FALLBACK[expression]} flex items-center justify-center font-bold text-white shrink-0`}
      >
        N
      </div>
    );
  }

  return (
    <img
      src="/images/Gotoubun Nino.jpg"
      alt={`Nino (${expression})`}
      onClick={onClick}
      onError={() => setFailed(true)}
      className={`${baseClasses} ${speakingClasses} ${clickableClasses} shadow-sm shrink-0`}
    />
  );
}

