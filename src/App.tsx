import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  BookmarkPlus, Menu, MessageSquare, PanelLeftClose, PanelLeftOpen,
  Plus, Send, Trash2, Video, X, HelpCircle, StickyNote,
} from 'lucide-react';
import type { ChatSession, Expression, Message, StudyNote } from './types/study';

type Tab = 'chat' | 'quiz' | 'video';

const LINES: Record<Expression, string> = {
  idle: "Hmph. Ask something already — don't make me wait!",
  thinking: "Hold on, I'm thinking... don't rush me!",
  explaining: "Listen up. I'm not saying this twice!",
  proud: '...Not bad. Don\'t let it go to your head.',
};

const EXPR_STYLE: Record<Expression, string> = {
  idle: 'from-pink-500 to-purple-400',
  thinking: 'from-purple-400 to-slate-500 animate-pulse',
  explaining: 'from-pink-500 to-rose-400',
  proud: 'from-pink-400 to-yellow-300',
};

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
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue] as const;
}

function NinoAvatar({ expression, className = '' }: { expression: Expression; className?: string }) {
  const [failedFor, setFailedFor] = useState<Expression[]>([]);
  const failed = failedFor.includes(expression);
  return failed ? (
    <div
      className={`bg-gradient-to-br ${EXPR_STYLE[expression]} flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-pink-500/30 ${className}`}
      aria-label={`Nino (${expression})`}
    >
      N
    </div>
  ) : (
    <img
      src={`/assets/${expression}.png`}
      alt={`Nino (${expression})`}
      onError={() => setFailedFor((f) => [...f, expression])}
      className={`object-cover ${className}`}
    />
  );
}

function ExpressionBadge({ expression }: { expression: Expression }) {
  return (
    <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-purple-400/20 text-purple-300 border border-purple-400/30">
      {expression}
    </span>
  );
}

const glass = 'bg-slate-900/80 backdrop-blur-md border border-pink-500/20';

