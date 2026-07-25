import { Context, Next } from 'hono';
import { Bindings, AppVariables } from '../types';
import { getSession } from '../utils/session';

export async function authMiddleware(
  c: Context<{ Bindings: Bindings; Variables: AppVariables }>,
  next: Next
) {
  const sessionData = await getSession(c);
  if (!sessionData) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  c.set('user', sessionData.user);
  c.set('session', sessionData.session);
  await next();
}
