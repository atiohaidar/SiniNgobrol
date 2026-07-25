import { Hono } from 'hono';
import { Bindings, AppVariables } from '../types';
import { authMiddleware } from '../middleware/auth';
import { addMessageReference, deleteMessageReference } from '../db/queries';

const references = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

references.use('/messages/*', authMiddleware);
references.use('/references/*', authMiddleware);

references.post('/messages/:msgId/references', async (c) => {
  const msgId = c.req.param('msgId');
  const body = await c.req.json().catch(() => ({}));
  const url = String(body.url || '').trim();
  const title = body.title ? String(body.title).trim() : undefined;

  if (!url) {
    return c.json({ error: 'URL referensi wajib diisi' }, 400);
  }

  // Ensure URL has http/https protocol
  let finalUrl = url;
  if (!/^https?:\/\//i.test(finalUrl)) {
    finalUrl = 'https://' + finalUrl;
  }

  const newRef = await addMessageReference(c.env.DB, msgId, finalUrl, title);
  return c.json(newRef, 201);
});

references.delete('/references/:refId', async (c) => {
  const refId = c.req.param('refId');
  const success = await deleteMessageReference(c.env.DB, refId);

  if (!success) {
    return c.json({ error: 'Referensi tidak ditemukan' }, 404);
  }

  return c.json({ success: true });
});

export default references;
