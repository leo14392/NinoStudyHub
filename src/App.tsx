import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, FormEvent, MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  BookmarkPlus, Brain, Moon, NotebookText, PanelLeftClose, PanelLeftOpen,
  Paperclip, Plus, Search, Send, Sparkles, Sun, Trash2, Volume2, VolumeX, X,
} from 'lucide-react';
import type { ChatSession, ImageAttachment, Message, StudyNote } from './types/study';
import { askNino, generateFlashcards, generateQuiz } from './lib/api';
import { isNinoMuted, playNinoVoice, setNinoMuted } from './utils/ninoAudio';
import { compressImage } from './utils/compressImage';
import NinoAvatar from './components/NinoAvatar';
import QuizCard from './components/QuizCard';
import FlashcardCard from './components/FlashcardCard';
import ThinkingBubble from './components/ThinkingBubble';
import SubtitleOverlay from './components/SubtitleOverlay';
import PomodoroTimer from './components/PomodoroTimer';

type Panel = 'chats' | 'notes' | 'memory';

const uid = () => crypto.randomUUID();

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
      // Ignore storage quota errors when many images are cached
    }
  }, [key, value]);
  return [value, setValue] as const;
}

const isToday = (ts: number) => new Date(ts).toDateString() === new Date().toDateString();

