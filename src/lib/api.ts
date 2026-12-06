import type { Flashcard, ImageAttachment, Message, QuizQuestion } from '../types/study';

async function post(body: object): Promise<Record<string, unknown>> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

const stripPreview = (img?: ImageAttachment) =>
  img ? { data: img.data, mimeType: img.mimeType } : undefined;

const toHistory = (messages: Message[]) =>
  messages.map((m) => ({
    role: m.role === 'nino' ? 'assistant' : 'user',
    content: m.content,
    ...(m.image ? { image: stripPreview(m.image) } : {}),
  }));

export async function askNino(
  prompt: string,
  history: Message[],
  memory: string,
  image?: ImageAttachment,
): Promise<{ reply: string; isStudyTopic: boolean }> {
  const data = await post({
    mode: 'chat',
    prompt,
    memory,
    history: toHistory(history),
    ...(image ? { image: stripPreview(image) } : {}),
  });
  return { reply: String(data.reply ?? ''), isStudyTopic: data.isStudyTopic === true };
}

export async function generateQuiz(lesson: Message[]): Promise<QuizQuestion[]> {
  const data = await post({ mode: 'quiz', prompt: 'Make the quiz now.', history: toHistory(lesson) });
  if (!Array.isArray(data.quiz) || data.quiz.length === 0) throw new Error('No quiz came back.');
  return data.quiz as QuizQuestion[];
}

export async function generateFlashcards(lesson: Message[]): Promise<Flashcard[]> {
  const data = await post({ mode: 'flashcards', prompt: 'Make the flashcards now.', history: toHistory(lesson) });
  if (!Array.isArray(data.flashcards) || data.flashcards.length === 0) throw new Error('No flashcards came back.');
  return data.flashcards as Flashcard[];
}