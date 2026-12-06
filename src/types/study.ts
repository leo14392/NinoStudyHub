export type Expression = 'idle' | 'thinking' | 'explaining' | 'proud';

export type VisualType = 'flow' | 'list' | 'compare' | 'formula';

export interface Slide {
  title: string;
  visualType: VisualType;
  points: string[];
  narration: string;
  expression: Expression;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface StudyPack {
  slides: Slide[];
  quiz: QuizQuestion[];
  flashcards: Flashcard[];
}

export interface Message {
  id: string;
  role: 'user' | 'nino';
  content: string;
  createdAt: number;
  study?: StudyPack;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  sourceChatId?: string;
  createdAt: number;
}
