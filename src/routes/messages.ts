import { Hono } from 'hono';
import { Bindings, AppVariables, MessageType } from '../types';
import { authMiddleware } from '../middleware/auth';
import {
  getDiscussionById,
  getMessagesByDiscussion,
  createMessage,
  deleteMessage,
} from '../db/queries';

const messages = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

messages.use('*', authMiddleware);

messages.get('/:id/messages', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const filter = c.req.query('filter') || 'all';

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  let allMessages = await getMessagesByDiscussion(c.env.DB, discussionId);

  if (filter === 'unanswered') {
    // Only return questions that have 0 answers
    const unansweredQuestionIds = new Set(
      allMessages
        .filter((m) => m.type === 'question' && (m.answers_count === 0 || !m.answers_count))
        .map((m) => m.id)
    );
    allMessages = allMessages.filter(
      (m) => unansweredQuestionIds.has(m.id) || (m.reply_to_id && unansweredQuestionIds.has(m.reply_to_id))
    );
  } else if (filter === 'answered') {
    // Only return questions that have at least 1 answer and their answers
    const answeredQuestionIds = new Set(
      allMessages
        .filter((m) => m.type === 'question' && m.answers_count && m.answers_count > 0)
        .map((m) => m.id)
    );
    allMessages = allMessages.filter(
      (m) => answeredQuestionIds.has(m.id) || (m.reply_to_id && answeredQuestionIds.has(m.reply_to_id))
    );
  }

  return c.json(allMessages);
});

messages.post('/:id/messages', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const content = String(body.content || '').trim();
  const mode = String(body.mode || 'jawab').toLowerCase(); // 'tanya' or 'jawab'
  const replyToId = body.reply_to_id ? String(body.reply_to_id) : null;

  if (!content) {
    return c.json({ error: 'Pesan tidak boleh kosong' }, 400);
  }

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  let type: MessageType = 'idea';
  let finalReplyToId: string | null = null;

  if (mode === 'tanya') {
    type = 'question';
    finalReplyToId = null;
  } else {
    // Mode jawab
    if (replyToId) {
      type = 'answer';
      finalReplyToId = replyToId;
    } else {
      // If no question target selected in Jawab mode -> automatically an Idea!
      type = 'idea';
      finalReplyToId = null;
    }
  }

  const message = await createMessage(c.env.DB, discussionId, type, content, finalReplyToId);

  // If initial references provided in payload
  if (Array.isArray(body.references) && body.references.length > 0) {
    const { addMessageReference } = await import('../db/queries');
    for (const ref of body.references) {
      if (ref.url) {
        const newRef = await addMessageReference(c.env.DB, message.id, ref.url, ref.title);
        message.references = message.references || [];
        message.references.push(newRef);
      }
    }
  }

  return c.json(message, 201);
});

messages.delete('/:id/messages/:msgId', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const msgId = c.req.param('msgId');

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  const success = await deleteMessage(c.env.DB, msgId, discussionId);
  if (!success) {
    return c.json({ error: 'Pesan tidak ditemukan' }, 404);
  }

  return c.json({ success: true });
});

export default messages;
