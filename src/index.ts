import { Hono } from 'hono';
import { Bindings, AppVariables } from './types';
import auth from './routes/auth';
import discussions from './routes/discussions';
import messages from './routes/messages';
import references from './routes/references';
import exportRoute from './routes/export';
import projectsRoute from './routes/projects';
import ideFinalRoute from './routes/idefinal';

const app = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

// API routes
app.route('/api/auth', auth);
app.route('/api/projects', projectsRoute);
app.route('/api/discussions', discussions);
app.route('/api/discussions', messages);
app.route('/api', references);
app.route('/api/discussions', exportRoute);
app.route('/api/discussions', ideFinalRoute);

// Fallback for spa routing / static asset handling
app.get('/api/health', (c) => c.json({ status: 'ok', app: 'BahasIde' }));

export default app;
