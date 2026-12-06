import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ClipboardCopy, Download, Pause, Play } from 'lucide-react';
import NinoAvatar from './NinoAvatar';
import type { Slide } from '../types/study';

function notesText(slides: Slide[]) {
  return slides.map((s, i) => `${i + 1}. ${s.title}\n${s.points.map((p) => `   - ${p}`).join('\n')}`).join('\n\n');
}

function Visual({ slide }: { slide: Slide }) {
  const pts = slide.points;
  if (slide.visualType === 'flow') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {pts.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="rounded-xl border border-pink-300 bg-pink-50 dark:bg-pink-500/10 px-3 py-2 text-xs sm:text-sm">{p}</span>
            {i < pts.length - 1 && <span className="text-purple-400">&rarr;</span>}
          </div>
        ))}
      </div>
    );
  }
  if (slide.visualType === 'compare') {
    return (
      <div className="grid grid-cols-2 gap-2">
        {pts.map((p, i) => (
          <div
            key={i}
            className={`rounded-xl border px-3 py-2 text-xs sm:text-sm ${
              i % 2 ? 'border-purple-300 bg-purple-50 dark:bg-purple-500/10' : 'border-pink-300 bg-pink-50 dark:bg-pink-500/10'
            }`}
          >
            {p}
          </div>
        ))}
      </div>
    );
  }
  if (slide.visualType === 'formula') {
    return (
      <div className="space-y-2">
        {pts.map((p, i) => (
          <div key={i} className={`rounded-xl px-3 py-2 text-xs sm:text-sm ${i === 0 ? 'bg-slate-900 text-pink-300 font-mono text-sm sm:text-base' : 'bg-slate-100 dark:bg-slate-800'}`}>
            {p}
          </div>
        ))}
      </div>
    );
  }
  return (
    <ul className="space-y-1.5 text-xs sm:text-base">
      {pts.map((p, i) => (
        <li key={i} className="flex gap-2">
          <span className="text-pink-500">&#9670;</span>
          {p}
        </li>
      ))}
    </ul>
  );
}

export default function ExplainerCard({ slides, topic }: { slides: Slide[]; topic: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const slide = slides[index];

  useEffect(() => {
    if (!playing) return;
    const advance = () => {
      if (index + 1 < slides.length) setIndex(index + 1);
      else setPlaying(false);
    };
    const synth = window.speechSynthesis as SpeechSynthesis | undefined;
    const text = slides[index].narration;
    if (!synth) {
      const t = window.setTimeout(advance, Math.max(3000, text.length * 60));
      return () => clearTimeout(t);
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    let cancelled = false;
    u.onend = () => { if (!cancelled) advance(); };
    u.onerror = () => { if (!cancelled) setPlaying(false); };
    synth.speak(u);
    return () => {
      cancelled = true;
      synth.cancel();
    };
  }, [playing, index, slides]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  if (!slide) return null;
  const go = (i: number) => setIndex(Math.min(Math.max(i, 0), slides.length - 1));
  const sprite = slide.expression === 'proud' ? 'proud' : 'explaining';

  const download = () => {
    const blob = new Blob([notesText(slides)], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${topic.slice(0, 30) || 'notes'}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(notesText(slides));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="relative aspect-video bg-gradient-to-br from-white to-pink-50 dark:from-slate-900 dark:to-purple-950">
        <div key={index} className="slide-in absolute inset-0 p-4 sm:p-8 pb-12 pr-24 sm:pr-40 overflow-hidden">
          <h3 className="text-sm sm:text-2xl font-bold text-pink-500 mb-2 sm:mb-4">{slide.title}</h3>
          <Visual slide={slide} />
        </div>
        <NinoAvatar
          expression={sprite}
          className="absolute bottom-2 right-2 w-16 h-16 sm:w-28 sm:h-28 rounded-2xl border-2 border-white dark:border-slate-700 shadow-md text-2xl"
        />
        <button
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => setPlaying((p) => !p)}
          className="absolute left-1/2 bottom-2 -translate-x-1/2 rounded-full bg-slate-900 text-white p-3 shadow-lg hover:bg-slate-700"
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button aria-label="Previous slide" onClick={() => go(index - 1)} className="absolute left-2 bottom-3 text-slate-500 hover:text-pink-500">
          <ChevronLeft size={22} />
        </button>
        <button aria-label="Next slide" onClick={() => go(index + 1)} className="absolute left-10 bottom-3 text-slate-500 hover:text-pink-500">
          <ChevronRight size={22} />
        </button>
      </div>
      <div className="flex items-center gap-3 px-3 py-2 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-500">
        <span>Slide {index + 1} of {slides.length}</span>
        <div className="ml-auto flex gap-3">
          <button onClick={download} className="flex items-center gap-1 hover:text-pink-500"><Download size={14} /> Download notes</button>
          <button onClick={() => void copy()} className="flex items-center gap-1 hover:text-pink-500"><ClipboardCopy size={14} /> {copied ? 'Copied' : 'Copy'}</button>
        </div>
      </div>
    </section>
  );
}
