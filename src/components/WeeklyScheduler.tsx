import { useState } from 'react';
import {
  ArrowLeft, Calendar, Check, Clock, Play, Plus, RotateCcw, Sparkles, Trash2, X,
} from 'lucide-react';

export type DayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type SlotColor = 'pink' | 'purple' | 'rose' | 'fuchsia' | 'amber' | 'sky';

export interface ScheduleSlot {
  text: string;
  color: SlotColor;
}

export type WeeklyGridData = Record<string, ScheduleSlot>;

interface WeeklySchedulerProps {
  grid: WeeklyGridData;
  hours: string[];
  onChangeGrid: (next: WeeklyGridData) => void;
  onChangeHours: (next: string[]) => void;
  onStudyTopic: (dayLabel: string, timeLabel: string, topic: string) => void;
  onBackToChat: () => void;
}

const DAYS: { key: DayKey; label: string; headerClass: string }[] = [
  {
    key: 'Mon',
    label: 'Monday',
    headerClass: 'bg-pink-200/90 text-pink-950 dark:bg-pink-500/30 dark:text-pink-100',
  },
  {
    key: 'Tue',
    label: 'Tuesday',
    headerClass: 'bg-purple-200/90 text-purple-950 dark:bg-purple-500/30 dark:text-purple-100',
  },
  {
    key: 'Wed',
    label: 'Wednesday',
    headerClass: 'bg-rose-200/90 text-rose-950 dark:bg-rose-500/30 dark:text-rose-100',
  },
  {
    key: 'Thu',
    label: 'Thursday',
    headerClass: 'bg-fuchsia-200/90 text-fuchsia-950 dark:bg-fuchsia-500/30 dark:text-fuchsia-100',
  },
  {
    key: 'Fri',
    label: 'Friday',
    headerClass: 'bg-amber-200/90 text-amber-950 dark:bg-amber-500/30 dark:text-amber-100',
  },
  {
    key: 'Sat',
    label: 'Saturday',
    headerClass: 'bg-pink-200/90 text-pink-950 dark:bg-pink-500/30 dark:text-pink-100',
  },
  {
    key: 'Sun',
    label: 'Sunday',
    headerClass: 'bg-purple-200/90 text-purple-950 dark:bg-purple-500/30 dark:text-purple-100',
  },
];

const TIME_BADGE_CYCLE = [
  'bg-pink-100 text-pink-800 dark:bg-pink-500/20 dark:text-pink-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
];

const SLOT_COLORS: { id: SlotColor; label: string; swatch: string; cellClass: string }[] = [
  {
    id: 'pink',
    label: 'Nino Pink',
    swatch: 'bg-pink-400',
    cellClass:
      'bg-pink-100/95 border-pink-300 text-pink-950 dark:bg-pink-500/25 dark:border-pink-400/50 dark:text-pink-100',
  },
  {
    id: 'purple',
    label: 'Butterfly Purple',
    swatch: 'bg-purple-400',
    cellClass:
      'bg-purple-100/95 border-purple-300 text-purple-950 dark:bg-purple-500/25 dark:border-purple-400/50 dark:text-purple-100',
  },
  {
    id: 'rose',
    label: 'Sakura Rose',
    swatch: 'bg-rose-400',
    cellClass:
      'bg-rose-100/95 border-rose-300 text-rose-950 dark:bg-rose-500/25 dark:border-rose-400/50 dark:text-rose-100',
  },
  {
    id: 'fuchsia',
    label: 'Ribbon Berry',
    swatch: 'bg-fuchsia-400',
    cellClass:
      'bg-fuchsia-100/95 border-fuchsia-300 text-fuchsia-950 dark:bg-fuchsia-500/25 dark:border-fuchsia-400/50 dark:text-fuchsia-100',
  },
  {
    id: 'amber',
    label: 'Star Gold',
    swatch: 'bg-amber-400',
    cellClass:
      'bg-amber-100/95 border-amber-300 text-amber-950 dark:bg-amber-500/25 dark:border-amber-400/50 dark:text-amber-100',
  },
  {
    id: 'sky',
    label: 'Mint Breeze',
    swatch: 'bg-teal-400',
    cellClass:
      'bg-teal-100/95 border-teal-300 text-teal-950 dark:bg-teal-500/25 dark:border-teal-400/50 dark:text-teal-100',
  },
];

