import { Hono } from 'hono';
import { Bindings, AppVariables } from '../types';
import { authMiddleware } from '../middleware/auth';
import {
  getProjects,
  createProject,
  deleteProject
} from '../db/queries';

const projects = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

projects.use('*', authMiddleware);

projects.get('/', async (c) => {
  const user = c.get('user');
  const items = await getProjects(c.env.DB, user.id);
  return c.json(items);
});

projects.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || '').trim();

  if (!name) {
    return c.json({ error: 'Nama project wajib diisi' }, 400);
  }

  const project = await createProject(c.env.DB, user.id, name);
  return c.json(project, 201);
});

projects.delete('/:id', async (c) => {
  const user = c.get('user');
  const projectId = c.req.param('id');

  const success = await deleteProject(c.env.DB, projectId, user.id);
  if (!success) {
    return c.json({ error: 'Project tidak ditemukan atau akses ditolak' }, 404);
  }

  return c.json({ success: true });
});

export default projects;
