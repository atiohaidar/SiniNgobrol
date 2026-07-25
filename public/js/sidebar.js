import { api } from './api.js';

export class SidebarManager {
  constructor(onSelectDiscussion) {
    this.discussions = [];
    this.activeDiscussionId = null;
    this.searchQuery = '';
    this.onSelectDiscussion = onSelectDiscussion;

    this.containerEl = document.getElementById('discussion-list');
    this.searchInputEl = document.getElementById('sidebar-search-input');
    this.toolbarNewBtnEl = document.getElementById('btn-new-discussion');
    this.sidebarNewBtnEl = document.getElementById('btn-sidebar-new');
    this.sidebarDeleteBtnEl = document.getElementById('btn-sidebar-delete');
    this.toggleBtnEl = document.getElementById('btn-toggle-sidebar');
    this.sidebarEl = document.querySelector('.sidebar');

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

    if (this.toggleBtnEl && this.sidebarEl) {
      this.toggleBtnEl.addEventListener('click', () => {
        this.sidebarEl.classList.toggle('mobile-open');
      });
    }

    if (this.sidebarDeleteBtnEl) {
      this.sidebarDeleteBtnEl.addEventListener('click', () => this.handleDeleteDiscussion());
    }

    if (this.searchInputEl) {
      this.searchInputEl.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.render();
      });
    }

    if (this.modalCancelBtnEl) {
      this.modalCancelBtnEl.addEventListener('click', () => this.closeNewDiscussionModal());
    }

    if (this.modalConfirmBtnEl) {
      this.modalConfirmBtnEl.addEventListener('click', () => this.submitNewDiscussionModal());
    }

    if (this.containerEl) {
      this.containerEl.addEventListener('click', (e) => {
        const item = e.target.closest('.discussion-item');
        if (item) {
          const id = item.getAttribute('data-id');
          if (id) {
            this.selectDiscussion(id);
            if (this.sidebarEl) this.sidebarEl.classList.remove('mobile-open');
          }
        }
      });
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
      if (window.showToast) {
        window.showToast(`Diskusi "${title}" berhasil dibuat!`, 'icon-new-doc');
      }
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
      const alertMsg = document.getElementById('modal-alert-msg');
      const alertModal = document.getElementById('modal-alert');
      if (alertModal && alertMsg) {
        alertMsg.textContent = 'Pilih diskusi yang ingin dihapus terlebih dahulu.';
        alertModal.style.display = 'flex';
      } else {
        alert('Pilih diskusi yang ingin dihapus terlebih dahulu.');
      }
      return;
    }

    const current = this.discussions.find((d) => d.id === this.activeDiscussionId);
    const titleText = current ? current.title : '';
    const confirmDelete = window.showConfirm
      ? await window.showConfirm(`Apakah Anda yakin ingin menghapus diskusi <b>"${titleText}"</b>?`, 'SiniNgobrol - Hapus Diskusi', 'icon-trash')
      : confirm(`Apakah Anda yakin ingin menghapus diskusi "${titleText}"?`);
    
    if (!confirmDelete) return;

    try {
      await api.deleteDiscussion(this.activeDiscussionId);
      this.activeDiscussionId = null;
      if (window.showToast) {
        window.showToast(`Diskusi "${titleText}" berhasil dihapus`, 'icon-trash');
      }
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

    const listToRender = this.searchQuery
      ? this.discussions.filter((d) => d.title.toLowerCase().includes(this.searchQuery))
      : this.discussions;

    if (listToRender.length === 0) {
      this.containerEl.innerHTML = `
        <div style="padding: 12px; text-align: center; color: #808080; font-size: 11px;">
          Tidak ada diskusi cocok dengan "${escapeHtml(this.searchQuery)}"
        </div>
      `;
      return;
    }

    this.containerEl.innerHTML = listToRender
      .map((d) => {
        const isActive = d.id === this.activeDiscussionId;
        const totalQ = d.total_questions || 0;
        const unansQ = d.unanswered_questions || 0;
        const ansQ = totalQ - unansQ;

        let badgeHtml = '';
        if (totalQ === 0) {
          badgeHtml = `<span class="win98-badge badge-neutral">Draft</span>`;
        } else if (unansQ > 0) {
          badgeHtml = `<span class="win98-badge badge-warning">${ansQ}/${totalQ} Terjawab</span>`;
        } else {
          badgeHtml = `<span class="win98-badge badge-success">✓ Selesai (${totalQ})</span>`;
        }

        const dateStr = d.created_at ? new Date(d.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

        return `
          <div class="discussion-item ${isActive ? 'active' : ''}" data-id="${d.id}">
            <div class="discussion-title" style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
              <div style="display: flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                <svg class="win98-icon" style="flex-shrink: 0;"><use href="#icon-folder"/></svg>
                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(d.title)}</span>
              </div>
              ${badgeHtml}
            </div>
            <div class="time-text" style="margin-top: 2px;">${dateStr}</div>
          </div>
        `;
      })
      .join('');
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