export const DEFAULT_WEEKLY_HOURS = [
  '6:00 am',
  '6:30 am',
  '7:00 am',
  '7:30 am',
  '8:00 am',
  '8:30 am',
  '9:00 am',
  '9:30 am',
  '10:00 am',
  '10:30 am',
  '11:00 am',
  '11:30 am',
  '12:00 pm',
  '12:30 pm',
  '1:00 pm',
  '1:30 pm',
  '2:00 pm',
  '2:30 pm',
  '3:00 pm',
  '3:30 pm',
  '4:00 pm',
  '4:30 pm',
  '5:00 pm',
  '5:30 pm',
  '6:00 pm',
  '6:30 pm',
  '7:00 pm',
  '7:30 pm',
  '8:00 pm',
  '8:30 pm',
  '9:00 pm',
  '9:30 pm',
  '10:00 pm',
];

function parseTimeToMinutes(raw: string): number | null {
  const s = raw.trim().toLowerCase();

  // 12-hour format: "6:15 am", "6:15am", "6 am", "12:30 pm"
  const m12 = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)$/);
  if (m12) {
    const h = Number(m12[1]);
    const mins = m12[2] ? Number(m12[2]) : 0;
    const isPm = m12[3].startsWith('p');
    if (h < 1 || h > 12 || mins < 0 || mins > 59) return null;
    const h24 = isPm ? (h === 12 ? 12 : h + 12) : (h === 12 ? 0 : h);
    return h24 * 60 + mins;
  }

  // 24-hour format: "05:30", "14:15", "22:30"
  const m24 = s.match(/^([01]?\d|2[0-3]):(\d{2})$/);
  if (m24) {
    const h24 = Number(m24[1]);
    const mins = Number(m24[2]);
    if (mins < 0 || mins > 59) return null;
    return h24 * 60 + mins;
  }

  return null;
}

