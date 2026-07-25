import { api } from './api.js';
import { SidebarManager } from './sidebar.js';
import { ChatManager } from './chat.js';
import { ContextMenuManager } from './contextmenu.js';
import { IdeFinalManager } from './idefinal.js';

export function showConfirm(message, title = 'BahasIde - Konfirmasi', iconId = 'icon-warning') {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-confirm');
    const titleEl = document.getElementById('modal-confirm-title');
    const msgEl = document.getElementById('modal-confirm-msg');
    const iconEl = document.getElementById('modal-confirm-icon');
    const btnYes = document.getElementById('modal-confirm-btn-yes');
    const btnNo = document.getElementById('modal-confirm-btn-no');
    const btnClose = document.getElementById('modal-confirm-close-top');

    if (!modal || !btnYes || !btnNo) {
      resolve(window.confirm(message));
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.innerHTML = message;
    if (iconEl) {
      if (iconId.startsWith('icon-')) {
        iconEl.innerHTML = `<svg class="win98-icon" style="width: 28px; height: 28px;"><use href="#${iconId}"/></svg>`;
      } else {
        iconEl.textContent = iconId;
      }
    }

    modal.style.display = 'flex';

    function cleanup(result) {
      modal.style.display = 'none';
      btnYes.removeEventListener('click', onYes);
      btnNo.removeEventListener('click', onNo);
      if (btnClose) btnClose.removeEventListener('click', onNo);
      resolve(result);
    }

    function onYes() { cleanup(true); }
    function onNo() { cleanup(false); }

    btnYes.addEventListener('click', onYes);
    btnNo.addEventListener('click', onNo);
    if (btnClose) btnClose.addEventListener('click', onNo);
  });
}

let toastTimer = null;
export function showToast(message, iconId = 'icon-info', durationMs = 2500) {
  const toastEl = document.getElementById('win98-toast');
  const msgEl = document.getElementById('toast-message');
  const iconEl = document.getElementById('toast-icon');

  if (!toastEl || !msgEl) return;

  msgEl.textContent = message;
  if (iconEl) {
    iconEl.innerHTML = `<use href="#${iconId}"/>`;
  }

  toastEl.style.display = 'flex';

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.style.display = 'none';
  }, durationMs);
}

export function showPrompt(message, title = 'BahasIde - Prompt', iconId = 'icon-info', defaultValue = '') {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-prompt');
    const titleEl = document.getElementById('modal-prompt-title');
    const msgEl = document.getElementById('modal-prompt-msg');
    const inputEl = document.getElementById('modal-prompt-input');
    const iconEl = document.getElementById('modal-prompt-icon');
    const btnOk = document.getElementById('modal-prompt-btn-ok');
    const btnCancel = document.getElementById('modal-prompt-btn-cancel');
    const btnClose = document.getElementById('modal-prompt-close-top');

    if (!modal || !btnOk || !btnCancel || !inputEl) {
      resolve(window.prompt(message, defaultValue));
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.innerHTML = message;
    if (iconEl) {
      if (iconId.startsWith('icon-')) {
        iconEl.innerHTML = `<svg class="win98-icon" style="width: 28px; height: 28px;"><use href="#${iconId}"/></svg>`;
      } else {
        iconEl.textContent = iconId;
      }
    }
    inputEl.value = defaultValue;

    modal.style.display = 'flex';
    inputEl.focus();

    function cleanup(result) {
      modal.style.display = 'none';
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', onCancel);
      if (btnClose) btnClose.removeEventListener('click', onCancel);
      resolve(result);
    }

    function onOk() { cleanup(inputEl.value); }
    function onCancel() { cleanup(null); }

    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', onCancel);
    if (btnClose) btnClose.addEventListener('click', onCancel);
  });
}

window.showConfirm = showConfirm;
window.showToast = showToast;
window.showPrompt = showPrompt;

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
      statusModeEl.textContent = `BahasIde v1.0 | Mode: ${stats.mode.toUpperCase()}`;
    }
  }

  // Initialize Chat Manager
  const chatManager = new ChatManager(handleStatsUpdate);

  // Initialize Ide Final Manager
  const ideFinalManager = new IdeFinalManager(chatManager);
  chatManager.ideFinalManager = ideFinalManager;

  // Initialize Sidebar Manager
  const sidebarManager = new SidebarManager((selectedDiscussion) => {
    // Close Ide Final if open when switching discussions
    if (ideFinalManager.isOpen) {
      ideFinalManager.close();
    }
    chatManager.setDiscussion(selectedDiscussion);
  });

  // Initialize Custom Win98 Context Menu (Right Click)
  const contextMenuManager = new ContextMenuManager(sidebarManager, chatManager);

  // Load initial discussions
  await sidebarManager.loadDiscussions();

  // Menu / Toolbar Logout button & Alt+Q Shortcut
  const logoutBtnEl = document.getElementById('btn-logout');
  const triggerLogout = async () => {
    const confirmed = await showConfirm(
      'Apakah Anda yakin ingin <b>Logout / Keluar dari Akun</b> BahasIde?',
      'BahasIde - Konfirmasi Logout Akun',
      'icon-logout'
    );
    if (confirmed) {
      try {
        await api.logout();
      } catch (err) {
        console.error('Logout error:', err);
      }
      window.location.href = '/login.html';
    }
  };

  if (logoutBtnEl) {
    logoutBtnEl.addEventListener('click', (e) => {
      e.preventDefault();
      triggerLogout();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 'q' || e.key === 'Q')) {
      e.preventDefault();
      triggerLogout();
    }
  });

  // Help / About menu
  const helpBtnEl = document.getElementById('btn-help');
  if (helpBtnEl) {
    helpBtnEl.addEventListener('click', () => {
      const alertModal = document.getElementById('modal-alert');
      const alertMsg = document.getElementById('modal-alert-msg');
      if (alertModal && alertMsg) {
        alertMsg.innerHTML = `
          <b>BahasIde v1.0</b> — Brainstorming metode Socrates.<br><br>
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
