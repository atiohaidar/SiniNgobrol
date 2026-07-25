import { Hono } from 'hono';
import { Bindings, AppVariables } from '../types';
import { getUserByUsername, createUser } from '../db/queries';
import { generateSalt, hashPassword, verifyPassword } from '../utils/crypto';
import { createSession, destroySession, getSession, purgeExpiredSessions } from '../utils/session';

const auth = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

auth.post('/register', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const username = String(body.username || '').trim();
  const password = String(body.password || '').trim();

  if (!username || !password) {
    return c.json({ error: 'Username dan password wajib diisi' }, 400);
  }

  if (username.length < 3) {
    return c.json({ error: 'Username minimal 3 karakter' }, 400);
  }

  if (password.length < 4) {
    return c.json({ error: 'Password minimal 4 karakter' }, 400);
  }

  const existing = await getUserByUsername(c.env.DB, username);
  if (existing) {
    return c.json({ error: 'Username sudah digunakan' }, 400);
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const userId = await createUser(c.env.DB, username, passwordHash, salt);

  const session = await createSession(c, userId);

  return c.json({
    user: { id: userId, username, created_at: session.created_at },
  });
});

auth.post('/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const username = String(body.username || '').trim();
  const password = String(body.password || '').trim();

  if (!username || !password) {
    return c.json({ error: 'Username dan password wajib diisi' }, 400);
  }

  const user = await getUserByUsername(c.env.DB, username);
  if (!user) {
    return c.json({ error: 'Username atau password salah' }, 401);
  }

  const isValid = await verifyPassword(password, user.salt, user.password_hash);
  if (!isValid) {
    return c.json({ error: 'Username atau password salah' }, 401);
  }

  const session = await createSession(c, user.id);
  purgeExpiredSessions(c.env.DB).catch(() => {});

  return c.json({
    user: { id: user.id, username: user.username, created_at: user.created_at },
  });
});

auth.post('/logout', async (c) => {
  await destroySession(c);
  purgeExpiredSessions(c.env.DB).catch(() => {});
  return c.json({ success: true });
});

auth.get('/me', async (c) => {
  const sessionData = await getSession(c);
  if (!sessionData) {
    return c.json({ user: null });
  }
  return c.json({ user: sessionData.user });
});

export default auth;
