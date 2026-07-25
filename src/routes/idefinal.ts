import { Hono } from 'hono';
import { Bindings, AppVariables } from '../types';
import { authMiddleware } from '../middleware/auth';
import { getDiscussionById, getIdeFinal, saveIdeFinal, getMessagesByDiscussion } from '../db/queries';

const ideFinalRoute = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

ideFinalRoute.use('*', authMiddleware);

// GET — Retrieve the ide final content for a discussion
ideFinalRoute.get('/:id/ide-final', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  const data = await getIdeFinal(c.env.DB, discussionId, user.id);
  return c.json({
    content: data.content || '',
    updated_at: data.updated_at,
  });
});

// PUT — Save the ide final content
ideFinalRoute.put('/:id/ide-final', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const content = body.content != null ? String(body.content) : '';

  const discussion = await getDiscussionById(c.env.DB, discussionId, user.id);
  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  const success = await saveIdeFinal(c.env.DB, discussionId, user.id, content);
  if (!success) {
    return c.json({ error: 'Gagal menyimpan Ide Final' }, 500);
  }

  return c.json({ success: true });
});

// POST — Generate a markdown skeleton from the chat discussion (Import dari Chat)
ideFinalRoute.post('/:id/ide-final/import', async (c) => {
  const user = c.get('user');
  const discussionId = c.req.param('id');

  const [discussion, messages] = await Promise.all([
    getDiscussionById(c.env.DB, discussionId, user.id),
    getMessagesByDiscussion(c.env.DB, discussionId)
  ]);

  if (!discussion) {
    return c.json({ error: 'Diskusi tidak ditemukan' }, 404);
  }

  const questions = messages.filter((m) => m.type === 'question');
  const ideas = messages.filter((m) => m.type === 'idea');
  const answersMap = new Map<string, typeof messages>();

  messages
    .filter((m) => m.type === 'answer' && m.reply_to_id)
    .forEach((ans) => {
      const qId = ans.reply_to_id!;
      if (!answersMap.has(qId)) {
        answersMap.set(qId, []);
      }
      answersMap.get(qId)!.push(ans);
    });

  let md = `# ${discussion.title} — Ide Final\n\n`;
  md += `## Ringkasan\n\n`;
  md += `(Tulis ringkasan akhir kamu di sini...)\n\n`;

  if (questions.length > 0) {
    md += `## Pertanyaan & Jawaban Kunci\n\n`;
    questions.forEach((q) => {
      const answers = answersMap.get(q.id) || [];
      md += `### ❓ ${q.content}\n\n`;

      if (answers.length === 0) {
        md += `> *(Belum dijawab)*\n\n`;
      } else {
        answers.forEach((ans) => {
          md += `> **Jawaban**: ${ans.content}\n`;
          if (ans.references && ans.references.length > 0) {
            md += `>\n> **Referensi**:\n`;
            ans.references.forEach((ref) => {
              md += `> - [${ref.title || ref.url}](${ref.url})\n`;
            });
          }
          md += `\n`;
        });
      }
    });
  }

  if (ideas.length > 0) {
    md += `## Ide & Catatan\n\n`;
    ideas.forEach((idea) => {
      md += `- ${idea.content}\n`;
    });
    md += `\n`;
  }

  md += `## Kesimpulan\n\n`;
  md += `(Tulis kesimpulan akhir kamu di sini...)\n`;

  return c.json({ content: md });
});

export default ideFinalRoute;