function formatMinutes(totalMinutes: number): string {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const meridiem = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${meridiem}`;
}

export default function WeeklyScheduler({
  grid,
  hours,
  onChangeGrid,
  onChangeHours,
  onStudyTopic,
  onBackToChat,
}: WeeklySchedulerProps) {
  const [editingCell, setEditingCell] = useState<{ day: DayKey; dayLabel: string; hour: string } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftColor, setDraftColor] = useState<SlotColor>('pink');
  const [newHourInput, setNewHourInput] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const [addingHour, setAddingHour] = useState(false);

  const openEditor = (day: DayKey, dayLabel: string, hour: string) => {
    const key = `${day}::${hour}`;
    const existing = grid[key];
    setEditingCell({ day, dayLabel, hour });
    setDraftText(existing?.text ?? '');
    setDraftColor(existing?.color ?? 'pink');
  };

  const saveCell = () => {
    if (!editingCell) return;
    const key = `${editingCell.day}::${editingCell.hour}`;
    const trimmed = draftText.trim();
    const next = { ...grid };
    if (!trimmed) {
      delete next[key];
    } else {
      next[key] = { text: trimmed, color: draftColor };
    }
    onChangeGrid(next);
    setEditingCell(null);
  };

  const clearCell = () => {
    if (!editingCell) return;
    const key = `${editingCell.day}::${editingCell.hour}`;
    const next = { ...grid };
    delete next[key];
    onChangeGrid(next);
    setEditingCell(null);
  };

  const addHourRow = () => {
    const minutes = parseTimeToMinutes(newHourInput);
    if (minutes === null) {
      setTimeError('Enter a valid time like 6:15 am or 10:30 pm.');
      return;
    }

    const formatted = formatMinutes(minutes);
    const alreadyExists = hours.some((h) => {
      const existingMins = parseTimeToMinutes(h);
      return existingMins !== null ? existingMins === minutes : h.toLowerCase() === formatted;
    });

    if (alreadyExists) {
      setTimeError(`${formatted} is already in your schedule.`);
      return;
    }

    const nextHours = [...hours, formatted].sort((a, b) => {
      const ma = parseTimeToMinutes(a) ?? Number.MAX_SAFE_INTEGER;
      const mb = parseTimeToMinutes(b) ?? Number.MAX_SAFE_INTEGER;
      return ma - mb;
    });

    onChangeHours(nextHours);
    setNewHourInput('');
    setTimeError(null);
    setAddingHour(false);
  };

  const removeHourRow = (hourToRemove: string) => {
    onChangeHours(hours.filter((h) => h !== hourToRemove));
    const next: WeeklyGridData = {};
    for (const [k, v] of Object.entries(grid)) {
      if (!k.endsWith(`::${hourToRemove}`)) {
        next[k] = v;
      }
    }
    onChangeGrid(next);
  };

  const clearAll = () => {
    if (Object.keys(grid).length === 0) return;
    onChangeGrid({});
  };

  const isCustomHours =
    hours.length !== DEFAULT_WEEKLY_HOURS.length ||
    hours.some((h, idx) => h !== DEFAULT_WEEKLY_HOURS[idx]);

  const filledCount = Object.keys(grid).length;

  return (
    <div className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="mx-auto max-w-6xl rounded-3xl border border-pink-200/80 dark:border-pink-500/25 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md shadow-sm p-4 sm:p-6 space-y-4 bg-[radial-gradient(#f9a8d4_0.85px,transparent_0.85px)] dark:bg-[radial-gradient(#831843_0.85px,transparent_0.85px)] [background-size:18px_18px]">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-200/70 dark:border-pink-500/20 bg-white/95 dark:bg-slate-950/90 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-pink-300 hover:text-pink-600 dark:hover:text-pink-300 transition-colors"
            >
              <ArrowLeft size={14} />
              Back to Chat
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-pink-500" />
                <h1 className="text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Weekly Study Schedule
                </h1>
                <Clock size={16} className="text-purple-500" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any slot to customize your week (6:00 am – 10:00 pm, 30-min intervals).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-pink-50 dark:bg-pink-500/15 border border-pink-200/80 dark:border-pink-500/30 px-3 py-1 text-xs font-medium text-pink-600 dark:text-pink-300">
              {filledCount} {filledCount === 1 ? 'block' : 'blocks'} planned
            </span>
            <button
              type="button"
              onClick={() => {
                setAddingHour((v) => !v);
                setTimeError(null);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-purple-200 dark:border-purple-500/30 bg-purple-50/80 dark:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/25 transition-colors"
            >
              <Plus size={13} />
              Add Time
            </button>
            {isCustomHours && (
              <button
                type="button"
                onClick={() => onChangeHours(DEFAULT_WEEKLY_HOURS)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-purple-300 hover:text-purple-500 transition-colors"
              >
                <RotateCcw size={13} />
                Reset Hours
              </button>
            )}
            {filledCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-red-300 hover:text-red-500 transition-colors"
              >
                <Trash2 size={13} />
                Clear Week
              </button>
            )}
          </div>
        </div>

        {addingHour && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-purple-200 dark:border-purple-500/30 bg-white/95 dark:bg-slate-950/90 px-4 py-2.5 text-xs">
            <Calendar size={14} className="text-purple-500" />
            <span className="font-medium text-slate-700 dark:text-slate-200">Custom time:</span>
            <input
              autoFocus
              value={newHourInput}
              onChange={(e) => {
                setNewHourInput(e.target.value);
                if (timeError) setTimeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addHourRow();
                if (e.key === 'Escape') {
                  setAddingHour(false);
                  setTimeError(null);
                }
              }}
              placeholder="e.g., 5:30 am, 6:15 am, or 10:30 pm"
              className="w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs outline-none focus:border-pink-400"
            />
            <button
              type="button"
              onClick={addHourRow}
              className="rounded-lg bg-pink-500 px-3 py-1 font-medium text-white hover:bg-pink-600 transition-colors"
            >
              Insert in Order
            </button>
            <button
              type="button"
              onClick={() => {
                setAddingHour(false);
                setTimeError(null);
              }}
              className="rounded-lg px-2 py-1 text-slate-400 hover:text-slate-600"
            >
              Cancel
            </button>
            {timeError && (
              <span className="w-full sm:w-auto text-red-500 font-medium">{timeError}</span>
            )}
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-pink-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/90 p-2 sm:p-3">
          <table className="w-full min-w-[780px] border-separate border-spacing-1.5 table-fixed">
            <thead>
              <tr>
                <th className="w-24 rounded-xl bg-teal-100/80 dark:bg-slate-800 py-2 text-[11px] font-semibold uppercase tracking-wider text-teal-900 dark:text-slate-300">
                  Time
                </th>
                {DAYS.map((day) => (
                  <th
                    key={day.key}
                    className={`rounded-xl py-2 px-1 text-xs font-bold tracking-wide ${day.headerClass}`}
                  >
                    {day.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((hour, rowIdx) => {
                const badgeTone = TIME_BADGE_CYCLE[rowIdx % TIME_BADGE_CYCLE.length];
                return (
                  <tr key={hour} className="group/row">
                    <td className="relative align-middle">
                      <div
                        className={`flex items-center justify-center rounded-xl py-1.5 px-1.5 text-xs font-semibold tabular-nums ${badgeTone}`}
                      >
                        <span className="whitespace-nowrap">{hour}</span>
                        {hours.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove ${hour}`}
                            title={`Remove ${hour} row`}
                            onClick={() => removeHourRow(hour)}
                            className="ml-1 opacity-0 group-hover/row:opacity-100 text-current/60 hover:text-red-500 transition-opacity"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    </td>

                    {DAYS.map((day) => {
                      const key = `${day.key}::${hour}`;
                      const entry = grid[key];
                      const colorStyle = entry
                        ? SLOT_COLORS.find((c) => c.id === entry.color) ?? SLOT_COLORS[0]
                        : null;

                      return (
                        <td key={key} className="align-top">
                          <button
                            type="button"
                            onClick={() => openEditor(day.key, day.label, hour)}
                            className={`group/cell w-full min-h-9 rounded-xl border px-2 py-1.5 text-left text-xs transition-all cursor-pointer flex items-center justify-between gap-1 ${
                              colorStyle
                                ? `${colorStyle.cellClass} font-medium shadow-2xs hover:brightness-95`
                                : 'border-transparent bg-pink-50/60 dark:bg-slate-900/90 text-slate-400 hover:border-pink-300 dark:hover:border-pink-500/40 hover:bg-pink-50 dark:hover:bg-slate-800/80'
                            }`}
                          >
                            {entry ? (
                              <span className="line-clamp-2 break-words leading-snug">{entry.text}</span>
                            ) : (
                              <span className="mx-auto opacity-0 group-hover/cell:opacity-100 text-pink-400 transition-opacity">
                                <Plus size={13} />
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editingCell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
          onClick={() => setEditingCell(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-pink-200 dark:border-pink-500/30 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-pink-500">
                  {editingCell.dayLabel} · {editingCell.hour}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Edit Study Slot
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Subject, class, or study task
              </label>
              <input
                autoFocus
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveCell();
                  if (e.key === 'Escape') setEditingCell(null);
                }}
                placeholder="e.g., Calculus II, DBMS Review, Thesis Draft..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3.5 py-2 text-sm outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Nino Ribbon Color
              </label>
              <div className="flex flex-wrap gap-2">
                {SLOT_COLORS.map((c) => {
                  const active = draftColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDraftColor(c.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
                        active
                          ? 'border-pink-500 bg-pink-50 dark:bg-pink-500/20 text-pink-700 dark:text-pink-200 ring-1 ring-pink-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-300'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${c.swatch}`} />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {grid[`${editingCell.day}::${editingCell.hour}`] && (
                  <button
                    type="button"
                    onClick={clearCell}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 dark:border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                  >
                    <Trash2 size={13} />
                    Clear
                  </button>
                )}
                {draftText.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const topic = draftText.trim();
                      const { dayLabel, hour } = editingCell;
                      saveCell();
                      onStudyTopic(dayLabel, hour, topic);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-200 dark:border-purple-500/30 bg-purple-50/80 dark:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/25 transition-colors"
                  >
                    <Play size={12} />
                    Study with Nino
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={saveCell}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-pink-500 px-4 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-pink-600 transition-colors"
              >
                <Check size={14} />
                Save Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}