import { api } from './api.js';

export class SidebarManager {
  constructor(onSelectDiscussion) {
    this.projects = [];
    this.discussions = [];
    this.activeDiscussionId = null;
    this.searchQuery = '';
    this.onSelectDiscussion = onSelectDiscussion;
    this.expandedProjects = new Set(); // store project IDs that are expanded

    this.containerEl = document.getElementById('discussion-list');
    this.searchInputEl = document.getElementById('sidebar-search-input');
    
    // Discussion actions
    this.sidebarNewBtnEl = document.getElementById('btn-sidebar-new');
    
    // Project actions
    this.sidebarNewProjectBtnEl = document.getElementById('btn-sidebar-new-project');

    this.toggleBtnEl = document.getElementById('btn-toggle-sidebar');
    this.sidebarEl = document.querySelector('.sidebar');

    // Modal elements for New Discussion
    this.modalEl = document.getElementById('modal-new-discussion');
    this.inputTitleEl = document.getElementById('input-discussion-title');
    this.selectProjectEl = document.getElementById('select-discussion-project');
    this.modalConfirmBtnEl = document.getElementById('modal-btn-confirm-discussion');
    this.modalCancelBtnEl = document.getElementById('modal-btn-cancel-discussion');

    // Modal elements for New Project
    this.modalProjectEl = document.getElementById('modal-new-project');
    this.inputProjectNameEl = document.getElementById('input-project-name');
    this.modalConfirmProjectBtnEl = document.getElementById('modal-btn-confirm-project');
    this.modalCancelProjectBtnEl = document.getElementById('modal-btn-cancel-project');

    // Modal elements for Edit Discussion
    this.modalEditEl = document.getElementById('modal-edit-discussion');
    this.inputEditTitleEl = document.getElementById('input-edit-discussion-title');
    this.selectEditProjectEl = document.getElementById('select-edit-discussion-project');
    this.modalConfirmEditBtnEl = document.getElementById('modal-btn-confirm-edit-discussion');
    this.modalCancelEditBtnEl = document.getElementById('modal-btn-cancel-edit-discussion');
    this.editingDiscussionId = null;

    this.initEvents();
  }

