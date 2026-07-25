import { api } from './api.js';
import { SidebarManager } from './sidebar.js';
import { ChatManager } from './chat.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Global modal close button handler (for 'X' in top-right of Win98 modals)
  document.querySelectorAll('.modal-close-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('.win98-modal-overlay');
      if (modal) modal.style.display = 'none';
    });
  });

  // Verify auth session
  let currentUser = null;
  try {
    const authData = await api.getMe();
    if (!authData || !authData.user) {
      window.location.href = '/login.html';
      return;
    }
    currentUser = authData.user;
  } catch (err) {
    window.location.href = '/login.html';
    return;
  }

  // Update status bar username
  const statusUserEl = document.getElementById('status-user-info');
  if (statusUserEl) {
    statusUserEl.textContent = `User: ${currentUser.username}`;
  }

  // Status bar update callback
  function handleStatsUpdate(stats) {
    const statusDiscussionEl = document.getElementById('status-discussion-info');
    const statusModeEl = document.getElementById('status-mode-info');

    if (statusDiscussionEl) {
      statusDiscussionEl.textContent = `Diskusi: ${stats.discussionTitle} | ${stats.totalQuestions} Pertanyaan | ${stats.unansweredQuestions} Belum Dijawab`;
    }

    if (statusModeEl) {
      statusModeEl.textContent = `SiniNgobrol v1.0 | Mode: ${stats.mode.toUpperCase()}`;
    }
  }

  // Initialize Chat Manager
  const chatManager = new ChatManager(handleStatsUpdate);

  // Initialize Sidebar Manager
  const sidebarManager = new SidebarManager((selectedDiscussion) => {
    chatManager.setDiscussion(selectedDiscussion);
  });

  // Load initial discussions
  await sidebarManager.loadDiscussions();

  // Menu / Toolbar Logout button
  const logoutBtnEl = document.getElementById('btn-logout');
  if (logoutBtnEl) {
    logoutBtnEl.addEventListener('click', async () => {
      if (confirm('Apakah Anda yakin ingin keluar?')) {
        await api.logout();
        window.location.href = '/login.html';
      }
    });
  }

  // Help / About menu
  const helpBtnEl = document.getElementById('btn-help');
  if (helpBtnEl) {
    helpBtnEl.addEventListener('click', () => {
      const alertModal = document.getElementById('modal-alert');
      const alertMsg = document.getElementById('modal-alert-msg');
      if (alertModal && alertMsg) {
        alertMsg.innerHTML = `
          <b>SiniNgobrol v1.0</b> — Brainstorming metode Socrates.<br><br>
          • Mengumpulkan pertanyaan terlebih dahulu.<br>
          • Klik pertanyaan untuk menjawab (Reply).<br>
          • Pesan tanpa reply di mode Jawab otomatis menjadi Ide.<br>
          • Tambahkan referensi link pada jawaban.<br>
          • Export hasil diskusi ke format Markdown / Text.
        `;
        alertModal.style.display = 'flex';
      }
    });
  }
});
