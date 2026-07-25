export interface Bindings {
  DB: D1Database;
}

export interface User {
  id: string;
  username: string;
  created_at: string;
}

export interface UserDB extends User {
  password_hash: string;
  salt: string;
}

export interface Session {
  id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
}

export interface Discussion {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  total_questions?: number;
  unanswered_questions?: number;
}

export type MessageType = 'question' | 'answer' | 'idea';

export interface MessageReference {
  id: string;
  message_id: string;
  url: string;
  title: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  discussion_id: string;
  type: MessageType;
  content: string;
  reply_to_id: string | null;
  created_at: string;
  reply_to_content?: string | null;
  references?: MessageReference[];
  answers_count?: number;
}

export interface AppVariables {
  user: User;
  session: Session;
}
