
export type NoteType = 'speech' | 'clinical-history';

export interface AIResults {
  enhancedText?: string;
  keyPoints?: string[];
  tasks?: string[];
  clinicalHistory?: string; // For clinical history notes
  summary?: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface Conversation {
  id: string;
  name: string;
  createdAt: string;
  type: NoteType;
  audioUrl?: string;
  transcription?: string;
  aiResults?: AIResults;
  chatHistory?: ChatMessage[];
}