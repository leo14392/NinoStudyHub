export type Expression = 'idle' | 'thinking' | 'explaining' | 'proud';

export interface ImageAttachment {
  data: string;
  mimeType: string;
  previewUrl?: string;
}

export interface PdfAttachment {
  name: string;
  pageCount: number;
  extractedPages: number;
  text: string;
  truncated?: boolean;
}

export type QuizQuestionType = 'mcq' | 'tf' | 'identification';

export interface QuizQuestion {
  type?: QuizQuestionType;
  question: string;
  options: string[];
  answerIndex: number;
  answerText?: string;
  acceptableAnswers?: string[];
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
  pdf?: PdfAttachment;
  createdAt: number;
  isStudyTopic?: boolean;
  isWarning?: boolean;
  quiz?: QuizQuestion[];
  flashcards?: Flashcard[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  warnings?: number;
  kicked?: boolean;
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