export default function App() {
  const [chats, setChats] = useLocalStorage<ChatSession[]>('chats', []);
  const [notes, setNotes] = useLocalStorage<StudyNote[]>('notes', []);
  const [memory, setMemory] = useLocalStorage<string>('memory', '');
  const [dark, setDark] = useLocalStorage<boolean>('dark', false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>('chats');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<ImageAttachment | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [muted, setMuted] = useState(isNinoMuted);
  const [generating, setGenerating] = useState<Record<string, 'quiz' | 'flashcards'>>({});
  const [genErrors, setGenErrors] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    setPanel('chats');
    setDrawerOpen(false);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 1024, 0.78);
      setAttachedImage(compressed);
    } catch {
      // Ignore invalid image files
    } finally {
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
    try {
      const compressed = await compressImage(file, 1024, 0.78);
      setAttachedImage(compressed);
    } catch {
      // Ignore invalid clipboard image
    }
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    const currentImage = attachedImage;
    if ((!text && !currentImage) || busy) return;

    setInput('');
    setAttachedImage(null);

    const now = Date.now();
    const displayContent = text || "Explain what's in this image.";
    const userMsg: Message = {
      id: uid(),
      role: 'user',
      content: displayContent,
      ...(currentImage ? { image: currentImage } : {}),
      createdAt: now,
    };
    const history = active?.messages ?? [];
    let chatId = activeId;
    if (!chatId) {
      chatId = uid();
      const session: ChatSession = {
        id: chatId,
        title: (text || 'Image study').slice(0, 40),
        messages: [userMsg],
        createdAt: now,
        updatedAt: now,
      };
      setChats((cs) => [session, ...cs]);
      setActiveId(chatId);
    } else {
      updateChat(chatId, (c) => ({ ...c, messages: [...c.messages, userMsg], updatedAt: now }));
    }
    const targetId = chatId;
    setBusy(true);
    let reply: Message;
    try {
      const { reply: content, isStudyTopic } = await askNino(
        displayContent,
        history,
        memory,
        currentImage ?? undefined,
      );
      reply = { id: uid(), role: 'nino', content, createdAt: Date.now(), isStudyTopic };
      if (isStudyTopic) playNinoVoice('intro');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown error';
      reply = { id: uid(), role: 'nino', content: `Tch, I couldn't reach my notes: ${msg}. Try again.`, createdAt: Date.now() };
    }
    updateChat(targetId, (c) => ({ ...c, messages: [...c.messages, reply], updatedAt: Date.now() }));
    setBusy(false);
  };

  const generate = async (kind: 'quiz' | 'flashcards', messageId: string) => {
    if (!active || generating[messageId]) return;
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
    const title = m.content.replace(/[#*>`_]/g, '').trim().split('\n')[0].slice(0, 40) || 'Note';
    setNotes((ns) => [{ id, title, content: m.content, sourceChatId: activeId ?? undefined, createdAt: Date.now() }, ...ns]);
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

  const navBtn = (p: Panel, label: string, Icon: typeof Plus) => (
    <button
      onClick={() => { setPanel(p); setSearching(false); }}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
        panel === p && !searching
          ? 'bg-pink-50 text-pink-600 font-medium dark:bg-pink-500/15 dark:text-pink-300'
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
      }`}
    >
      <Icon size={16} /> {label}
    </button>
  );

  const sidebar = (
    <div className="flex flex-col h-full min-h-0 p-3 gap-1">
      <div className="flex items-center gap-2.5 px-1.5 py-1 mb-2">
        <NinoAvatar size="sm" onClick={() => playNinoVoice('hmph')} />
        <div className="leading-tight">
          <span className="font-semibold text-sm block">Nino</span>
          <span className="text-[11px] text-slate-400">Study Tutor</span>
        </div>
        <button
          aria-label="Collapse sidebar"
          onClick={() => (drawerOpen ? setDrawerOpen(false) : setCollapsed(true))}
          className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors"
        >
          {drawerOpen ? <X size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <button
        onClick={newChat}
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
      >
        <Plus size={16} /> New chat
      </button>
      <button
        onClick={() => { setSearching(true); setPanel('chats'); }}
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
          searching
            ? 'bg-pink-50 text-pink-600 font-medium dark:bg-pink-500/15 dark:text-pink-300'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
        }`}
      >
        <Search size={16} /> Search chats
      </button>
      {navBtn('notes', 'Notes', NotebookText)}
      {navBtn('memory', 'Memory', Brain)}

      <div className="flex-1 overflow-y-auto mt-2 space-y-2">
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
            {groups.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">No chats yet.</p>}
            {groups.map((g) => (
              <div key={g.label}>
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.label}</p>
                {g.items.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => { setActiveId(c.id); setDrawerOpen(false); }}
                    className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors ${
                      c.id === activeId ? 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate flex-1">{c.title}</span>
                    <button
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
            <p className="px-3 py-2 text-xs text-slate-400">No notes yet. Use "Save as Note" on a reply.</p>
          ) : (
            notes.map((n) => (
              <details key={n.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-sm">
                <summary className="flex items-center gap-2 cursor-pointer">
                  <span className="truncate flex-1">{n.title}</span>
                  <button aria-label="Delete note" onClick={() => setNotes((ns) => ns.filter((x) => x.id !== n.id))} className="text-slate-400 hover:text-pink-500">
                    <Trash2 size={14} />
                  </button>
                </summary>
                <div className="mt-2 space-y-2 text-xs [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{n.content}</ReactMarkdown>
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
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm outline-none focus:border-pink-400"
            />
          </div>
        )}
      </div>
    </div>
  );

  const inputBar = (
    <div className="space-y-2">
      {attachedImage && (
        <div className="inline-flex items-center gap-2.5 rounded-2xl border border-pink-200 dark:border-pink-500/30 bg-pink-50/80 dark:bg-pink-500/10 p-1.5 pr-3">
          <img
            src={attachedImage.previewUrl ?? `data:${attachedImage.mimeType};base64,${attachedImage.data}`}
            alt="Attachment preview"
            className="h-12 w-12 rounded-xl object-cover border border-pink-200/70 dark:border-pink-500/20"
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
            <X size={14} />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => void send(e)}
        className="flex items-center gap-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-4 pr-2 py-2 shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus-within:border-pink-400 transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          aria-label="Attach image"
          title="Upload or paste an image"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 disabled:opacity-40 transition-colors"
        >
          <Paperclip size={18} />
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPaste={(e) => void handlePaste(e)}
          placeholder={attachedImage ? 'Ask about this image...' : 'Ask anything or paste an image'}
          className="flex-1 min-w-0 bg-transparent text-sm sm:text-base outline-none"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={busy || (!input.trim() && !attachedImage)}
          className="rounded-full bg-pink-500 p-2 text-white hover:bg-pink-600 disabled:opacity-40 transition-colors"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );

  const messages = active?.messages ?? [];

  return (
    <div className="h-dvh flex bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-hidden">
      <aside className={`hidden md:block shrink-0 bg-slate-50/90 dark:bg-slate-900/90 border-r border-slate-200 dark:border-slate-800 transition-all duration-200 overflow-hidden ${collapsed ? 'w-0 border-r-0' : 'w-72'}`}>
        <div className="w-72 h-full">{sidebar}</div>
      </aside>

      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-4/5 max-w-xs h-full bg-slate-50 dark:bg-slate-900">{sidebar}</div>
          <div className="flex-1 bg-black/40" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 backdrop-blur-sm">
          <button
            aria-label="Open sidebar"
            onClick={() => { setDrawerOpen(true); setCollapsed(false); }}
            className={`rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors ${collapsed ? '' : 'md:hidden'}`}
          >
            <PanelLeftOpen size={18} />
          </button>
          <button
            type="button"
            onClick={() => playNinoVoice('hmph')}
            className="inline-flex items-center gap-1.5 rounded-full bg-purple-100/90 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 px-3 py-1 text-xs sm:text-sm font-medium hover:bg-purple-200/80 dark:hover:bg-purple-500/30 transition-colors"
          >
            <Sparkles size={13} />
            Nino
          </button>
          <div className="ml-auto flex items-center gap-2.5">
            <PomodoroTimer />
            <button
              type="button"
              aria-label={muted ? 'Unmute Nino' : 'Mute Nino'}
              aria-pressed={muted}
              onClick={toggleMute}
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-pink-500 transition-colors"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </header>

        {messages.length === 0 && !busy ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 pb-10">
            <NinoAvatar size="lg" onClick={() => playNinoVoice('hmph')} />
            <div className="space-y-1 text-center max-w-xl">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">What do you want to learn? Don't make me wait.</h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Ask a topic, paste notes or formulas, or attach a screenshot for quizzes and flashcards.
              </p>
            </div>
            <div className="w-full max-w-2xl mt-1">{inputBar}</div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-6">
                {messages.map((m) => {
                  if (m.role === 'user') {
                    return (
                      <div key={m.id} className="flex flex-col items-end gap-2">
                        {m.image && (
                          <img
                            src={m.image.previewUrl ?? `data:${m.image.mimeType};base64,${m.image.data}`}
                            alt="Uploaded study material"
                            className="max-h-60 max-w-[75%] rounded-2xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm"
                          />
                        )}
                        <p className="max-w-[85%] rounded-2xl bg-pink-500 text-white px-4 py-2 text-sm whitespace-pre-wrap break-words">{m.content}</p>
                      </div>
                    );
                  }
                  const saved = notes.some((n) => n.id === `note-${m.id}`);
                  return (
                    <div key={m.id} className="flex gap-3">
                      <NinoAvatar size="sm" onClick={() => playNinoVoice('hmph')} />
                      <div className="min-w-0 flex-1 space-y-4">
                        <div className="text-sm leading-relaxed break-words space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-purple-400 [&_blockquote]:pl-3 [&_code]:bg-slate-100 dark:[&_code]:bg-slate-800 [&_code]:px-1 [&_code]:rounded [&_pre]:overflow-x-auto [&_pre]:bg-slate-100 dark:[&_pre]:bg-slate-800 [&_pre]:p-2 [&_pre]:rounded">
                          <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{m.content}</ReactMarkdown>
                        </div>
                        <button
                          onClick={() => saveNote(m)}
                          disabled={saved}
                          className="flex items-center gap-1 text-xs text-purple-500 hover:text-pink-500 disabled:opacity-50"
                        >
                          <BookmarkPlus size={14} /> {saved ? 'Saved' : 'Save as Note'}
                        </button>
                        {m.isStudyTopic && (!m.quiz || !m.flashcards) && (
                          <div className="flex flex-wrap gap-2">
                            {!m.quiz && (
                              <button
                                onClick={() => void generate('quiz', m.id)}
                                disabled={!!generating[m.id]}
                                className="rounded-full border border-pink-300 px-4 py-1.5 text-sm text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-500/10 disabled:opacity-50"
                              >
                                {generating[m.id] === 'quiz' ? 'Writing quiz...' : 'Create quiz'}
                              </button>
                            )}
                            {!m.flashcards && (
                              <button
                                onClick={() => void generate('flashcards', m.id)}
                                disabled={!!generating[m.id]}
                                className="rounded-full border border-purple-300 px-4 py-1.5 text-sm text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-500/10 disabled:opacity-50"
                              >
                                {generating[m.id] === 'flashcards' ? 'Making cards...' : 'Create flashcards'}
                              </button>
                            )}
                          </div>
                        )}
                        {genErrors[m.id] && <p className="text-sm text-red-500">Tch, that failed: {genErrors[m.id]}</p>}
                        {m.quiz && m.quiz.length > 0 && (
                          <QuizCard
                            questions={m.quiz}
                            onAnswer={(ok) => playNinoVoice(ok ? 'correct' : 'wrong')}
                            onFinish={(score, total) => {
                              const percentage = (score / total) * 100;
                              if (percentage >= 80) {
                                playNinoVoice('praise');
                              }
                            }}
                          />
                        )}
                        {m.flashcards && m.flashcards.length > 0 && <FlashcardCard cards={m.flashcards} />}
                      </div>
                    </div>
                  );
                })}
                {busy && <ThinkingBubble />}
                <div ref={endRef} />
              </div>
            </div>
            <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 pr-16 pb-4">{inputBar}</div>
          </>
        )}
      </main>

      <button
        type="button"
        aria-label="Toggle theme"
        onClick={toggleTheme}
        className="fixed bottom-4 right-4 z-30 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 shadow-md hover:border-pink-400 hover:text-pink-500 active:scale-90 transition-all duration-300"
      >
        <div className="relative h-[18px] w-[18px]">
          <Sun
            size={18}
            className={`absolute inset-0 transition-all duration-300 ${
              dark ? 'rotate-0 scale-100 opacity-100 text-amber-400' : '-rotate-90 scale-0 opacity-0'
            }`}
          />
          <Moon
            size={18}
            className={`absolute inset-0 transition-all duration-300 ${
              dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
            }`}
          />
        </div>
      </button>

      <SubtitleOverlay />
    </div>
  );
}