import { Hono } from 'hono';
import { Bindings, AppVariables, MessageType } from '../types';
import { authMiddleware } from '../middleware/auth';
import {
  getDiscussionById,
  getMessagesByDiscussion,
  createMessage,
  deleteMessage,
  updateMessage,
  addMessageReference,
} from '../db/queries';

const messages = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

messages.use('*', authMiddleware);

messages.get('/:id/messages', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const filter = (c.req.query('filter') as 'all' | 'unanswered' | 'answered') || 'all';

  const [discussion, allMessages] = await Promise.all([
    getDiscussionById(c.env.DB, discussionId, user.id),
    getMessagesByDiscussion(c.env.DB, discussionId, filter)
  ]);

  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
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
    const insertPromises = body.references
      .filter((ref: any) => ref.url)
      .map((ref: any) => addMessageReference(c.env.DB, message.id, ref.url, ref.title));
      
    if (insertPromises.length > 0) {
      const newRefs = await Promise.all(insertPromises);
      message.references = message.references || [];
      message.references.push(...newRefs);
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

messages.put('/:id/messages/:msgId', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const msgId = c.req.param('msgId');
  const body = await c.req.json().catch(() => ({}));

  const content = String(body.content || '').trim();
  if (!content) {
    return c.json({ error: 'Pesan tidak boleh kosong' }, 400);
  }

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  const success = await updateMessage(c.env.DB, msgId, discussionId, content);
  if (!success) {
    return c.json({ error: 'Gagal mengedit pesan atau pesan tidak ditemukan' }, 404);
  }

  return c.json({ success: true });
});

export default messages;
