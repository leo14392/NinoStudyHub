import { useEffect, useState } from 'react';
import { Coffee, Flame, Pause, Play, RotateCcw } from 'lucide-react';
import { playNinoVoice } from '../utils/ninoAudio';

type Phase = 'focus' | 'break';

const DURATIONS: Record<Phase, number> = {
  focus: 25 * 60,
  break: 5 * 60,
};

export default function PomodoroTimer() {
  const [phase, setPhase] = useState<Phase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS.focus);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          const nextPhase: Phase = phase === 'focus' ? 'break' : 'focus';
          if (phase === 'focus') {
            playNinoVoice('praise');
          } else {
            playNinoVoice('intro');
          }
          setPhase(nextPhase);
          return DURATIONS[nextPhase];
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase]);

  const toggle = () => {
    if (!running && phase === 'focus' && secondsLeft === DURATIONS.focus) {
      playNinoVoice('intro');
    }
    setRunning((r) => !r);
  };

  const reset = () => {
    setRunning(false);
    setSecondsLeft(DURATIONS[phase]);
  };

  const switchPhase = (next: Phase) => {
    setRunning(false);
    setPhase(next);
    setSecondsLeft(DURATIONS[next]);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
        phase === 'focus'
          ? 'border-pink-200 bg-pink-50/80 text-pink-700 dark:border-pink-500/30 dark:bg-pink-500/15 dark:text-pink-300'
          : 'border-purple-200 bg-purple-50/80 text-purple-700 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300'
      }`}
    >
      <button
        type="button"
        onClick={() => switchPhase(phase === 'focus' ? 'break' : 'focus')}
        title={phase === 'focus' ? 'Focus mode (click for 5m break)' : 'Break mode (click for 25m focus)'}
        className="flex items-center gap-1 hover:opacity-80"
      >
        {phase === 'focus' ? <Flame size={13} /> : <Coffee size={13} />}
        <span className="hidden sm:inline">{phase === 'focus' ? 'Focus' : 'Break'}</span>
      </button>

      <span className="font-mono tabular-nums font-semibold tracking-tight px-0.5">
        {mins}:{secs}
      </span>

      <button
        type="button"
        aria-label={running ? 'Pause timer' : 'Start timer'}
        onClick={toggle}
        className="rounded-full p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
      >
        {running ? <Pause size={13} /> : <Play size={13} />}
      </button>

      <button
        type="button"
        aria-label="Reset timer"
        onClick={reset}
        className="rounded-full p-0.5 opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10"
      >
        <RotateCcw size={12} />
      </button>
    </div>
  );
}