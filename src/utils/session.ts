import { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { Bindings, Session, User } from '../types';
import { generateId } from './crypto';

const COOKIE_NAME = 'siningobrol_session';
const SESSION_DURATION_DAYS = 30;

export async function createSession<E extends { Bindings: Bindings }>(
  c: Context<E>,
  userId: string
): Promise<Session> {
  const sessionId = generateId();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);
  const expiresAtIso = expiresAt.toISOString();

  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)'
  ).bind(sessionId, userId, expiresAtIso).run();

  const isHttps = c.req.url ? c.req.url.startsWith('https://') : false;

  setCookie(c, COOKIE_NAME, sessionId, {
    path: '/',
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60,
  });

  return {
    id: sessionId,
    user_id: userId,
    expires_at: expiresAtIso,
    created_at: now.toISOString(),
  };
}

export async function getSession<E extends { Bindings: Bindings }>(
  c: Context<E>
): Promise<{ user: User; session: Session } | null> {
  const sessionId = getCookie(c, COOKIE_NAME);
  if (!sessionId) return null;

  const result = await c.env.DB.prepare(
    `SELECT s.id as session_id, s.user_id, s.expires_at, s.created_at as session_created,
            u.id as user_id, u.username, u.created_at as user_created
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.id = ? AND s.expires_at > datetime('now')`
  ).bind(sessionId).first<any>();

  if (!result) return null;

  return {
    user: {
      id: result.user_id,
      username: result.username,
      created_at: result.user_created,
    },
    session: {
      id: result.session_id,
      user_id: result.user_id,
      expires_at: result.expires_at,
      created_at: result.session_created,
    },
  };
}

export async function destroySession<E extends { Bindings: Bindings }>(
  c: Context<E>
): Promise<void> {
  const sessionId = getCookie(c, COOKIE_NAME);
  if (sessionId) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run();
  }
  deleteCookie(c, COOKIE_NAME, { path: '/' });
}

export async function purgeExpiredSessions(db: D1Database): Promise<number> {
  const result = await db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  return result.meta?.changes || 0;
}
