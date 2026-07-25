import { api } from './api.js';

/**
 * Lightweight Markdown renderer for the preview panel.
 * Handles: headings, bold, italic, blockquotes, links, lists, code blocks, inline code, hr, paragraphs.
 */
function renderMarkdown(md) {
  if (!md) return '<p style="color:#808080; font-style:italic;">(Belum ada konten. Mulai menulis di editor...)</p>';

  let html = md;

  // Extract code blocks BEFORE HTML escaping to preserve their content
  const codeBlocks = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const placeholder = `%%CODEBLOCK_${codeBlocks.length}%%`;
    const escapedCode = code.trim()
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    codeBlocks.push(`<pre class="ide-code-block"><code>${escapedCode}</code></pre>`);
    return placeholder;
  });

  // Extract inline code before escaping
  const inlineCodes = [];
  html = html.replace(/`([^`]+)`/g, (_, code) => {
    const placeholder = `%%INLINECODE_${inlineCodes.length}%%`;
    const escapedCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    inlineCodes.push(`<code class="ide-inline-code">${escapedCode}</code>`);
    return placeholder;
  });

  // Escape HTML entities
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Headings
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Horizontal rule
  html = html.replace(/^---$/gm, '<hr>');

  // Bold & italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="ide-link">$1</a>');

  // Blockquotes (multi-line)
  html = html.replace(/^&amp;gt; (.+)$/gm, '<blockquote class="ide-blockquote">$1</blockquote>');
  // Also match single-escaped &gt;
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="ide-blockquote">$1</blockquote>');
  // Merge consecutive blockquotes
  html = html.replace(/<\/blockquote>\n<blockquote class="ide-blockquote">/g, '<br>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, (match) => {
    if (!match.startsWith('<ul>')) return `<ul>${match}</ul>`;
    return match;
  });
  // Merge consecutive ul tags
  html = html.replace(/<\/ul>\n<ul>/g, '\n');

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Paragraphs — wrap remaining lines that aren't already in block elements
  const lines = html.split('\n');
  const result = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    if (
      trimmed.startsWith('<h') ||
      trimmed.startsWith('<pre') ||
      trimmed.startsWith('<ul') ||
      trimmed.startsWith('<ol') ||
      trimmed.startsWith('<li') ||
      trimmed.startsWith('<blockquote') ||
      trimmed.startsWith('<hr') ||
      trimmed.startsWith('</ul') ||
      trimmed.startsWith('</ol') ||
      trimmed.startsWith('%%CODEBLOCK_')
    ) {
      result.push(trimmed);
    } else {
      result.push(`<p>${trimmed}</p>`);
    }
  }

  html = result.join('\n');

  // Restore code blocks and inline code placeholders
  codeBlocks.forEach((block, i) => {
    html = html.replace(`%%CODEBLOCK_${i}%%`, block);
  });
  inlineCodes.forEach((code, i) => {
    html = html.replace(`%%INLINECODE_${i}%%`, code);
  });

  return html;
}

/**
 * IdeFinalManager — handles the Ide Final split-view editor panel
 */
export class IdeFinalManager {
  constructor(chatManager) {
    this.chatManager = chatManager;
    this.currentDiscussionId = null;
    this.isDirty = false;
    this.autoSaveTimer = null;
    this.isOpen = false;
    this.viewMode = 'split'; // 'editor', 'preview', 'split'

    // DOM Elements
    this.panelEl = document.getElementById('ide-final-panel');
    this.editorEl = document.getElementById('ide-final-editor');
    this.previewEl = document.getElementById('ide-final-preview');
    this.titleEl = document.getElementById('ide-final-title');
    this.lastSavedEl = document.getElementById('ide-final-last-saved');
    this.saveBtnEl = document.getElementById('ide-final-btn-save');
    this.copyBtnEl = document.getElementById('ide-final-btn-copy');
    this.importBtnEl = document.getElementById('ide-final-btn-import');
    this.backBtnEl = document.getElementById('ide-final-btn-back');
    this.viewToggleBtnEl = document.getElementById('ide-final-btn-view');
    this.editorPaneEl = document.getElementById('ide-final-editor-pane');
    this.previewPaneEl = document.getElementById('ide-final-preview-pane');
    this.dirtyIndicatorEl = document.getElementById('ide-final-dirty');

    this.initEvents();
  }

  initEvents() {
    // Editor input — live preview + dirty tracking
    if (this.editorEl) {
      this.editorEl.addEventListener('input', () => {
        this.updatePreview();
        this.markDirty();
        this.scheduleAutoSave();
      });

      // Tab key support in textarea
      this.editorEl.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const start = this.editorEl.selectionStart;
          const end = this.editorEl.selectionEnd;
          const value = this.editorEl.value;
          this.editorEl.value = value.substring(0, start) + '  ' + value.substring(end);
          this.editorEl.selectionStart = this.editorEl.selectionEnd = start + 2;
          this.editorEl.dispatchEvent(new Event('input'));
        }

        // Ctrl+S to save
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
          e.preventDefault();
          this.save();
        }
      });
    }

    // Save button
    if (this.saveBtnEl) {
      this.saveBtnEl.addEventListener('click', () => this.save());
    }

    // Copy button
    if (this.copyBtnEl) {
      this.copyBtnEl.addEventListener('click', () => this.copyToClipboard());
    }

    // Import button
    if (this.importBtnEl) {
      this.importBtnEl.addEventListener('click', () => this.importFromChat());
    }

    // Back button
    if (this.backBtnEl) {
      this.backBtnEl.addEventListener('click', () => this.close());
    }

    // View toggle
    if (this.viewToggleBtnEl) {
      this.viewToggleBtnEl.addEventListener('click', () => this.toggleViewMode());
    }
  }

  async open(discussionId, discussionTitle) {
    if (!discussionId) return;

    this.currentDiscussionId = discussionId;
    this.isDirty = false;
    this.isOpen = true;

    // Update title
    if (this.titleEl) {
      this.titleEl.textContent = discussionTitle || 'Ide Final';
    }

    // On mobile, default to editor-only (split is unusable on small screens)
    if (this.isMobile()) {
      this.viewMode = 'editor';
    } else {
      this.viewMode = 'split';
    }
    this.applyViewMode();

    // Show the panel, hide the chat
    if (this.panelEl) this.panelEl.style.display = 'flex';
    const chatPanel = document.querySelector('.discussion-panel');
    if (chatPanel) chatPanel.style.display = 'none';

    // Load content from API
    try {
      const data = await api.getIdeFinal(discussionId);
      if (this.editorEl) {
        this.editorEl.value = data.content || '';
      }
      this.updatePreview();
      this.updateLastSaved(data.updated_at);
      this.clearDirty();
    } catch (err) {
      console.error('Failed to load Ide Final:', err);
      if (this.editorEl) this.editorEl.value = '';
      this.updatePreview();
    }

    // Focus editor (but don't auto-focus on mobile to prevent keyboard popup)
    if (this.editorEl && !this.isMobile()) this.editorEl.focus();
  }

  async close() {
    // Auto-save if dirty before closing
    if (this.isDirty) {
      await this.save();
    }

    this.isOpen = false;
    this.currentDiscussionId = null;

    // Hide the panel, show the chat
    if (this.panelEl) this.panelEl.style.display = 'none';
    const chatPanel = document.querySelector('.discussion-panel');
    if (chatPanel) chatPanel.style.display = 'flex';

    // Clear auto-save timer
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
  }

  updatePreview() {
    if (!this.previewEl || !this.editorEl) return;
    this.previewEl.innerHTML = renderMarkdown(this.editorEl.value);
  }

  markDirty() {
    this.isDirty = true;
    if (this.dirtyIndicatorEl) {
      this.dirtyIndicatorEl.style.display = 'inline';
    }
  }

  clearDirty() {
    this.isDirty = false;
    if (this.dirtyIndicatorEl) {
      this.dirtyIndicatorEl.style.display = 'none';
    }
  }

  scheduleAutoSave() {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.save();
    }, 3000); // Auto-save after 3s of inactivity
  }

  async save() {
    if (!this.currentDiscussionId || !this.editorEl) return;

    const content = this.editorEl.value;

    try {
      await api.saveIdeFinal(this.currentDiscussionId, content);
      this.clearDirty();
      this.updateLastSaved(new Date().toISOString());

      if (window.showToast) {
        window.showToast('Ide Final berhasil disimpan!', 'icon-floppy');
      }
    } catch (err) {
      console.error('Failed to save Ide Final:', err);
      if (window.showToast) {
        window.showToast('Gagal menyimpan Ide Final', 'icon-warning');
      }
    }
  }

  async copyToClipboard() {
    if (!this.editorEl) return;

    try {
      await navigator.clipboard.writeText(this.editorEl.value);
      if (window.showToast) {
        window.showToast('Markdown berhasil di-copy ke clipboard!', 'icon-check');
      }
    } catch (err) {
      console.error('Copy failed:', err);
      // Fallback
      this.editorEl.select();
      document.execCommand('copy');
      if (window.showToast) {
        window.showToast('Markdown di-copy ke clipboard!', 'icon-check');
      }
    }
  }

  async importFromChat() {
    if (!this.currentDiscussionId) return;

    const currentContent = this.editorEl ? this.editorEl.value.trim() : '';

    if (currentContent) {
      const confirmed = await window.showConfirm(
        'Editor sudah berisi konten. <b>Import dari Chat</b> akan <b>menimpa</b> isi editor saat ini. Lanjutkan?',
        'BahasIde - Konfirmasi Import',
        'icon-warning'
      );
      if (!confirmed) return;
    }

    try {
      const data = await api.importIdeFinal(this.currentDiscussionId);
      if (this.editorEl) {
        this.editorEl.value = data.content || '';
      }
      this.updatePreview();
      this.markDirty();

      if (window.showToast) {
        window.showToast('Berhasil import dari chat! Silakan edit sesuai kebutuhan.', 'icon-check');
      }
    } catch (err) {
      console.error('Import failed:', err);
      if (window.showToast) {
        window.showToast('Gagal import dari chat', 'icon-warning');
      }
    }
  }

  isMobile() {
    return window.innerWidth <= 650;
  }

  toggleViewMode() {
    if (this.isMobile()) {
      // On mobile, only toggle between editor and preview (skip split)
      this.viewMode = this.viewMode === 'editor' ? 'preview' : 'editor';
    } else {
      const modes = ['split', 'editor', 'preview'];
      const currentIdx = modes.indexOf(this.viewMode);
      this.viewMode = modes[(currentIdx + 1) % modes.length];
    }

    this.applyViewMode();
  }

  applyViewMode() {
    if (!this.editorPaneEl || !this.previewPaneEl || !this.viewToggleBtnEl) return;

    const mobile = this.isMobile();

    switch (this.viewMode) {
      case 'split':
        this.editorPaneEl.style.display = 'flex';
        this.previewPaneEl.style.display = 'flex';
        this.viewToggleBtnEl.innerHTML = `<svg class="win98-icon"><use href="#icon-help"/></svg> Split`;
        break;
      case 'editor':
        this.editorPaneEl.style.display = 'flex';
        this.previewPaneEl.style.display = 'none';
        this.viewToggleBtnEl.innerHTML = mobile
          ? `👁 Lihat Preview`
          : `<svg class="win98-icon"><use href="#icon-help"/></svg> Editor`;
        break;
      case 'preview':
        this.editorPaneEl.style.display = 'none';
        this.previewPaneEl.style.display = 'flex';
        this.viewToggleBtnEl.innerHTML = mobile
          ? `📝 Kembali Edit`
          : `<svg class="win98-icon"><use href="#icon-help"/></svg> Preview`;
        break;
    }
  }

  updateLastSaved(isoDate) {
    if (!this.lastSavedEl) return;

    if (!isoDate) {
      this.lastSavedEl.textContent = 'Belum pernah disimpan';
      return;
    }

    try {
      const d = new Date(isoDate);
      const pad = (n) => String(n).padStart(2, '0');
      const formatted = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      this.lastSavedEl.textContent = `Terakhir disimpan: ${formatted}`;
    } catch {
      this.lastSavedEl.textContent = 'Terakhir disimpan';
    }
  }
}