  initEvents() {
    // New Discussion
    const openModal = () => this.openNewDiscussionModal();
    if (this.sidebarNewBtnEl) this.sidebarNewBtnEl.addEventListener('click', openModal);

    // New Project
    const openProjectModal = () => this.openNewProjectModal();
    if (this.sidebarNewProjectBtnEl) this.sidebarNewProjectBtnEl.addEventListener('click', openProjectModal);

    if (this.toggleBtnEl && this.sidebarEl) {
      this.toggleBtnEl.addEventListener('click', () => {
        this.sidebarEl.classList.toggle('mobile-open');
      });
    }

    if (this.searchInputEl) {
      this.searchInputEl.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.render();
      });
    }

    // Discussion Modal
    if (this.modalCancelBtnEl) this.modalCancelBtnEl.addEventListener('click', () => this.closeNewDiscussionModal());
    if (this.modalConfirmBtnEl) this.modalConfirmBtnEl.addEventListener('click', () => this.submitNewDiscussionModal());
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

    // Edit Discussion Modal
    if (this.modalCancelEditBtnEl) this.modalCancelEditBtnEl.addEventListener('click', () => this.closeEditDiscussionModal());
    if (this.modalConfirmEditBtnEl) this.modalConfirmEditBtnEl.addEventListener('click', () => this.submitEditDiscussionModal());
    if (this.inputEditTitleEl) {
      this.inputEditTitleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitEditDiscussionModal();
        } else if (e.key === 'Escape') {
          this.closeEditDiscussionModal();
        }
      });
    }

    // Project Modal
    if (this.modalCancelProjectBtnEl) this.modalCancelProjectBtnEl.addEventListener('click', () => this.closeNewProjectModal());
    if (this.modalConfirmProjectBtnEl) this.modalConfirmProjectBtnEl.addEventListener('click', () => this.submitNewProjectModal());
    if (this.inputProjectNameEl) {
      this.inputProjectNameEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitNewProjectModal();
        } else if (e.key === 'Escape') {
          this.closeNewProjectModal();
        }
      });
    }

    if (this.containerEl) {
      this.containerEl.addEventListener('click', (e) => {
        const folderHeader = e.target.closest('.project-folder-header');
        if (folderHeader) {
          const projectId = folderHeader.getAttribute('data-project-id');
          if (projectId) {
            if (this.expandedProjects.has(projectId)) {
              this.expandedProjects.delete(projectId);
            } else {
              this.expandedProjects.add(projectId);
            }
            this.render();
          }
          return;
        }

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
  }

  // --- New Project Modal ---
  openNewProjectModal() {
    if (this.modalProjectEl && this.inputProjectNameEl) {
      this.inputProjectNameEl.value = '';
      this.modalProjectEl.style.display = 'flex';
      setTimeout(() => this.inputProjectNameEl.focus(), 50);
    }
  }

  closeNewProjectModal() {
    if (this.modalProjectEl) {
      this.modalProjectEl.style.display = 'none';
    }
  }

  async submitNewProjectModal() {
    const name = this.inputProjectNameEl ? this.inputProjectNameEl.value.trim() : '';
    if (!name) {
      alert('Nama project tidak boleh kosong');
      return;
    }

    try {
      const newProject = await api.createProject(name);
      this.closeNewProjectModal();
      if (window.showToast) {
        window.showToast(`Project "${name}" berhasil dibuat!`, 'icon-folder');
      }
      this.expandedProjects.add(newProject.id); // Auto expand new project
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal membuat project: ' + err.message);
    }
  }

  // --- Edit Discussion Modal ---
  openEditDiscussionModal(discussionId) {
    const discussion = this.discussions.find(d => d.id === discussionId);
    if (!discussion) return;
    
    this.editingDiscussionId = discussionId;

    if (this.modalEditEl && this.inputEditTitleEl && this.selectEditProjectEl) {
      this.inputEditTitleEl.value = discussion.title || '';
      
      // Populate project select options
      this.selectEditProjectEl.innerHTML = '<option value="">-- Uncategorized --</option>';
      this.projects.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = p.name;
        if (p.id === discussion.project_id) {
          option.selected = true;
        }
        this.selectEditProjectEl.appendChild(option);
      });

      this.modalEditEl.style.display = 'flex';
      setTimeout(() => this.inputEditTitleEl.focus(), 50);
    }
  }

  closeEditDiscussionModal() {
    this.editingDiscussionId = null;
    if (this.modalEditEl) {
      this.modalEditEl.style.display = 'none';
    }
  }

  async submitEditDiscussionModal() {
    if (!this.editingDiscussionId) return;
    
    const title = this.inputEditTitleEl ? this.inputEditTitleEl.value.trim() : '';
    const projectId = this.selectEditProjectEl && this.selectEditProjectEl.value !== '' ? this.selectEditProjectEl.value : null;

    if (!title) {
      alert('Judul diskusi tidak boleh kosong');
      return;
    }

    try {
      await api.updateDiscussion(this.editingDiscussionId, title, projectId);
      this.closeEditDiscussionModal();
      if (window.showToast) {
        window.showToast(`Diskusi "${title}" berhasil diupdate!`, 'icon-floppy');
      }
      if (projectId) {
        this.expandedProjects.add(projectId);
      }
      
      // If we're updating the currently active discussion, we should probably update the header,
      // but since we call loadDiscussions, render() will be called. We might need to ensure the chat manager
      // updates its title if it is active. The chatManager gets the discussion object, so let's trigger selectDiscussion again if active.
      const wasActive = this.activeDiscussionId === this.editingDiscussionId;
      await this.loadDiscussions();
      if (wasActive) {
        this.selectDiscussion(this.activeDiscussionId);
      }
    } catch (err) {
      alert('Gagal update diskusi: ' + err.message);
    }
  }

  // --- New Discussion Modal ---
  openNewDiscussionModal() {
    if (this.modalEl && this.inputTitleEl && this.selectProjectEl) {
      this.inputTitleEl.value = '';
      
      // Populate project select options
      this.selectProjectEl.innerHTML = '<option value="">-- Uncategorized --</option>';
      this.projects.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = p.name;
        this.selectProjectEl.appendChild(option);
      });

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
    const projectId = this.selectProjectEl && this.selectProjectEl.value !== '' ? this.selectProjectEl.value : null;

    if (!title) {
      alert('Judul diskusi tidak boleh kosong');
      return;
    }

    try {
      const newDiscussion = await api.createDiscussion(title, projectId);
      this.closeNewDiscussionModal();
      if (window.showToast) {
        window.showToast(`Diskusi "${title}" berhasil dibuat!`, 'icon-new-doc');
      }
      if (projectId) {
        this.expandedProjects.add(projectId); // Auto expand project if discussion is added there
      }
      await this.loadDiscussions();
      this.selectDiscussion(newDiscussion.id);
    } catch (err) {
      alert('Gagal membuat diskusi: ' + err.message);
    }
  }

  async loadDiscussions() {
    try {
      const [projectsData, discussionsData] = await Promise.all([
        api.getProjects(),
        api.getDiscussions()
      ]);
      
      this.projects = projectsData;
      this.discussions = discussionsData;
      
      // Auto expand first project if there are no expanded projects set yet (or keep previous state)
      if (this.expandedProjects.size === 0 && this.projects.length > 0) {
        this.expandedProjects.add(this.projects[0].id);
      }

      // Also always auto-expand Uncategorized initially if not specified
      if (this.expandedProjects.size === 0) {
         this.expandedProjects.add('uncategorized');
      }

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
      console.error('Failed to load data:', err);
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
      ? await window.showConfirm(`Apakah Anda yakin ingin menghapus diskusi <b>"${titleText}"</b>?`, 'BahasIde - Hapus Diskusi', 'icon-trash')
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
  
  async handleDeleteProject(projectId) {
    const project = this.projects.find(p => p.id === projectId);
    if (!project) return;
    
    const confirmDelete = window.showConfirm
      ? await window.showConfirm(`Apakah Anda yakin ingin menghapus Project <b>"${project.name}"</b> dan semua diskusi di dalamnya?`, 'BahasIde - Hapus Project', 'icon-trash')
      : confirm(`Apakah Anda yakin ingin menghapus Project "${project.name}" beserta isinya?`);
    
    if (!confirmDelete) return;

    try {
      await api.deleteProject(projectId);
      if (window.showToast) {
        window.showToast(`Project "${project.name}" berhasil dihapus`, 'icon-trash');
      }
      // if active discussion was inside this project, clear it
      const activeDisc = this.discussions.find(d => d.id === this.activeDiscussionId);
      if (activeDisc && activeDisc.project_id === projectId) {
        this.activeDiscussionId = null;
        if (this.onSelectDiscussion) this.onSelectDiscussion(null);
      }
      
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal menghapus project: ' + err.message);
    }
  }

  renderDiscussionItem(d) {
    const isActive = d.id === this.activeDiscussionId;
    const totalQ = d.total_questions || 0;
    const unansQ = d.unanswered_questions || 0;
    const ansQ = totalQ - unansQ;

    let badgeHtml = '';
    if (totalQ === 0) {
      badgeHtml = `<span class="win98-badge badge-neutral">Draft</span>`;
    } else if (unansQ > 0) {
      badgeHtml = `<span class="win98-badge badge-warning">${ansQ}/${totalQ}</span>`;
    } else {
      badgeHtml = `<span class="win98-badge badge-success">✓ (${totalQ})</span>`;
    }

    const dateStr = d.created_at ? new Date(d.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '';

    return `
      <div class="discussion-item ${isActive ? 'active' : ''}" data-id="${d.id}" style="margin-left: 12px;">
        <div class="discussion-title" style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
          <div style="display: flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            <svg class="win98-icon" style="flex-shrink: 0; width: 14px; height: 14px;"><use href="#icon-new-doc"/></svg>
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px;">${escapeHtml(d.title)}</span>
          </div>
          ${badgeHtml}
        </div>
        <div class="time-text" style="margin-top: 2px;">${dateStr}</div>
      </div>
    `;
  }

  render() {
    if (!this.containerEl) return;

    const hasData = this.projects.length > 0 || this.discussions.length > 0;

    if (!hasData) {
      this.containerEl.innerHTML = `
        <div style="padding: 16px; text-align: center; color: #808080;">
          (Belum ada data)<br>
          <small>Buat Project atau Diskusi baru.</small>
        </div>
      `;
      return;
    }

    const listToRender = this.searchQuery
      ? this.discussions.filter((d) => d.title.toLowerCase().includes(this.searchQuery))
      : this.discussions;

    if (this.searchQuery && listToRender.length === 0) {
      this.containerEl.innerHTML = `
        <div style="padding: 12px; text-align: center; color: #808080; font-size: 11px;">
          Tidak ada diskusi cocok dengan "${escapeHtml(this.searchQuery)}"
        </div>
      `;
      return;
    }

    // Grouping by project
    const grouped = {
      uncategorized: []
    };
    
    this.projects.forEach(p => {
      grouped[p.id] = [];
    });

    listToRender.forEach(d => {
      if (d.project_id && grouped[d.project_id]) {
        grouped[d.project_id].push(d);
      } else {
        grouped.uncategorized.push(d);
      }
    });

    let html = '';

    // If searching, we just show flat list or all matching inside folders. Let's show matching inside folders.
    
    // Render Projects
    this.projects.forEach(p => {
      const items = grouped[p.id];
      if (this.searchQuery && items.length === 0) return; // Hide empty folders during search

      const isExpanded = this.expandedProjects.has(p.id) || (this.searchQuery && items.length > 0);
      
      html += `
        <div class="project-folder" data-project-id="${p.id}">
          <div class="project-folder-header" data-project-id="${p.id}">
            <div style="display: flex; align-items: center; gap: 4px;">
              <span style="font-family: monospace; font-size: 10px; width: 12px; display: inline-block; text-align: center;">${isExpanded ? '[-]' : '[+]'}</span>
              <svg class="win98-icon" style="width: 16px; height: 16px;"><use href="${isExpanded ? '#icon-folder-open' : '#icon-folder'}"/></svg>
              <strong>${escapeHtml(p.name)}</strong>
            </div>
          </div>
          <div class="project-folder-content" style="display: ${isExpanded ? 'block' : 'none'};">
            ${items.length === 0 ? '<div style="padding: 4px 12px; font-size: 10px; color: #808080; font-style: italic;">(kosong)</div>' : items.map(d => this.renderDiscussionItem(d)).join('')}
          </div>
        </div>
      `;
    });

    // Render Uncategorized
    const uncategorizedItems = grouped.uncategorized;
    if (uncategorizedItems.length > 0 || (!this.searchQuery && this.projects.length === 0)) {
       const isExpanded = this.expandedProjects.has('uncategorized') || this.searchQuery;
       html += `
        <div class="project-folder" data-project-id="uncategorized">
          <div class="project-folder-header" data-project-id="uncategorized">
            <div style="display: flex; align-items: center; gap: 4px;">
              <span style="font-family: monospace; font-size: 10px; width: 12px; display: inline-block; text-align: center;">${isExpanded ? '[-]' : '[+]'}</span>
              <svg class="win98-icon" style="width: 16px; height: 16px;"><use href="${isExpanded ? '#icon-folder-open' : '#icon-folder'}"/></svg>
              <strong>Uncategorized</strong>
            </div>
          </div>
          <div class="project-folder-content" style="display: ${isExpanded ? 'block' : 'none'};">
            ${uncategorizedItems.length === 0 ? '<div style="padding: 4px 12px; font-size: 10px; color: #808080; font-style: italic;">(kosong)</div>' : uncategorizedItems.map(d => this.renderDiscussionItem(d)).join('')}
          </div>
        </div>
      `;
    }

    this.containerEl.innerHTML = html;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
