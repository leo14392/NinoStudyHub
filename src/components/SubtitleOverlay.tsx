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
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-max max-w-[92vw]">
      <div className="animate-fade-in-up">
        <div
          onClick={() => setSubtitle(null)}
          className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-rose-200 dark:border-rose-500/30 shadow-lg cursor-pointer hover:shadow-xl transition-shadow"
        >
          <NinoAvatar isSpeaking size="sm" />
          <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-white sm:whitespace-nowrap">
            {subtitle.text}
          </span>
        </div>
      </div>
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
