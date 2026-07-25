import { api } from './api.js';

export class SidebarManager {
  constructor(onSelectDiscussion) {
    this.discussions = [];
    this.activeDiscussionId = null;
    this.onSelectDiscussion = onSelectDiscussion;

    this.containerEl = document.getElementById('discussion-list');
    this.toolbarNewBtnEl = document.getElementById('btn-new-discussion');
    this.sidebarNewBtnEl = document.getElementById('btn-sidebar-new');
    this.sidebarDeleteBtnEl = document.getElementById('btn-sidebar-delete');

    // Modal elements for New Discussion
    this.modalEl = document.getElementById('modal-new-discussion');
    this.inputTitleEl = document.getElementById('input-discussion-title');
    this.modalConfirmBtnEl = document.getElementById('modal-btn-confirm-discussion');
    this.modalCancelBtnEl = document.getElementById('modal-btn-cancel-discussion');

    this.initEvents();
  }

  initEvents() {
    const openModal = () => this.openNewDiscussionModal();

    if (this.toolbarNewBtnEl) this.toolbarNewBtnEl.addEventListener('click', openModal);
    if (this.sidebarNewBtnEl) this.sidebarNewBtnEl.addEventListener('click', openModal);

    if (this.sidebarDeleteBtnEl) {
      this.sidebarDeleteBtnEl.addEventListener('click', () => this.handleDeleteDiscussion());
    }

    if (this.modalCancelBtnEl) {
      this.modalCancelBtnEl.addEventListener('click', () => this.closeNewDiscussionModal());
    }

    if (this.modalConfirmBtnEl) {
      this.modalConfirmBtnEl.addEventListener('click', () => this.submitNewDiscussionModal());
    }

    if (this.inputTitleEl) {
      this.inputTitleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitNewDiscussionModal();
        } else if (e.key === 'Escape') {
          this.closeNewDiscussionModal();
        }
      });
    }
  }

  openNewDiscussionModal() {
    if (this.modalEl && this.inputTitleEl) {
      this.inputTitleEl.value = '';
      this.modalEl.style.display = 'flex';
      setTimeout(() => this.inputTitleEl.focus(), 50);
    }
  }

  closeNewDiscussionModal() {
    if (this.modalEl) {
      this.modalEl.style.display = 'none';
    }
  }

  async submitNewDiscussionModal() {
    const title = this.inputTitleEl ? this.inputTitleEl.value.trim() : '';
    if (!title) {
      alert('Judul diskusi tidak boleh kosong');
      return;
    }

    try {
      const newDiscussion = await api.createDiscussion(title);
      this.closeNewDiscussionModal();
      await this.loadDiscussions();
      this.selectDiscussion(newDiscussion.id);
    } catch (err) {
      alert('Gagal membuat diskusi: ' + err.message);
    }
  }

  async loadDiscussions() {
    try {
      this.discussions = await api.getDiscussions();
      this.render();

      if (this.discussions.length > 0 && !this.activeDiscussionId) {
        this.selectDiscussion(this.discussions[0].id);
      } else if (this.discussions.length === 0) {
        this.activeDiscussionId = null;
        if (this.onSelectDiscussion) {
          this.onSelectDiscussion(null);
        }
      }
    } catch (err) {
      console.error('Failed to load discussions:', err);
    }
  }

  selectDiscussion(id) {
    this.activeDiscussionId = id;
    this.render();

    const selected = this.discussions.find((d) => d.id === id);
    if (this.onSelectDiscussion) {
      this.onSelectDiscussion(selected);
    }
  }

  async handleDeleteDiscussion() {
    if (!this.activeDiscussionId) {
      alert('Pilih diskusi yang ingin dihapus terlebih dahulu.');
      return;
    }

    const current = this.discussions.find((d) => d.id === this.activeDiscussionId);
    const confirmDelete = confirm(`Apakah Anda yakin ingin menghapus diskusi "${current ? current.title : ''}"?`);
    if (!confirmDelete) return;

    try {
      await api.deleteDiscussion(this.activeDiscussionId);
      this.activeDiscussionId = null;
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal menghapus diskusi: ' + err.message);
    }
  }

  render() {
    if (!this.containerEl) return;

    if (this.discussions.length === 0) {
      this.containerEl.innerHTML = `
        <div style="padding: 16px; text-align: center; color: #808080;">
          (Belum ada diskusi)<br>
          <small>Klik "+ Diskusi Baru" untuk memulai.</small>
        </div>
      `;
      return;
    }

    this.containerEl.innerHTML = this.discussions
      .map((d) => {
        const isActive = d.id === this.activeDiscussionId;
        const totalQ = d.total_questions || 0;
        const unansQ = d.unanswered_questions || 0;

        let statusText = `${totalQ} pertanyaan`;
        if (unansQ > 0) {
          statusText += ` | <span class="meta-text has-unanswered">${unansQ} belum dijawab</span>`;
        } else if (totalQ > 0) {
          statusText += ` | semua terjawab`;
        }

        const dateStr = d.created_at ? new Date(d.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

        return `
          <div class="discussion-item ${isActive ? 'active' : ''}" data-id="${d.id}">
            <div class="discussion-title">📁 ${escapeHtml(d.title)}</div>
            <div class="meta-text">${statusText}</div>
            <div class="time-text">${dateStr}</div>
          </div>
        `;
      })
      .join('');

    // Attach click handlers
    this.containerEl.querySelectorAll('.discussion-item').forEach((item) => {
      item.addEventListener('click', () => {
        const id = item.getAttribute('data-id');
        if (id) this.selectDiscussion(id);
      });
    });
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
