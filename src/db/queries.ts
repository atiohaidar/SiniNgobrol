import { Bindings, Discussion, Message, MessageReference, UserDB, Project } from '../types';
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

// Project queries
export async function getProjects(
  db: D1Database,
  userId: string
): Promise<Project[]> {
  const { results } = await db
    .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY name ASC')
    .bind(userId)
    .all<Project>();
  return results || [];
}

export async function createProject(
  db: D1Database,
  userId: string,
  name: string
): Promise<Project> {
  const id = generateId();
  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO projects (id, user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, userId, name, now, now)
    .run();
  
  return { id, user_id: userId, name, created_at: now, updated_at: now };
}

export async function deleteProject(
  db: D1Database,
  projectId: string,
  userId: string
): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM projects WHERE id = ? AND user_id = ?')
    .bind(projectId, userId)
    .run();
  return result.success;
}

// Discussion queries with question / unanswered stats calculation
export async function getDiscussionsWithStats(
  db: D1Database,
  userId: string
): Promise<Discussion[]> {
  const query = `
    SELECT 
      d.id, d.user_id, d.project_id, d.title, d.created_at, d.updated_at, d.ide_final_content, d.ide_final_updated_at,
      (SELECT COUNT(*) FROM messages m WHERE m.discussion_id = d.id AND m.type = 'question') as total_questions,
      (SELECT COUNT(*) FROM messages m WHERE m.discussion_id = d.id AND m.type = 'question' AND (SELECT COUNT(*) FROM messages ans WHERE ans.reply_to_id = m.id) = 0) as unanswered_questions
    FROM discussions d
    WHERE d.user_id = ?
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
  title: string,
  projectId: string | null = null
): Promise<Discussion> {
  const id = generateId();
  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO discussions (id, user_id, project_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, userId, projectId, title, now, now)
    .run();

  return {
    id,
    user_id: userId,
    project_id: projectId,
    title,
    created_at: now,
    updated_at: now,
    total_questions: 0,
    unanswered_questions: 0,
  };
}

export async function updateDiscussion(
  db: D1Database,
  discussionId: string,
  userId: string,
  title: string,
  projectId: string | null = null
): Promise<boolean> {
  const result = await db
    .prepare('UPDATE discussions SET title = ?, project_id = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(title, projectId, new Date().toISOString(), discussionId, userId)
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
  discussionId: string,
  filter: 'all' | 'unanswered' | 'answered' = 'all'
): Promise<Message[]> {
  let filterClause = '';
  const bindings: string[] = [discussionId];

  if (filter === 'unanswered') {
    filterClause = `AND m.type = 'question' AND (SELECT COUNT(*) FROM messages ans WHERE ans.reply_to_id = m.id) = 0`;
  } else if (filter === 'answered') {
    filterClause = `AND (
      (m.type = 'question' AND (SELECT COUNT(*) FROM messages ans WHERE ans.reply_to_id = m.id) > 0)
      OR 
      (m.reply_to_id IN (SELECT id FROM messages q WHERE q.discussion_id = ? AND q.type = 'question'))
    )`;
    bindings.push(discussionId);
  }

  // Fetch messages with reply_to_content
  const messagesQuery = `
    SELECT 
      m.id, m.discussion_id, m.type, m.content, m.reply_to_id, m.created_at, m.updated_at, m.is_edited,
      p.content as reply_to_content,
      (SELECT COUNT(*) FROM messages ans WHERE ans.reply_to_id = m.id) as answers_count
    FROM messages m
    LEFT JOIN messages p ON m.reply_to_id = p.id
    WHERE m.discussion_id = ? ${filterClause}
    ORDER BY m.created_at ASC
  `;

  // Fetch all references for messages in this discussion
  const referencesQuery = `
    SELECT r.id, r.message_id, r.url, r.title, r.created_at
    FROM message_references r
    JOIN messages m ON r.message_id = m.id
    WHERE m.discussion_id = ?
    ORDER BY r.created_at ASC
  `;

  const [messagesRes, referencesRes] = await db.batch([
    db.prepare(messagesQuery).bind(...bindings),
    db.prepare(referencesQuery).bind(discussionId)
  ]);

  const rawMessages = messagesRes.results || [];
  const messages: Message[] = rawMessages as any as Message[];

  if (messages.length === 0) return [];

  const rawReferences = referencesRes.results || [];
  const references: MessageReference[] = rawReferences as any as MessageReference[];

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

  await db.batch([
    db
      .prepare(
        'INSERT INTO messages (id, discussion_id, type, content, reply_to_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(id, discussionId, type, content, replyToId, now),
    db
      .prepare('UPDATE discussions SET updated_at = ? WHERE id = ?')
      .bind(now, discussionId)
  ]);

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

export async function updateMessage(
  db: D1Database,
  messageId: string,
  discussionId: string,
  content: string
): Promise<boolean> {
  const now = new Date().toISOString();
  // Batch the message update and discussion timestamp update
  const results = await db.batch([
    db
      .prepare("UPDATE messages SET content = ?, updated_at = ?, is_edited = 1 WHERE id = ? AND discussion_id = ?")
      .bind(content, now, messageId, discussionId),
    db
      .prepare('UPDATE discussions SET updated_at = ? WHERE id = ?')
      .bind(now, discussionId)
  ]);
  
  return results[0].success;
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

// Ide Final queries
export async function getIdeFinal(
  db: D1Database,
  discussionId: string,
  userId: string
): Promise<{ content: string | null; updated_at: string | null }> {
  const row = await db
    .prepare('SELECT ide_final_content, ide_final_updated_at FROM discussions WHERE id = ? AND user_id = ?')
    .bind(discussionId, userId)
    .first<{ ide_final_content: string | null; ide_final_updated_at: string | null }>();

  if (!row) return { content: null, updated_at: null };
  return { content: row.ide_final_content, updated_at: row.ide_final_updated_at };
}

export async function saveIdeFinal(
  db: D1Database,
  discussionId: string,
  userId: string,
  content: string
): Promise<boolean> {
  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE discussions SET ide_final_content = ?, ide_final_updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(content, now, discussionId, userId)
    .run();
  return result.success;
}
