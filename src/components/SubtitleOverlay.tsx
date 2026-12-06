import { useEffect, useState } from 'react';
import { subscribeToSubtitles } from '../utils/ninoAudio';
import type { NinoSubtitle } from '../utils/ninoAudio';
import NinoAvatar from './NinoAvatar';

export default function SubtitleOverlay() {
  const [subtitle, setSubtitle] = useState<NinoSubtitle | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToSubtitles((sub) => {
      setSubtitle(sub);
    });
    return () => unsubscribe();
  }, []);

  if (!subtitle) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-max max-w-[92vw] md:max-w-xl">
      <div className="animate-fade-in-up">
        <div
          onClick={() => setSubtitle(null)}
          className="flex items-center gap-2.5 px-3.5 py-2 md:px-4 md:py-2 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-rose-200 dark:border-rose-500/30 shadow-md cursor-pointer hover:shadow-lg transition-shadow"
        >
          <NinoAvatar isSpeaking size="sm" />
          <span className="text-xs sm:text-sm md:text-[15px] font-medium text-slate-800 dark:text-white leading-snug">
            {subtitle.text}
          </span>
        </div>
      </div>
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.25s ease-out;
        }
      `}</style>
    </div>
  );
}