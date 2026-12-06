export type Expression = 'idle' | 'thinking' | 'explaining' | 'proud';

export interface Message {
  id: string;
  role: 'user' | 'nino';
  content: string;
  createdAt: number;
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
