import type { Message, StudyPack } from '../types/study';

export async function askNino(
  prompt: string,
  history: Message[],
  memory: string,
): Promise<{ reply: string; study: StudyPack }> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      memory,
      history: history.map((m) => ({ role: m.role === 'nino' ? 'assistant' : 'user', content: m.content })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return {
    reply: String(data.reply ?? ''),
    study: {
      slides: Array.isArray(data.slides) ? data.slides : [],
      quiz: Array.isArray(data.quiz) ? data.quiz : [],
      flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
    },
  };
}
