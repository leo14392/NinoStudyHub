import { useEffect, useState } from 'react';
import NinoAvatar from './NinoAvatar';
import { NINO_THINKING_LINES } from '../data/ninoLines';

const randomIndex = (exclude: number) => {
  let i = Math.floor(Math.random() * NINO_THINKING_LINES.length);
  if (i === exclude) i = (i + 1) % NINO_THINKING_LINES.length;
  return i;
};

export default function ThinkingBubble() {
  const [index, setIndex] = useState(() => randomIndex(-1));

  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => randomIndex(i)), 2200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex gap-3 items-center">
      <NinoAvatar expression="thinking" className="w-8 h-8 rounded-full shrink-0 text-sm" />
      <p
        key={index}
        className="fade-in rounded-2xl bg-purple-50 dark:bg-purple-500/15 px-4 py-2 text-sm text-purple-700 dark:text-purple-300"
      >
        {NINO_THINKING_LINES[index]}
      </p>
    </div>
  );
}
