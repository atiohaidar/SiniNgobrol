import { Hono } from 'hono';
import { Bindings, AppVariables } from '../types';
import { authMiddleware } from '../middleware/auth';
import {
  getDiscussionsWithStats,
  createDiscussion,
  updateDiscussionTitle,
  deleteDiscussion,
  getDiscussionById,
} from '../db/queries';

const discussions = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

discussions.use('*', authMiddleware);

discussions.get('/', async (c) => {
  const user = c.get('user');
  const items = await getDiscussionsWithStats(c.env.DB, user.id);
  return c.json(items);
});

discussions.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const title = String(body.title || '').trim();

  if (!title) {
    return c.json({ error: 'Judul diskusi wajib diisi' }, 400);
  }

  const discussion = await createDiscussion(c.env.DB, user.id, title);
  return c.json(discussion, 201);
});

discussions.put('/:id', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const title = String(body.title || '').trim();

  if (!title) {
    return c.json({ error: 'Judul diskusi wajib diisi' }, 400);
  }

  const success = await updateDiscussionTitle(c.env.DB, discussionId, user.id, title);
  if (!success) {
    return c.json({ error: 'Diskusi tidak ditemukan atau akses ditolak' }, 404);
  }

  return c.json({ success: true, id: discussionId, title });
});

discussions.delete('/:id', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');

  const success = await deleteDiscussion(c.env.DB, discussionId, user.id);
  if (!success) {
    return c.json({ error: 'Diskusi tidak ditemukan atau akses ditolak' }, 404);
  }

  return c.json({ success: true });
});

export default discussions;
