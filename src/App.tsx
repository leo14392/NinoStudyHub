import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, FormEvent, MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  Ban, BookmarkPlus, Brain, Calendar, Check, Clock, FileDown, FileText, Image as ImageIcon, Moon,
  NotebookText, PanelLeftClose, PanelLeftOpen, Paperclip, Play, Plus, Search, Send, ShieldAlert,
  Sparkles, Sun, Trash2, Volume2, VolumeX, X,
} from 'lucide-react';
import type { ChatSession, ImageAttachment, Message, PdfAttachment, StudyNote } from './types/study';
import { askNino, generateFlashcards, generateQuiz } from './lib/api';
import { isNinoMuted, playNinoVoice, setNinoMuted } from './utils/ninoAudio';
import { compressImage } from './utils/compressImage';
import { extractPdfText } from './utils/extractPdf';
import { getNinoWarningReply, isInappropriateText } from './utils/moderation';
import { formatLessonReviewer, getCleanStudyTitle, saveStudyPdf } from './utils/exportStudy';
import NinoAvatar from './components/NinoAvatar';
import QuizCard from './components/QuizCard';
import type { MissedQuestion } from './components/QuizCard';
import FlashcardCard from './components/FlashcardCard';
import ThinkingBubble from './components/ThinkingBubble';
import SubtitleOverlay from './components/SubtitleOverlay';
import PomodoroTimer from './components/PomodoroTimer';

type Panel = 'chats' | 'notes' | 'memory' | 'scheduler';

interface StudyTask {
  id: string;
  title: string;
  date: string;
  time?: string;
  tag: 'Review' | 'Exam' | 'Quiz' | 'Deadline';
  done: boolean;
  createdAt: number;
}

interface WallpaperPreset {
  id: string;
  label: string;
  file?: string;
  fallback: string;
}

const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'preset:ribbon',
    label: 'Nino Ribbon',
    file: '/wallpapers/nino-1.png',
    fallback:
      'radial-gradient(circle at 82% 20%, rgba(244, 114, 182, 0.55), transparent 48%), radial-gradient(circle at 18% 82%, rgba(232, 121, 249, 0.4), transparent 52%), linear-gradient(135deg, #fce7f3 0%, #fae8ff 50%, #fbcfe8 100%)',
  },
  {
    id: 'preset:butterfly',
    label: 'Butterfly Dusk',
    file: '/wallpapers/nino-2.jpg',
    fallback:
      'radial-gradient(circle at 75% 25%, rgba(192, 132, 252, 0.55), transparent 50%), radial-gradient(circle at 25% 75%, rgba(244, 63, 94, 0.42), transparent 50%), linear-gradient(135deg, #f3e8ff 0%, #fce7f3 55%, #e9d5ff 100%)',
  },
  {
    id: 'preset:sakura',
    label: 'Tsundere Bloom',
    file: '/wallpapers/nino-3.jpg',
    fallback:
      'radial-gradient(circle at 20% 25%, rgba(251, 113, 133, 0.5), transparent 48%), radial-gradient(circle at 80% 78%, rgba(251, 191, 36, 0.35), transparent 52%), linear-gradient(135deg, #ffe4e6 0%, #fdf2f8 50%, #fef3c7 100%)',
  },
];

function resolveWallpaper(bg: string | null): string | undefined {
  if (!bg) return undefined;
  const preset = WALLPAPER_PRESETS.find((p) => p.id === bg);
  if (preset) {
    return preset.file ? `url("${preset.file}"), ${preset.fallback}` : preset.fallback;
  }
  return `url("${bg}")`;
}