export default function App() {
  const [chats, setChats] = useLocalStorage<ChatSession[]>('chats', []);
  const [notes, setNotes] = useLocalStorage<StudyNote[]>('notes', []);
  useLocalStorage<unknown[]>('quizzes', []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('chat');
  const [expression, setExpression] = useState<Expression>('idle');
  const [input, setInput] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sideTab, setSideTab] = useState<'history' | 'notes'>('history');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const active = chats.find((c) => c.id === activeId) ?? null;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [active?.messages.length, busy]);

  const updateChat = (id: string, fn: (c: ChatSession) => ChatSession) =>
    setChats((cs) => cs.map((c) => (c.id === id ? fn(c) : c)));

  const newChat = () => {
    setActiveId(null);
    setTab('chat');
    setDrawerOpen(false);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    const userMsg: Message = { id: uid(), role: 'user', content: text, createdAt: Date.now() };
    let chatId = activeId;
    if (!chatId) {
      chatId = uid();
      const session: ChatSession = {
        id: chatId,
        title: text.slice(0, 40),
        messages: [userMsg],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setChats((cs) => [session, ...cs]);
      setActiveId(chatId);
    } else {
      updateChat(chatId, (c) => ({ ...c, messages: [...c.messages, userMsg], updatedAt: Date.now() }));
    }
    const targetId = chatId;
    setBusy(true);
    setExpression('thinking');
    // Temporary mock response
    timers.current.push(
      window.setTimeout(() => {
        const reply: Message = {
          id: uid(),
          role: 'nino',
          createdAt: Date.now(),
          content: `Hmph, fine. Here's the short version of **${text}**:\n\n1. Understand the core idea first.\n2. Practice with a small example.\n3. Review it tomorrow.\n\n> Don't make me repeat this twice!`,
        };
        updateChat(targetId, (c) => ({ ...c, messages: [...c.messages, reply], updatedAt: Date.now() }));
        setBusy(false);
        setExpression('explaining');
        timers.current.push(window.setTimeout(() => setExpression('idle'), 4000));
      }, 1000),
    );
  };

  const saveNote = (m: Message) => {
    if (notes.some((n) => n.id === `note-${m.id}`)) return;
    const title = m.content.replace(/[#*>`_]/g, '').trim().split('\n')[0].slice(0, 40) || 'Note';
    setNotes((ns) => [
      { id: `note-${m.id}`, title, content: m.content, sourceChatId: activeId ?? undefined, createdAt: Date.now() },
      ...ns,
    ]);
    setExpression('proud');
    timers.current.push(window.setTimeout(() => setExpression('idle'), 3000));
  };

  const deleteChat = (id: string) => {
    setChats((cs) => cs.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const sidebarBody = (
    <div className="flex flex-col h-full min-h-0">
      <button
        onClick={newChat}
        className="m-3 flex items-center justify-center gap-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white py-2 font-medium"
      >
        <Plus size={16} /> New chat
      </button>
      <div className="flex mx-3 mb-2 text-sm rounded-lg overflow-hidden border border-pink-500/20">
        {(['history', 'notes'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSideTab(s)}
            className={`flex-1 py-1.5 ${sideTab === s ? 'bg-pink-500/20 text-pink-300' : 'text-slate-400'}`}
          >
            {s === 'history' ? 'Chat History' : 'Saved Notes'}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
        {sideTab === 'history' ? (
          chats.length === 0 ? (
            <p className="text-sm text-slate-500">No chats yet.</p>
          ) : (
            chats.map((c) => (
              <div
                key={c.id}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer text-sm ${
                  c.id === activeId ? 'bg-pink-500/20 text-pink-200' : 'hover:bg-slate-800 text-slate-300'
                }`}
                onClick={() => { setActiveId(c.id); setTab('chat'); setDrawerOpen(false); }}
              >
                <MessageSquare size={14} className="shrink-0" />
                <span className="truncate flex-1">{c.title}</span>
                <button
                  aria-label="Delete chat"
                  onClick={(e) => { e.stopPropagation(); deleteChat(c.id); }}
                  className="text-slate-500 hover:text-pink-400"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )
        ) : notes.length === 0 ? (
          <p className="text-sm text-slate-500">No notes saved. Hit "Save as Note" on a reply.</p>
        ) : (
          notes.map((n) => (
            <details key={n.id} className="rounded-lg bg-slate-800/60 p-2 text-sm text-slate-300">
              <summary className="cursor-pointer flex items-center gap-2">
                <StickyNote size={14} className="text-purple-300 shrink-0" />
                <span className="truncate flex-1">{n.title}</span>
                <button
                  aria-label="Delete note"
                  onClick={() => setNotes((ns) => ns.filter((x) => x.id !== n.id))}
                  className="text-slate-500 hover:text-pink-400"
                >
                  <Trash2 size={14} />
                </button>
              </summary>
              <div className="mt-2 space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
                <ReactMarkdown>{n.content}</ReactMarkdown>
              </div>
            </details>
          ))
        )}
      </div>
    </div>
  );

  const tabs: { id: Tab; label: string; icon: typeof MessageSquare }[] = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'quiz', label: 'Quiz', icon: HelpCircle },
    { id: 'video', label: 'Video', icon: Video },
  ];

  return (
    <div className="h-dvh flex flex-col md:flex-row bg-[#0f172a] text-slate-100 overflow-hidden">
      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 ${glass} border-y-0 border-l-0 transition-all ${
          sidebarCollapsed ? 'w-0 overflow-hidden border-r-0' : 'w-72'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile header */}
      <header className={`md:hidden flex items-center gap-3 px-3 py-2 ${glass} border-x-0 border-t-0`}>
        <button aria-label="Open menu" onClick={() => setDrawerOpen(true)} className="text-pink-300">
          <Menu size={22} />
        </button>
        <NinoAvatar expression={expression} className="w-10 h-10 rounded-full shrink-0" />
        <div className="min-w-0 flex-1">
          <ExpressionBadge expression={expression} />
          <p className="text-xs text-slate-300 truncate">{LINES[expression]}</p>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className={`w-4/5 max-w-xs h-full flex flex-col ${glass}`}>
            <div className="flex justify-end p-2">
              <button aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="text-slate-400">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 min-h-0">{sidebarBody}</div>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Center workspace */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col">
        <div className="hidden md:flex items-center gap-2 px-3 py-2 border-b border-pink-500/20">
          <button
            aria-label="Toggle sidebar"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="text-pink-300"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>
          <h1 className="font-semibold text-pink-300">NinoStudyHub</h1>
          <div className="ml-auto flex gap-1">
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1 rounded-lg text-sm ${tab === id ? 'bg-pink-500 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {(!active || active.messages.length === 0) && (
                <div className="text-center text-slate-400 mt-10">
                  <p className="text-pink-300 text-lg font-semibold">What are we studying?</p>
                  <p className="text-sm">Ask me anything. And try to keep up, okay?</p>
                </div>
              )}
              {active?.messages.map((m) => {
                const saved = notes.some((n) => n.id === `note-${m.id}`);
                return (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                        m.role === 'user' ? 'bg-pink-500 text-white' : `${glass} text-slate-100`
                      }`}
                    >
                      {m.role === 'user' ? (
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      ) : (
                        <>
                          <div className="space-y-2 break-words [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-purple-400 [&_blockquote]:pl-3 [&_blockquote]:text-purple-300 [&_code]:bg-slate-800 [&_code]:px-1 [&_code]:rounded [&_pre]:overflow-x-auto">
                            <ReactMarkdown>{m.content}</ReactMarkdown>
                          </div>
                          <button
                            onClick={() => saveNote(m)}
                            disabled={saved}
                            className="mt-2 flex items-center gap-1 text-xs text-purple-300 hover:text-pink-300 disabled:opacity-50"
                          >
                            <BookmarkPlus size={14} />
                            {saved ? 'Saved' : 'Save as Note'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {busy && <p className="text-sm text-purple-300 animate-pulse">Nino is thinking...</p>}
              <div ref={endRef} />
            </div>
            <form onSubmit={send} className={`flex gap-2 p-3 ${glass} border-x-0 border-b-0`}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Nino..."
                className="flex-1 min-w-0 rounded-xl bg-slate-800 px-4 py-2 text-base outline-none focus:ring-2 ring-pink-500/60"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="rounded-xl bg-pink-500 px-4 text-white disabled:opacity-40"
              >
                <Send size={18} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400 p-6 text-center">
            {tab === 'quiz' ? "Quiz mode is coming soon. Study first, then I'll test you!" : 'Video mode is coming soon.'}
          </div>
        )}

        {/* Mobile bottom nav */}
        <nav className={`md:hidden flex ${glass} border-x-0 border-b-0`}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 flex flex-col items-center py-2 text-xs ${tab === id ? 'text-pink-400' : 'text-slate-500'}`}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
      </main>

      {/* Desktop character stage */}
      <aside className={`hidden md:flex flex-col items-center justify-center gap-4 w-72 shrink-0 p-6 ${glass} border-y-0 border-r-0`}>
        <NinoAvatar expression={expression} className="w-48 h-48 rounded-3xl" />
        <ExpressionBadge expression={expression} />
        <p className="text-center text-sm text-slate-300">{LINES[expression]}</p>
      </aside>
    </div>
  );
}
