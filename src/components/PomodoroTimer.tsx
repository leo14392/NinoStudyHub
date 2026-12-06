import { useEffect, useState } from 'react';
import { Coffee, Flame, Pause, Play, RotateCcw } from 'lucide-react';

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

export default function PomodoroTimer() {
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const nextMode = mode === 'focus' ? 'break' : 'focus';
          setMode(nextMode);
          return nextMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  const toggleMode = () => {
    const nextMode = mode === 'focus' ? 'break' : 'focus';
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const reset = () => {
    setRunning(false);
    setSecondsLeft(mode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isFocus = mode === 'focus';

  return (
    <div
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border pl-3 pr-1.5 text-xs font-medium leading-none select-none transition-colors ${
        isFocus
          ? 'border-pink-200 bg-pink-50/90 text-pink-600 dark:border-pink-500/30 dark:bg-pink-500/15 dark:text-pink-300'
          : 'border-purple-200 bg-purple-50/90 text-purple-600 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300'
      }`}
    >
      <button
        type="button"
        onClick={toggleMode}
        title="Switch between Focus and Break"
        className="inline-flex items-center gap-1.5 leading-none hover:opacity-80 transition-opacity"
      >
        {isFocus ? <Flame size={13} className="shrink-0" /> : <Coffee size={13} className="shrink-0" />}
        <span>{isFocus ? 'Focus' : 'Break'}</span>
      </button>

      <span className="font-semibold tabular-nums leading-none">
        {mins}:{secs}
      </span>

      <div className="inline-flex items-center gap-0.5 ml-0.5">
        <button
          type="button"
          aria-label={running ? 'Pause timer' : 'Start timer'}
          onClick={() => setRunning((r) => !r)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-pink-200/60 dark:hover:bg-pink-500/20 transition-colors"
        >
          {running ? <Pause size={13} /> : <Play size={13} />}
        </button>

        <button
          type="button"
          aria-label="Reset timer"
          onClick={reset}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-pink-200/60 dark:hover:bg-pink-500/20 transition-colors"
        >
          <RotateCcw size={13} />
        </button>
      </div>
    </div>
  );
}