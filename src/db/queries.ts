import { Bindings, Discussion, Message, MessageReference, UserDB } from '../types';
import { generateId } from '../utils/crypto';

// User queries
export async function createUser(
  db: D1Database,
  username: string,
  passwordHash: string,
  salt: string
): Promise<string> {
  const id = generateId();
  await db
    .prepare('INSERT INTO users (id, username, password_hash, salt) VALUES (?, ?, ?, ?)')
    .bind(id, username, passwordHash, salt)
    .run();
  return id;
}

export async function getUserByUsername(
  db: D1Database,
  username: string
): Promise<UserDB | null> {
  return await db
    .prepare('SELECT * FROM users WHERE username = ?')
    .bind(username)
    .first<UserDB>();
}

// Discussion queries with question / unanswered stats calculation
export async function getDiscussionsWithStats(
  db: D1Database,
  userId: string
): Promise<Discussion[]> {
  const query = `
    SELECT 
      d.id, d.user_id, d.title, d.created_at, d.updated_at,
      COUNT(DISTINCT CASE WHEN m.type = 'question' THEN m.id END) as total_questions,
      COUNT(DISTINCT CASE WHEN m.type = 'question' AND ans.reply_to_id IS NULL THEN m.id END) as unanswered_questions
    FROM discussions d
    LEFT JOIN messages m ON d.id = m.discussion_id
    LEFT JOIN (
      SELECT DISTINCT reply_to_id FROM messages WHERE type = 'answer' AND reply_to_id IS NOT NULL
    ) ans ON m.id = ans.reply_to_id
    WHERE d.user_id = ?
    GROUP BY d.id
    ORDER BY d.updated_at DESC
  `;

  const { results } = await db.prepare(query).bind(userId).all<Discussion>();
  return results || [];
}

export async function getDiscussionById(
  db: D1Database,
  discussionId: string,
  userId: string
): Promise<Discussion | null> {
  return await db
    .prepare('SELECT * FROM discussions WHERE id = ? AND user_id = ?')
    .bind(discussionId, userId)
    .first<Discussion>();
}

export async function createDiscussion(
  db: D1Database,
  userId: string,
  title: string
): Promise<Discussion> {
  const id = generateId();
  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO discussions (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, userId, title, now, now)
    .run();

  return {
    id,
    user_id: userId,
    title,
    created_at: now,
    updated_at: now,
    total_questions: 0,
    unanswered_questions: 0,
  };
}

export async function updateDiscussionTitle(
  db: D1Database,
  discussionId: string,
  userId: string,
  title: string
): Promise<boolean> {
  const result = await db
    .prepare("UPDATE discussions SET title = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?")
    .bind(title, discussionId, userId)
    .run();
  return result.success;
}

export async function deleteDiscussion(
  db: D1Database,
  discussionId: string,
  userId: string
): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM discussions WHERE id = ? AND user_id = ?')
    .bind(discussionId, userId)
    .run();
  return result.success;
}

// Message queries
export async function getMessagesByDiscussion(
  db: D1Database,
  discussionId: string
): Promise<Message[]> {
  // Fetch messages with reply_to_content
  const messagesQuery = `
    SELECT 
      m.id, m.discussion_id, m.type, m.content, m.reply_to_id, m.created_at,
      p.content as reply_to_content,
      (SELECT COUNT(*) FROM messages ans WHERE ans.reply_to_id = m.id) as answers_count
    FROM messages m
    LEFT JOIN messages p ON m.reply_to_id = p.id
    WHERE m.discussion_id = ?
    ORDER BY m.created_at ASC
  `;

  const { results: rawMessages } = await db.prepare(messagesQuery).bind(discussionId).all<any>();
  const messages: Message[] = rawMessages || [];

  if (messages.length === 0) return [];

  // Fetch all references for messages in this discussion
  const referencesQuery = `
    SELECT r.id, r.message_id, r.url, r.title, r.created_at
    FROM message_references r
    JOIN messages m ON r.message_id = m.id
    WHERE m.discussion_id = ?
    ORDER BY r.created_at ASC
  `;
  const { results: rawReferences } = await db.prepare(referencesQuery).bind(discussionId).all<MessageReference>();
  const references: MessageReference[] = rawReferences || [];

  // Map references to messages
  const refMap = new Map<string, MessageReference[]>();
  for (const ref of references) {
    if (!refMap.has(ref.message_id)) {
      refMap.set(ref.message_id, []);
    }
    refMap.get(ref.message_id)!.push(ref);
  }

  return messages.map((msg) => ({
    ...msg,
    references: refMap.get(msg.id) || [],
  }));
}

export async function createMessage(
  db: D1Database,
  discussionId: string,
  type: 'question' | 'answer' | 'idea',
  content: string,
  replyToId: string | null
): Promise<Message> {
  const id = generateId();
  const now = new Date().toISOString();

  await db
    .prepare(
      'INSERT INTO messages (id, discussion_id, type, content, reply_to_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(id, discussionId, type, content, replyToId, now)
    .run();

  // Touch discussion updated_at
  await db
    .prepare('UPDATE discussions SET updated_at = ? WHERE id = ?')
    .bind(now, discussionId)
    .run();

  let replyToContent: string | null = null;
  if (replyToId) {
    const parent = await db.prepare('SELECT content FROM messages WHERE id = ?').bind(replyToId).first<{ content: string }>();
    if (parent) replyToContent = parent.content;
  }

  return {
    id,
    discussion_id: discussionId,
    type,
    content,
    reply_to_id: replyToId,
    created_at: now,
    reply_to_content: replyToContent,
    references: [],
    answers_count: 0,
  };
}

export async function deleteMessage(
  db: D1Database,
  messageId: string,
  discussionId: string
): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM messages WHERE id = ? AND discussion_id = ?')
    .bind(messageId, discussionId)
    .run();
  return result.success;
}

// Reference queries
export async function addMessageReference(
  db: D1Database,
  messageId: string,
  url: string,
  title?: string
): Promise<MessageReference> {
  const id = generateId();
  const now = new Date().toISOString();
  const refTitle = title || null;

  await db
    .prepare(
      'INSERT INTO message_references (id, message_id, url, title, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(id, messageId, url, refTitle, now)
    .run();

  return {
    id,
    message_id: messageId,
    url,
    title: refTitle,
    created_at: now,
  };
}

export async function deleteMessageReference(
  db: D1Database,
  referenceId: string
): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM message_references WHERE id = ?')
    .bind(referenceId)
    .run();
  return result.success;
}