function normalizeMath(md: string): string {
  const out = md
    .replace(/\x0d?ightarrow/g, '→')
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, expr: string) => `$$${expr.trim()}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, expr: string) => `$${expr.trim()}$`)
    .replace(/\$\$([^$]+?)\$\$/g, (_, expr: string) => `$$${expr.trim()}$$`)
    .replace(/(?<!\$)\$([^$\n]+?)\$(?!\$)/g, (_, expr: string) => {
      const cleaned = expr.trim().replace(/\s*->\s*/g, ' \\to ');
      return `$${cleaned}$`;
    });

  return out
    .split('\n')
    .map((line) => {
      const withoutDisplay = line.replace(/\$\$/g, '');
      const singleCount = (withoutDisplay.match(/(?<!\\)\$/g) || []).length;
      if (singleCount % 2 === 0) return line;

      const repaired = line.replace(
        /(^|[\s:(])(\\(?:frac|lim|int|sum|prod|sqrt|Delta|theta|alpha|beta|pi|infty|cdot|times|le|ge|neq|approx)\b[^$\n]+?)\$/g,
        (_, prefix: string, expr: string) => `${prefix}$${expr.trim()}$`,
      );
      const afterCount = (repaired.replace(/\$\$/g, '').match(/(?<!\\)\$/g) || []).length;
      return afterCount % 2 === 1
        ? repaired.replace(/(?<!\\)\$(?!\$)/g, '\\$')
        : repaired;
    })
    .join('\n');
}

const uid = () => crypto.randomUUID();

function getLocalDateStr(d = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getDueBadge(dateStr: string, done: boolean): { text: string; tone: string } {
  if (done) {
    return { text: 'Done', tone: 'text-slate-400 bg-slate-100 dark:bg-slate-800' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (diffDays < 0) {
    return {
      text: `${Math.abs(diffDays)}d overdue`,
      tone: 'text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/15',
    };
  }
  if (diffDays === 0) {
    return {
      text: 'Today',
      tone: 'text-pink-600 dark:text-pink-300 bg-pink-50 dark:bg-pink-500/15',
    };
  }
  if (diffDays === 1) {
    return {
      text: 'Tomorrow',
      tone: 'text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15',
    };
  }
  return {
    text: `In ${diffDays}d`,
    tone: 'text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/15',
  };
}

function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors when many items are cached
    }
  }, [key, value]);
  return [value, setValue] as const;
}

const isToday = (ts: number) => new Date(ts).toDateString() === new Date().toDateString();

function parseStudyAction(text: string): { kind: 'quiz' | 'flashcards'; count: number } | null {
  const hasAction =
    /\b(?:make|create|generate|give|write|do|want|need|can you|could you|quiz me|test me)\b/i.test(text);
  if (!hasAction) return null;

  const numMatch = text.match(/\b(\d{1,2})\b/);
  const count = numMatch ? Math.min(25, Math.max(3, Number(numMatch[1]))) : 10;

  if (/\bflash\s*cards?\b/i.test(text)) {
    return { kind: 'flashcards', count };
  }
  if (
    /(?:\bquiz\b|\btest me\b|\bquiz me\b|\bidentification\b|\btrue\s*(?:or|\/)\s*false\b|\bmake it \d+\s*(?:questions?|items?)\b|\b\d+\s*[- ]?(?:question|item)\s*(?:quiz|test)\b)/i.test(
      text,
    )
  ) {
    return { kind: 'quiz', count };
  }
  return null;
}

export default function App() {
  const [chats, setChats] = useLocalStorage<ChatSession[]>('chats', []);
  const [notes, setNotes] = useLocalStorage<StudyNote[]>('notes', []);
  const [memory, setMemory] = useLocalStorage<string>('memory', '');
  const [schedule, setSchedule] = useLocalStorage<StudyTask[]>('schedule', []);
  const [dark, setDark] = useLocalStorage<boolean>('dark', false);
  const [bgImage, setBgImage] = useLocalStorage<string | null>('bgImage', null);
  const [bgOpacity, setBgOpacity] = useLocalStorage<number>('bgOpacity', 0.35);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>('chats');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [input, setInput] = useState('');
  const [schedTitle, setSchedTitle] = useState('');
  const [schedDate, setSchedDate] = useState(() => getLocalDateStr());
  const [schedTime, setSchedTime] = useState('');
  const [schedTag, setSchedTag] = useState<StudyTask['tag']>('Review');
  const [attachedImage, setAttachedImage] = useState<ImageAttachment | null>(null);
  const [attachedPdf, setAttachedPdf] = useState<PdfAttachment | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [muted, setMuted] = useState(isNinoMuted);
  const [bgMenuOpen, setBgMenuOpen] = useState(false);
  const [generating, setGenerating] = useState<Record<string, 'quiz' | 'flashcards'>>({});
  const [genErrors, setGenErrors] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgMenuRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!bgMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (bgMenuRef.current && !bgMenuRef.current.contains(e.target as Node)) {
        setBgMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [bgMenuOpen]);

  const toggleMute = () => {
    setNinoMuted(!muted);
    setMuted(!muted);
  };

  const toggleTheme = (e: MouseEvent<HTMLButtonElement>) => {
    const next = !dark;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.add('theme-fade');
      setDark(next);
      window.setTimeout(() => document.documentElement.classList.remove('theme-fade'), 320);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = doc.startViewTransition(() => {
      document.documentElement.classList.toggle('dark', next);
      flushSync(() => setDark(next));
    });

    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 450,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const active = chats.find((c) => c.id === activeId) ?? null;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [active?.messages.length, busy]);

  const updateChat = useCallback(
    (id: string, fn: (c: ChatSession) => ChatSession) =>
      setChats((cs) => cs.map((c) => (c.id === id ? fn(c) : c))),
    [setChats],
  );

  const newChat = () => {
    setActiveId(null);
    setAttachedImage(null);
    setAttachedPdf(null);
    setAttachError(null);
    setPanel('chats');
    setDrawerOpen(false);
  };

  const getContextMemory = () => {
    const upcoming = [...schedule]
      .filter((s) => !s.done)
      .sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`))
      .slice(0, 5)
      .map((s) => `- [${s.tag}] ${s.title} (${s.date}${s.time ? ` ${s.time}` : ''})`)
      .join('\n');

    if (!upcoming) return memory;
    return `${memory.trim()}\n\nUpcoming study schedule:\n${upcoming}`.trim();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        setExtractingPdf(true);
        const extracted = await extractPdfText(file);
        setAttachedPdf(extracted);
        setAttachedImage(null);
      } else {
        const compressed = await compressImage(file, 1024, 0.78);
        setAttachedImage(compressed);
        setAttachedPdf(null);
      }
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setExtractingPdf(false);
      e.target.value = '';
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLInputElement>) => {
    const imageItem = Array.from(e.clipboardData.items).find((item) =>
      item.type.startsWith('image/'),
    );
    const file = imageItem?.getAsFile();
    if (!file) return;
    e.preventDefault();
    setAttachError(null);
    try {
      const compressed = await compressImage(file, 1024, 0.78);
      setAttachedImage(compressed);
      setAttachedPdf(null);
    } catch {
      // Ignore invalid clipboard image
    }
  };

  const submitMessage = async (
    rawText: string,
    image?: ImageAttachment | null,
    clearComposer = false,
    pdf?: PdfAttachment | null,
    forceNewChat = false,
  ) => {
    if (sendingRef.current || extractingPdf || (!forceNewChat && active?.kicked)) return;
    const text = rawText.trim();
    if ((!text && !image && !pdf) || busy) return;

    sendingRef.current = true;
    if (clearComposer) {
      setInput('');
      setAttachedImage(null);
      setAttachedPdf(null);
      setAttachError(null);
    }

    const now = Date.now();
    const displayContent =
      text || (pdf ? `Summarize and explain "${pdf.name}".` : "Explain what's in this image.");
    const userMsg: Message = {
      id: uid(),
      role: 'user',
      content: displayContent,
      ...(image ? { image } : {}),
      ...(pdf ? { pdf } : {}),
      createdAt: now,
    };

    const currentWarnings = forceNewChat ? 0 : (active?.warnings ?? 0);
    const flaggedLocally = isInappropriateText(displayContent);

    let chatId = forceNewChat ? null : activeId;
    if (!chatId) {
      chatId = uid();
      const defaultTitle = flaggedLocally
        ? 'Study session'
        : pdf
          ? pdf.name.replace(/\.pdf$/i, '')
          : text || 'Image study';
      const session: ChatSession = {
        id: chatId,
        title: defaultTitle.slice(0, 40),
        messages: [userMsg],
        warnings: 0,
        createdAt: now,
        updatedAt: now,
      };
      setChats((cs) => {
        const deduped = cs.filter((item) => item.id !== chatId);
        return [session, ...deduped];
      });
      setActiveId(chatId);
    } else {
      updateChat(chatId, (c) => ({ ...c, messages: [...c.messages, userMsg], updatedAt: now }));
    }
    const targetId = chatId;

    if (flaggedLocally) {
      const nextWarnings = currentWarnings + 1;
      const shouldKick = nextWarnings >= 2;
      playNinoVoice(shouldKick ? 'hmph' : 'wrong');
      const warningMsg: Message = {
        id: uid(),
        role: 'nino',
        content: getNinoWarningReply(shouldKick ? 2 : 1),
        createdAt: Date.now(),
        isWarning: true,
      };
      updateChat(targetId, (c) => ({
        ...c,
        messages: [...c.messages, warningMsg],
        warnings: nextWarnings,
        kicked: shouldKick,
        updatedAt: Date.now(),
      }));
      sendingRef.current = false;
      return;
    }

    const history = forceNewChat ? [] : (active?.messages ?? []);
    setBusy(true);
    let reply: Message;
    let nextWarnings = currentWarnings;
    let shouldKick = false;

    try {
      const studyAction = !image ? parseStudyAction(displayContent) : null;
      if (studyAction?.kind === 'quiz') {
        playNinoVoice('quiz');
        const questions = await generateQuiz([...history, userMsg], studyAction.count);
        reply = {
          id: uid(),
          role: 'nino',
          content: `Tch, fine—here's your ${questions.length}-question quiz. Pay attention and don't make careless mistakes!`,
          createdAt: Date.now(),
          quiz: questions,
        };
      } else if (studyAction?.kind === 'flashcards') {
        const cards = await generateFlashcards([...history, userMsg], studyAction.count);
        reply = {
          id: uid(),
          role: 'nino',
          content: `Here—I put together ${cards.length} flashcards for you. Memorize them properly!`,
          createdAt: Date.now(),
          flashcards: cards,
        };
      } else {
        const { reply: content, isStudyTopic, isInappropriate } = await askNino(
          displayContent,
          history,
          getContextMemory(),
          image ?? undefined,
          pdf ?? undefined,
        );

        if (isInappropriate) {
          nextWarnings = currentWarnings + 1;
          shouldKick = nextWarnings >= 2;
          playNinoVoice(shouldKick ? 'hmph' : 'wrong');
          reply = {
            id: uid(),
            role: 'nino',
            content: shouldKick ? getNinoWarningReply(2) : content,
            createdAt: Date.now(),
            isWarning: true,
          };
        } else {
          reply = { id: uid(), role: 'nino', content, createdAt: Date.now(), isStudyTopic };
          if (isStudyTopic) playNinoVoice('intro');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown error';
      reply = { id: uid(), role: 'nino', content: `Tch, I couldn't reach my notes: ${msg}. Try again.`, createdAt: Date.now() };
    } finally {
      sendingRef.current = false;
    }

    updateChat(targetId, (c) => ({
      ...c,
      messages: [...c.messages, reply],
      warnings: nextWarnings,
      kicked: shouldKick || c.kicked,
      updatedAt: Date.now(),
    }));
    setBusy(false);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    void submitMessage(input, attachedImage, true, attachedPdf);
  };

  const addScheduleTask = (e: FormEvent) => {
    e.preventDefault();
    const title = schedTitle.trim();
    if (!title || !schedDate) return;
    const item: StudyTask = {
      id: uid(),
      title,
      date: schedDate,
      ...(schedTime ? { time: schedTime } : {}),
      tag: schedTag,
      done: false,
      createdAt: Date.now(),
    };
    setSchedule((prev) => [item, ...prev]);
    setSchedTitle('');
    setSchedTime('');
  };

  const toggleScheduleTask = (id: string) => {
    setSchedule((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  const deleteScheduleTask = (id: string) => {
    setSchedule((prev) => prev.filter((item) => item.id !== id));
  };

  const startScheduledStudy = (task: StudyTask) => {
    setPanel('chats');
    setDrawerOpen(false);
    void submitMessage(
      `Help me study for my scheduled ${task.tag.toLowerCase()}: "${task.title}" (scheduled for ${task.date}${task.time ? ` at ${task.time}` : ''}).`,
      null,
      false,
      null,
      true,
    );
  };

  const handleQuizFinish = (score: number, total: number, missed: MissedQuestion[]) => {
    const percentage = Math.round((score / total) * 100);
    if (percentage >= 80) {
      playNinoVoice('praise');
    }
    if (missed.length > 0) {
      const summary = missed
        .map(
          (item, i) =>
            `${i + 1}. **${item.question}**\n   - My answer: ${item.userAnswer}\n   - Correct answer: ${item.correctAnswer}`,
        )
        .join('\n');
      void submitMessage(
        `I finished the quiz and scored ${score}/${total} (${percentage}%). Review the questions I missed and explain why my answers were wrong:\n\n${summary}`,
      );
    } else {
      void submitMessage(`I finished the quiz and got ${score}/${total} (100%)!`);
    }
  };

  const handleAskCardWhy = async (front: string, back: string): Promise<string> => {
    const history = active?.messages ?? [];
    const { reply } = await askNino(
      `Give a quick, 2–3 sentence in-character mini-explanation of why this flashcard concept works and include one fresh, concrete example (do not repeat the full lesson):\nFront: ${front}\nBack: ${back}`,
      history,
      getContextMemory(),
    );
    return reply;
  };

  const generate = async (kind: 'quiz' | 'flashcards', messageId: string) => {
    if (!active || active.kicked || generating[messageId]) return;
    const chatId = active.id;
    const upTo = active.messages.findIndex((m) => m.id === messageId);
    const lesson = active.messages.slice(0, upTo + 1);
    setGenerating((g) => ({ ...g, [messageId]: kind }));
    setGenErrors((e) => ({ ...e, [messageId]: '' }));
    if (kind === 'quiz') playNinoVoice('quiz');
    try {
      const patch = kind === 'quiz' ? { quiz: await generateQuiz(lesson) } : { flashcards: await generateFlashcards(lesson) };
      updateChat(chatId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) }));
    } catch (err) {
      setGenErrors((e) => ({ ...e, [messageId]: err instanceof Error ? err.message : 'Something went wrong.' }));
    } finally {
      setGenerating((g) => {
        const { [messageId]: _done, ...rest } = g;
        return rest;
      });
    }
  };

  const saveNote = (m: Message) => {
    const id = `note-${m.id}`;
    if (notes.some((n) => n.id === id)) return;
    const title = getCleanStudyTitle(m.content, active?.title);
    const fullContent = formatLessonReviewer(title, m.content, m.quiz, m.flashcards);
    setNotes((ns) => [{ id, title, content: fullContent, sourceChatId: activeId ?? undefined, createdAt: Date.now() }, ...ns]);
  };

  const downloadPdf = (m: Message) => {
    const title = getCleanStudyTitle(m.content, active?.title);
    const reviewerMd = formatLessonReviewer(title, m.content, m.quiz, m.flashcards);
    saveStudyPdf(title, reviewerMd);
  };

  const deleteChat = (id: string) => {
    setChats((cs) => cs.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const filtered = chats.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()));
  const groups = [
    { label: 'Today', items: filtered.filter((c) => isToday(c.createdAt)) },
    { label: 'Earlier', items: filtered.filter((c) => !isToday(c.createdAt)) },
  ].filter((g) => g.items.length > 0);

  const pendingScheduleCount = schedule.filter((s) => !s.done).length;
  const sortedSchedule = [...schedule].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return `${a.date} ${a.time ?? '99:99'}`.localeCompare(`${b.date} ${b.time ?? '99:99'}`);
  });

  const navBtn = (p: Panel, label: string, Icon: typeof Plus, badge?: number) => (
    <button
      type="button"
      onClick={() => { setPanel(p); setSearching(false); }}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
        panel === p && !searching
          ? 'bg-pink-50 text-pink-600 font-medium dark:bg-pink-500/15 dark:text-pink-300'
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
      }`}
    >
      <Icon size={17} />
      <span className="flex-1">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="rounded-full bg-pink-500/15 text-pink-600 dark:text-pink-300 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
          {badge}
        </span>
      )}
    </button>
  );

  const sidebar = (
    <div className="flex flex-col h-full min-h-0 p-3 gap-0.5">
      <div className="flex items-center gap-2 px-1.5 py-1 mb-1">
        <NinoAvatar size="sm" onClick={() => playNinoVoice('hmph')} />
        <div className="leading-tight">
          <span className="font-semibold text-sm block">Nino</span>
          <span className="text-xs text-slate-400">Study Tutor</span>
        </div>
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={() => (drawerOpen ? setDrawerOpen(false) : setCollapsed(true))}
          className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors"
        >
          {drawerOpen ? <X size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>
      <button
        type="button"
        onClick={newChat}
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
      >
        <Plus size={17} /> New chat
      </button>
      <button
        type="button"
        onClick={() => { setSearching(true); setPanel('chats'); }}
        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
          searching
            ? 'bg-pink-50 text-pink-600 font-medium dark:bg-pink-500/15 dark:text-pink-300'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
        }`}
      >
        <Search size={17} /> Search chats
      </button>
      {navBtn('notes', 'Notes', NotebookText)}
      {navBtn('memory', 'Memory', Brain)}
      {navBtn('scheduler', 'Scheduler', Calendar, pendingScheduleCount)}

      <div className="flex-1 overflow-y-auto mt-2 space-y-1.5">
        {panel === 'chats' && (
          <>
            {searching && (
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm outline-none focus:border-pink-400"
              />
            )}
            {groups.length === 0 && <p className="px-3 py-1 text-xs text-slate-400">No chats yet.</p>}
            {groups.map((g) => (
              <div key={g.label}>
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.label}</p>
                {g.items.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => { setActiveId(c.id); setDrawerOpen(false); }}
                    className={`group flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                      c.id === activeId ? 'bg-pink-50 text-pink-600 font-medium dark:bg-pink-500/15 dark:text-pink-300' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.kicked && <Ban size={13} className="shrink-0 text-red-500" />}
                    <span className={`truncate flex-1 ${c.kicked ? 'text-slate-400 line-through' : ''}`}>{c.title}</span>
                    <button
                      type="button"
                      aria-label="Delete chat"
                      onClick={(e) => { e.stopPropagation(); deleteChat(c.id); }}
                      className="text-slate-400 hover:text-pink-500 md:opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
        {panel === 'notes' && (
          notes.length === 0 ? (
            <p className="px-3 py-1 text-xs text-slate-400">No notes yet. Use "Save as Note" on a reply.</p>
          ) : (
            notes.map((n) => (
              <details key={n.id} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-2 text-sm">
                <summary className="flex items-center gap-1.5 cursor-pointer">
                  <span className="truncate flex-1">{n.title}</span>
                  <button
                    type="button"
                    aria-label="Save as PDF"
                    title="Save as PDF"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      saveStudyPdf(n.title, n.content);
                    }}
                    className="p-0.5 text-slate-400 hover:text-purple-500"
                  >
                    <FileDown size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setNotes((ns) => ns.filter((x) => x.id !== n.id));
                    }}
                    className="p-0.5 text-slate-400 hover:text-pink-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </summary>
                <div className="mt-2 space-y-1.5 text-xs leading-relaxed [&_h2]:text-xs [&_h2]:font-bold [&_h2]:text-pink-600 dark:[&_h2]:text-pink-300 [&_h2]:pt-1 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:text-purple-700 dark:[&_h3]:text-purple-300 [&_h3]:pt-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4">
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{normalizeMath(n.content)}</ReactMarkdown>
                </div>
              </details>
            ))
          )
        )}
        {panel === 'memory' && (
          <div className="space-y-1.5">
            <p className="px-1 text-xs text-slate-400">Tell Nino what to remember about you (goals, level, exams).</p>
            <textarea
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              rows={8}
              placeholder="e.g., BSIT student, reviewing databases and calculus..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-2.5 text-sm outline-none focus:border-pink-400"
            />
          </div>
        )}
        {panel === 'scheduler' && (
          <div className="space-y-2.5">
            <form
              onSubmit={addScheduleTask}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-2.5 space-y-2"
            >
              <input
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder="Topic or exam..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-pink-400"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px] outline-none focus:border-pink-400"
                />
                <input
                  type="time"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px] outline-none focus:border-pink-400"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={schedTag}
                  onChange={(e) => setSchedTag(e.target.value as StudyTask['tag'])}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] outline-none focus:border-pink-400"
                >
                  <option value="Review">Review</option>
                  <option value="Exam">Exam</option>
                  <option value="Quiz">Quiz</option>
                  <option value="Deadline">Deadline</option>
                </select>
                <button
                  type="submit"
                  disabled={!schedTitle.trim() || !schedDate}
                  className="rounded-lg bg-pink-500 px-3 py-1 text-xs font-medium text-white hover:bg-pink-600 disabled:opacity-40 transition-colors"
                >
                  Add
                </button>
              </div>
            </form>

            {sortedSchedule.length === 0 ? (
              <p className="px-1 text-xs text-slate-400">
                No study sessions scheduled. Add an exam or topic above so Nino keeps you on track.
              </p>
            ) : (
              <div className="space-y-1.5">
                {sortedSchedule.map((item) => {
                  const badge = getDueBadge(item.date, item.done);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 p-2.5 space-y-1.5 transition-opacity ${
                        item.done ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
                          onClick={() => toggleScheduleTask(item.id)}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            item.done
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-pink-400'
                          }`}
                        >
                          {item.done && <Check size={11} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-medium leading-snug break-words ${
                              item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-medium">
                              {item.tag}
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock size={10} />
                              {item.date}
                              {item.time ? ` · ${item.time}` : ''}
                            </span>
                            <span className={`rounded-full px-1.5 py-0.5 font-medium ${badge.tone}`}>
                              {badge.text}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete scheduled item"
                          onClick={() => deleteScheduleTask(item.id)}
                          className="p-0.5 text-slate-400 hover:text-pink-500 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      {!item.done && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startScheduledStudy(item)}
                          className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-pink-200 dark:border-pink-500/30 bg-pink-50/70 dark:bg-pink-500/10 py-1 text-[11px] font-medium text-pink-600 dark:text-pink-300 hover:bg-pink-100/80 dark:hover:bg-pink-500/20 disabled:opacity-50 transition-colors"
                        >
                          <Play size={10} />
                          Study with Nino
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const inputBar = active?.kicked ? (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-red-300/80 dark:border-red-500/35 bg-red-50/95 dark:bg-red-950/75 backdrop-blur-md px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2.5 text-xs sm:text-sm text-red-700 dark:text-red-200">
        <Ban size={18} className="shrink-0 text-red-500" />
        <span>
          <strong>Session locked.</strong> Nino kicked you out for ignoring her warning.
        </span>
      </div>
      <button
        type="button"
        onClick={newChat}
        className="shrink-0 rounded-full bg-pink-500 px-4 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-pink-600 transition-colors"
      >
        Start New Chat
      </button>
    </div>
  ) : (
    <div className="space-y-2">
      {attachError && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/90 dark:bg-red-500/15 backdrop-blur-sm px-3 py-1.5 text-xs text-red-600 dark:text-red-300">
          <span>{attachError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setAttachError(null)}
            className="rounded-full p-0.5 hover:bg-red-200/60 dark:hover:bg-red-500/20"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {extractingPdf && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-purple-200 dark:border-purple-500/30 bg-purple-50/90 dark:bg-purple-500/15 backdrop-blur-sm px-3 py-1.5 text-xs text-purple-700 dark:text-purple-300">
          <FileText size={14} className="animate-pulse" />
          <span>Reading PDF pages...</span>
        </div>
      )}

      {attachedPdf && (
        <div className="inline-flex items-center gap-2.5 rounded-xl border border-purple-200 dark:border-purple-500/30 bg-purple-50/90 dark:bg-purple-500/15 backdrop-blur-sm p-2 pr-2.5 max-w-full">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-300">
            <FileText size={18} />
          </div>
          <div className="min-w-0 text-xs">
            <p className="truncate font-medium text-slate-800 dark:text-slate-200">{attachedPdf.name}</p>
            <p className="text-slate-500 dark:text-slate-400">
              {attachedPdf.truncated
                ? `Pages 1–${attachedPdf.extractedPages} of ${attachedPdf.pageCount} loaded`
                : `${attachedPdf.pageCount} ${attachedPdf.pageCount === 1 ? 'page' : 'pages'} ready`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Remove PDF"
            onClick={() => setAttachedPdf(null)}
            className="ml-1 shrink-0 rounded-full p-1 text-slate-500 hover:bg-purple-200/60 dark:hover:bg-purple-500/20 hover:text-purple-600 transition-colors"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {attachedImage && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-pink-200 dark:border-pink-500/30 bg-pink-50/90 dark:bg-pink-500/15 backdrop-blur-sm p-1.5 pr-2.5">
          <img
            src={attachedImage.previewUrl ?? `data:${attachedImage.mimeType};base64,${attachedImage.data}`}
            alt="Attachment preview"
            className="h-10 w-10 rounded-lg object-cover border border-pink-200/70 dark:border-pink-500/20"
          />
          <div className="text-xs">
            <p className="font-medium text-slate-800 dark:text-slate-200">Image attached</p>
            <p className="text-slate-500 dark:text-slate-400">Ready to analyze</p>
          </div>
          <button
            type="button"
            aria-label="Remove image"
            onClick={() => setAttachedImage(null)}
            className="ml-1 rounded-full p-1 text-slate-500 hover:bg-pink-200/60 dark:hover:bg-pink-500/20 hover:text-pink-600 transition-colors"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <form
        onSubmit={send}
        className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md pl-4 pr-2 py-2 shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus-within:border-pink-400 transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf,application/pdf"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          aria-label="Attach PDF or image"
          title="Upload a PDF or image, or paste a screenshot"
          disabled={busy || extractingPdf}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 disabled:opacity-40 transition-colors"
        >
          <Paperclip size={18} />
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPaste={(e) => void handlePaste(e)}
          placeholder={
            attachedPdf
              ? 'Ask Nino to summarize, explain, or quiz this PDF...'
              : attachedImage
                ? 'Ask about this image...'
                : 'Ask anything, attach a PDF, or paste an image'
          }
          className="flex-1 min-w-0 bg-transparent text-sm md:text-base outline-none"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={busy || extractingPdf || (!input.trim() && !attachedImage && !attachedPdf)}
          className="rounded-full bg-pink-500 p-2 text-white hover:bg-pink-600 disabled:opacity-40 transition-colors"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );

  const messages = active?.messages ?? [];
  const resolvedBg = resolveWallpaper(bgImage);

  return (
    <div className="h-dvh flex bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-hidden">
      <aside
        className="hidden md:block shrink-0 bg-slate-50/95 dark:bg-slate-900/95 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 overflow-hidden w-64 data-[collapsed=true]:w-0 data-[collapsed=true]:border-r-0"
        data-collapsed={collapsed}
      >
        <div className="w-64 h-full">{sidebar}</div>
      </aside>

      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-4/5 max-w-xs h-full bg-slate-50 dark:bg-slate-900">{sidebar}</div>
          <div className="flex-1 bg-black/40" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <main
        className="relative flex-1 min-w-0 flex flex-col bg-cover bg-[position:50%_18%]"
        style={resolvedBg ? { backgroundImage: resolvedBg } : undefined}
      >
        {resolvedBg && (
          <div
            className="pointer-events-none absolute inset-0 bg-rose-50 dark:bg-slate-950 transition-opacity duration-200"
            style={{ opacity: Math.max(0.15, Math.min(0.9, 1 - bgOpacity)) }}
          />
        )}

        <header className="relative z-20 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85">
          <button
            type="button"
            aria-label="Open sidebar"
            onClick={() => { setDrawerOpen(true); setCollapsed(false); }}
            className={`shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors ${collapsed ? '' : 'md:hidden'}`}
          >
            <PanelLeftOpen size={18} />
          </button>
          <button
            type="button"
            onClick={() => playNinoVoice('hmph')}
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-purple-100/90 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 px-2.5 sm:px-3 py-1 text-xs font-medium hover:bg-purple-200/80 dark:hover:bg-purple-500/30 transition-colors"
          >
            <Sparkles size={13} />
            <span>Nino</span>
          </button>

          {active && (active.warnings ?? 0) > 0 && !active.kicked && (
            <span
              title="Nino warned you. One more inappropriate message and you're kicked out!"
              className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
            >
              <ShieldAlert size={12} />
              Warning 1/2
            </span>
          )}

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <PomodoroTimer />

            <div ref={bgMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Customize wallpaper"
                title="Customize Nino wallpaper"
                onClick={() => setBgMenuOpen((o) => !o)}
                className={`rounded-full p-1.5 sm:p-2 transition-colors ${
                  bgImage
                    ? 'text-pink-500 bg-pink-50/80 dark:bg-pink-500/15 hover:bg-pink-100 dark:hover:bg-pink-500/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500'
                }`}
              >
                <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {bgMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Theme Wallpaper"
                  className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl space-y-3 z-50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Theme Wallpaper
                    </span>
                    {bgImage && (
                      <button
                        type="button"
                        onClick={() => setBgImage(null)}
                        className="text-[11px] font-medium text-slate-400 hover:text-pink-500 transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBgImage(null)}
                      className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                        !bgImage
                          ? 'border-pink-400 bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
                      }`}
                    >
                      <span>None</span>
                      {!bgImage && <Check size={13} />}
                    </button>

                    {WALLPAPER_PRESETS.map((preset) => {
                      const selected = bgImage === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setBgImage(preset.id)}
                          className={`group relative overflow-hidden rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                            selected
                              ? 'border-pink-400 ring-1 ring-pink-400 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-pink-300'
                          }`}
                        >
                          <span
                            className="pointer-events-none absolute inset-0 bg-cover bg-[position:50%_18%] opacity-55 group-hover:opacity-75 transition-opacity"
                            style={{
                              backgroundImage: preset.file
                                ? `url("${preset.file}"), ${preset.fallback}`
                                : preset.fallback,
                            }}
                          />
                          <span className="relative flex items-center justify-between gap-1 drop-shadow-xs">
                            <span className="truncate">{preset.label}</span>
                            {selected && <Check size={13} className="shrink-0 text-pink-600" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {bgImage && (
                    <div className="space-y-1 pt-0.5 border-t border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Visibility</span>
                        <span className="tabular-nums text-pink-500">{Math.round(bgOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.65}
                        step={0.05}
                        value={bgOpacity}
                        onChange={(e) => setBgOpacity(Number(e.target.value))}
                        className="w-full accent-pink-500 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label={muted ? 'Unmute Nino' : 'Mute Nino'}
              aria-pressed={muted}
              onClick={toggleMute}
              className="shrink-0 rounded-full p-1.5 sm:p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button
              type="button"
              aria-label="Toggle theme"
              onClick={toggleTheme}
              className="shrink-0 rounded-full p-1.5 sm:p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 active:scale-90 transition-all duration-300"
            >
              <div className="relative h-4 w-4 sm:h-5 sm:w-5">
                <Sun
                  className={`w-full h-full absolute inset-0 transition-all duration-300 ${
                    dark ? 'rotate-0 scale-100 opacity-100 text-amber-400' : '-rotate-90 scale-0 opacity-0'
                  }`}
                />
                <Moon
                  className={`w-full h-full absolute inset-0 transition-all duration-300 ${
                    dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
                  }`}
                />
              </div>
            </button>
          </div>
        </header>

        {messages.length === 0 && !busy ? (
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3 px-6 pb-8">
            <NinoAvatar size="lg" onClick={() => playNinoVoice('hmph')} />
            <div className="space-y-1 text-center max-w-2xl">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-semibold tracking-tight [text-shadow:0_1px_2px_rgba(255,255,255,0.95)] dark:[text-shadow:0_1px_3px_rgba(2,6,23,0.95)]">
                What do you want to learn? Don't make me wait.
              </h1>
              <p className="text-sm md:text-base text-slate-700 dark:text-slate-200 [text-shadow:0_1px_2px_rgba(255,255,255,0.95)] dark:[text-shadow:0_1px_3px_rgba(2,6,23,0.95)]">
                Ask a topic, upload a PDF handout, or paste notes and screenshots for quizzes and flashcards.
              </p>
            </div>
            <div className="w-full max-w-2xl md:max-w-3xl mt-1">{inputBar}</div>
          </div>
        ) : (
          <>
            <div className="relative z-10 flex-1 overflow-y-auto">
              <div className="mx-auto max-w-3xl md:max-w-4xl px-4 sm:px-6 pt-4 pb-16 space-y-4">
                {messages.map((m) => {
                  if (m.role === 'user') {
                    return (
                      <div key={m.id} className="flex flex-col items-end gap-2">
                        {m.pdf && (
                          <div className="inline-flex items-center gap-2 rounded-xl border border-purple-200 dark:border-purple-500/30 bg-white/90 dark:bg-slate-900/90 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 shadow-xs max-w-[75%]">
                            <FileText size={15} className="shrink-0 text-purple-500" />
                            <span className="truncate font-medium">{m.pdf.name}</span>
                            <span className="shrink-0 text-slate-400">
                              ({m.pdf.truncated ? `1–${m.pdf.extractedPages}/${m.pdf.pageCount}p` : `${m.pdf.pageCount}p`})
                            </span>
                          </div>
                        )}
                        {m.image && (
                          <img
                            src={m.image.previewUrl ?? `data:${m.image.mimeType};base64,${m.image.data}`}
                            alt="Uploaded study material"
                            className="max-h-60 max-w-[75%] rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm"
                          />
                        )}
                        <p className="max-w-[80%] rounded-2xl bg-pink-500 text-white px-4 py-2 text-sm md:text-base whitespace-pre-wrap break-words shadow-xs">{m.content}</p>
                      </div>
                    );
                  }
                  const saved = notes.some((n) => n.id === `note-${m.id}`);

                  return (
                    <div key={m.id} className="flex gap-3">
                      <NinoAvatar size="sm" onClick={() => playNinoVoice('hmph')} />
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div
                          className={`text-sm md:text-base leading-6 md:leading-7 break-words space-y-2.5 [&_h2]:text-base md:[&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-pink-600 dark:[&_h2]:text-pink-300 [&_h2]:pt-2 [&_h3]:text-sm md:[&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-purple-700 dark:[&_h3]:text-purple-300 [&_h3]:pt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_blockquote]:border-l-2 [&_blockquote]:border-purple-400 [&_blockquote]:pl-3 [&_code]:bg-slate-100/90 dark:[&_code]:bg-slate-800/90 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_pre]:overflow-x-auto [&_pre]:bg-slate-100/90 dark:[&_pre]:bg-slate-800/90 [&_pre]:p-3 [&_pre]:rounded ${
                            m.isWarning
                              ? 'rounded-2xl border border-amber-300/90 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/50 px-4 py-3 text-slate-900 dark:text-amber-100'
                              : resolvedBg
                                ? '[text-shadow:0_1px_2px_rgba(255,255,255,0.95)] dark:[text-shadow:0_1px_3px_rgba(2,6,23,0.95)]'
                                : ''
                          }`}
                        >
                          <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                            {normalizeMath(m.content)}
                          </ReactMarkdown>
                        </div>

                        {!m.isWarning && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveNote(m)}
                              disabled={saved}
                              className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 dark:border-purple-500/30 bg-white/85 dark:bg-slate-900/85 px-3 py-1 text-xs md:text-sm font-medium text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-pink-500 disabled:opacity-50 transition-colors"
                            >
                              <BookmarkPlus size={14} /> {saved ? 'Saved' : 'Save as Note'}
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadPdf(m)}
                              title="Download reviewer as PDF"
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 px-3 py-1 text-xs md:text-sm font-medium text-slate-600 dark:text-slate-300 hover:border-purple-300 hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                            >
                              <FileDown size={13} /> Save as PDF
                            </button>
                            {m.isStudyTopic && !active?.kicked && !m.quiz && (
                              <button
                                type="button"
                                onClick={() => void generate('quiz', m.id)}
                                disabled={!!generating[m.id]}
                                className="rounded-full border border-pink-300 bg-white/85 dark:bg-slate-900/85 px-3.5 py-1 text-xs md:text-sm font-medium text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-500/10 disabled:opacity-50 transition-colors"
                              >
                                {generating[m.id] === 'quiz' ? 'Writing quiz...' : 'Create quiz'}
                              </button>
                            )}
                            {m.isStudyTopic && !active?.kicked && !m.flashcards && (
                              <button
                                type="button"
                                onClick={() => void generate('flashcards', m.id)}
                                disabled={!!generating[m.id]}
                                className="rounded-full border border-purple-300 bg-white/85 dark:bg-slate-900/85 px-3.5 py-1 text-xs md:text-sm font-medium text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-500/10 disabled:opacity-50 transition-colors"
                              >
                                {generating[m.id] === 'flashcards' ? 'Making cards...' : 'Create flashcards'}
                              </button>
                            )}
                            {m.isStudyTopic && !active?.kicked && (
                              <button
                                type="button"
                                onClick={() =>
                                  void submitMessage(
                                    'Start a Feynman "Teach It Back" challenge on one key concept from this lesson.',
                                  )
                                }
                                disabled={busy || !!generating[m.id]}
                                className="rounded-full border border-emerald-300 bg-white/85 dark:bg-slate-900/85 px-3.5 py-1 text-xs md:text-sm font-medium text-emerald-600 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 disabled:opacity-50 transition-colors"
                              >
                                Teach it back
                              </button>
                            )}
                          </div>
                        )}

                        {genErrors[m.id] && <p className="text-xs md:text-sm text-red-500">Tch, that failed: {genErrors[m.id]}</p>}
                        {m.quiz && m.quiz.length > 0 && (
                          <QuizCard
                            questions={m.quiz}
                            onAnswer={(ok) => playNinoVoice(ok ? 'correct' : 'wrong')}
                            onFinish={handleQuizFinish}
                          />
                        )}
                        {m.flashcards && m.flashcards.length > 0 && (
                          <FlashcardCard cards={m.flashcards} onAskWhy={handleAskCardWhy} />
                        )}
                      </div>
                    </div>
                  );
                })}
                {busy && <ThinkingBubble />}
                <div ref={endRef} />
              </div>
            </div>
            <div className="relative z-10 w-full px-4 sm:px-6 pb-3">
              <div className="mx-auto max-w-2xl md:max-w-3xl">{inputBar}</div>
            </div>
          </>
        )}
      </main>

      <SubtitleOverlay />
    </div>
  );
}