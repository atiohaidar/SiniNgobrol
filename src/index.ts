import { Hono } from 'hono';
import { Bindings, AppVariables } from './types';
import auth from './routes/auth';
import discussions from './routes/discussions';
import messages from './routes/messages';
import references from './routes/references';
import exportRoute from './routes/export';

const app = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

// API routes
app.route('/api/auth', auth);
app.route('/api/discussions', discussions);
app.route('/api/discussions', messages);
app.route('/api', references);
app.route('/api/discussions', exportRoute);

// Fallback for spa routing / static asset handling
app.get('/api/health', (c) => c.json({ status: 'ok', app: 'SiniNgobrol' }));

export default app;
