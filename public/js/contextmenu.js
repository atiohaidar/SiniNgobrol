// BahasIde Custom Win98 Context Menu Manager

export class ContextMenuManager {
  constructor(sidebarManager, chatManager) {
    this.sidebarManager = sidebarManager;
    this.chatManager = chatManager;
    this.menuEl = null;

    this.initMenu();
    this.initEvents();
  }

  initMenu() {
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'win98-context-menu';
    this.menuEl.id = 'win98-context-menu';
    document.body.appendChild(this.menuEl);
  }

  initEvents() {
    // Prevent default context menu & handle custom right click
    document.addEventListener('contextmenu', (e) => {
      // Don't override if inside input or textarea when user wants native copy/paste
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }

      e.preventDefault();
      this.handleRightClick(e);
    });

    // Hide context menu on left click anywhere
    document.addEventListener('click', () => {
      this.hide();
    });

    // Hide context menu on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.hide();
      }
    });
  }

  handleRightClick(e) {
    const msgBubble = e.target.closest('.msg-bubble');
    const discussionItem = e.target.closest('.discussion-item');

    let menuItems = [];

    if (msgBubble) {
      const msgId = msgBubble.getAttribute('data-msg-id');
      const msg = this.chatManager.messages ? this.chatManager.messages.find((m) => m.id === msgId) : null;

      if (msg) {
        menuItems.push({
          label: 'Jawab / Reply',
          icon: 'icon-new-doc',
          action: () => {
            if (msg.type === 'question') {
              this.chatManager.setReplyTarget(msg);
            } else {
              this.chatManager.setReplyTarget({ id: msg.id, content: msg.content });
            }
          },
        });

        if (msg.type === 'answer') {
          menuItems.push({
            label: 'Tambah Referensi Link',
            icon: 'icon-link',
            action: () => this.chatManager.openRefModal(msg.id),
          });
        }

        menuItems.push({
          label: 'Salin Teks Pesan',
          icon: 'icon-floppy',
          action: async () => {
            try {
              await navigator.clipboard.writeText(msg.content);
              if (window.showToast) {
                window.showToast('Teks berhasil disalin!', 'icon-floppy');
              }
            } catch (err) {
              console.error(err);
            }
          },
        });

        menuItems.push({
          label: 'Edit Pesan',
          icon: 'icon-floppy', // can be another icon but floppy is okay or icon-new-doc
          action: async () => {
            const newContent = window.showPrompt 
              ? await window.showPrompt('Edit pesan:', 'BahasIde - Edit Pesan', 'icon-floppy', msg.content)
              : prompt('Edit pesan:', msg.content);
            if (newContent !== null && newContent.trim() !== '' && newContent !== msg.content) {
              this.chatManager.editMessage(msg.id, newContent.trim());
            }
          }
        });

        menuItems.push({ divider: true });

        menuItems.push({
          label: 'Hapus Pesan',
          icon: 'icon-trash',
          action: () => this.chatManager.deleteMessage(msg.id),
        });
      }
    } else if (discussionItem) {
      const discussionId = discussionItem.getAttribute('data-id');
      const discussion = this.sidebarManager.discussions ? this.sidebarManager.discussions.find((d) => d.id === discussionId) : null;

      if (discussion) {
        menuItems.push({
          label: 'Buka Diskusi Ini',
          icon: 'icon-folder',
          action: () => this.sidebarManager.selectDiscussion(discussionId),
        });

        menuItems.push({
          label: 'Edit Diskusi (Pindah Project)',
          icon: 'icon-floppy', // or maybe something like edit icon
          action: () => this.sidebarManager.openEditDiscussionModal(discussionId),
        });

        menuItems.push({
          label: 'Export Diskusi Ini',
          icon: 'icon-floppy',
          action: () => {
            this.sidebarManager.selectDiscussion(discussionId);
            this.chatManager.openExportModal();
          },
        });

        menuItems.push({ divider: true });

        menuItems.push({
          label: 'Hapus Diskusi Ini',
          icon: 'icon-trash',
          action: () => {
            this.sidebarManager.selectDiscussion(discussionId);
            this.sidebarManager.handleDeleteDiscussion();
          },
        });
      }
    } else if (e.target.closest('.project-folder-header')) {
      const projectHeader = e.target.closest('.project-folder-header');
      const projectId = projectHeader.getAttribute('data-project-id');
      
      if (projectId && projectId !== 'uncategorized') {
        const project = this.sidebarManager.projects ? this.sidebarManager.projects.find((p) => p.id === projectId) : null;
        if (project) {
          menuItems.push({
            label: 'Tambah Diskusi ke Project Ini',
            icon: 'icon-new-doc',
            action: () => {
              this.sidebarManager.openNewDiscussionModal();
              if (this.sidebarManager.selectProjectEl) {
                this.sidebarManager.selectProjectEl.value = projectId;
              }
            }
          });
          
          menuItems.push({ divider: true });

          menuItems.push({
            label: 'Hapus Project Ini',
            icon: 'icon-trash',
            action: () => {
              this.sidebarManager.handleDeleteProject(projectId);
            }
          });
        }
      }
    } else {
      // General App Background Context Menu
      menuItems.push({
        label: '+ Diskusi Baru',
        icon: 'icon-new-doc',
        action: () => this.sidebarManager.openNewDiscussionModal(),
      });

      menuItems.push({
        label: 'Export Diskusi Saat Ini',
        icon: 'icon-floppy',
        action: () => this.chatManager.openExportModal(),
      });

      menuItems.push({ divider: true });

      menuItems.push({
        label: 'Bantuan',
        icon: 'icon-help',
        action: () => {
          const btnHelp = document.getElementById('btn-help');
          if (btnHelp) btnHelp.click();
        },
      });

      menuItems.push({
        label: 'Logout Akun',
        icon: 'icon-logout',
        action: () => {
          const btnLogout = document.getElementById('btn-logout');
          if (btnLogout) btnLogout.click();
        },
      });
    }

    if (menuItems.length > 0) {
      this.show(menuItems, e.clientX, e.clientY);
    }
  }

  show(items, x, y) {
    if (!this.menuEl) return;

    this.menuEl.innerHTML = items
      .map((item) => {
        if (item.divider) {
          return `<div class="win98-context-menu-divider"></div>`;
        }
        return `
          <div class="win98-context-menu-item">
            <svg class="win98-icon"><use href="#${item.icon}"/></svg>
            <span>${item.label}</span>
          </div>
        `;
      })
      .join('');

    // Attach click listeners to menu items
    const menuNodes = this.menuEl.querySelectorAll('.win98-context-menu-item');
    let itemIdx = 0;
    items.forEach((item) => {
      if (!item.divider && menuNodes[itemIdx]) {
        menuNodes[itemIdx].addEventListener('click', (e) => {
          e.stopPropagation();
          this.hide();
          item.action();
        });
        itemIdx++;
      }
    });

    this.menuEl.style.display = 'block';

    // Position menu within viewport boundaries
    const menuWidth = this.menuEl.offsetWidth || 160;
    const menuHeight = this.menuEl.offsetHeight || 120;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    let finalX = x;
    let finalY = y;

    if (x + menuWidth > windowWidth) {
      finalX = windowWidth - menuWidth - 8;
    }
    if (y + menuHeight > windowHeight) {
      finalY = windowHeight - menuHeight - 8;
    }

    this.menuEl.style.left = `${Math.max(4, finalX)}px`;
    this.menuEl.style.top = `${Math.max(4, finalY)}px`;
  }

  hide() {
    if (this.menuEl) {
      this.menuEl.style.display = 'none';
    }
  }
}
