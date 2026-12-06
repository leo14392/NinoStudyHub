export type Expression = 'idle' | 'thinking' | 'explaining' | 'proud';

export interface ImageAttachment {
  data: string;
  mimeType: string;
  previewUrl?: string;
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

export interface Message {
  id: string;
  role: 'user' | 'nino';
  content: string;
  image?: ImageAttachment;
  createdAt: number;
  isStudyTopic?: boolean;
  quiz?: QuizQuestion[];
  flashcards?: Flashcard[];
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