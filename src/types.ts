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

export interface Project {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Discussion {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
  ide_final_content?: string | null;
  ide_final_updated_at?: string | null;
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
  updated_at?: string;
  is_edited?: boolean;
  reply_to_content?: string | null;
  references?: MessageReference[];
  answers_count?: number;
}

export interface AppVariables {
  user: User;
  session: Session;
}
