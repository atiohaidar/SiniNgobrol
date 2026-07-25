import { api } from './api.js';

export class ChatManager {
  constructor(onStatsUpdate) {
    this.currentDiscussion = null;
    this.messages = [];
    this.currentFilter = 'all';
    this.currentMode = 'jawab'; // 'tanya' or 'jawab'
    this.replyTarget = null; // { id, content } or null
    this.onStatsUpdate = onStatsUpdate;

    this.activeRefMsgId = null; // Stores message ID when adding reference
    this.ideFinalManager = null; // Set externally after construction

    // DOM Elements
    this.chatContainerEl = document.getElementById('chat-container');
    this.headerTitleEl = document.getElementById('discussion-header-title');
    this.headerDateEl = document.getElementById('discussion-header-date');

    // Filter radios
    this.filterAllEl = document.getElementById('filter-all');
    this.filterAnsweredEl = document.getElementById('filter-answered');
    this.filterUnansweredEl = document.getElementById('filter-unanswered');
    this.filterStatsEl = document.getElementById('filter-stats-text');

    // Input & Mode
    this.radioTanyaEl = document.getElementById('mode-tanya');
    this.radioJawabEl = document.getElementById('mode-jawab');
    this.inputMessageEl = document.getElementById('input-message');
    this.sendBtnEl = document.getElementById('btn-send');
    this.replyTargetBarEl = document.getElementById('reply-target-bar');
    this.replyTargetTextEl = document.getElementById('reply-target-text');
    this.cancelReplyBtnEl = document.getElementById('btn-cancel-reply');

    // Action buttons
    this.exportBtnEl = document.getElementById('btn-export');
    this.ideFinalBtnEl = document.getElementById('btn-ide-final');

    // Modals
    this.modalRefEl = document.getElementById('modal-add-ref');
    this.inputRefUrlEl = document.getElementById('input-ref-url');
    this.inputRefTitleEl = document.getElementById('input-ref-title');
    this.btnConfirmRefEl = document.getElementById('modal-btn-confirm-ref');
    this.btnCancelRefEl = document.getElementById('modal-btn-cancel-ref');

    this.modalExportEl = document.getElementById('modal-export');
    this.btnConfirmExportEl = document.getElementById('modal-btn-confirm-export');
    this.btnCancelExportEl = document.getElementById('modal-btn-cancel-export');

    this.modalAlertEl = document.getElementById('modal-alert');
    this.modalAlertMsgEl = document.getElementById('modal-alert-msg');
    this.btnAlertOkEl = document.getElementById('modal-btn-alert-ok');
    this.btnAlertTopCloseEl = document.getElementById('modal-alert-close-top');

    this.initEvents();
  }

  initEvents() {
    // Mode switcher
    if (this.radioTanyaEl) {
      this.radioTanyaEl.addEventListener('change', () => {
        if (this.radioTanyaEl.checked) this.setMode('tanya');
      });
    }

    if (this.radioJawabEl) {
      this.radioJawabEl.addEventListener('change', () => {
        if (this.radioJawabEl.checked) this.setMode('jawab');
      });
    }

    // Cancel reply
    if (this.cancelReplyBtnEl) {
      this.cancelReplyBtnEl.addEventListener('click', () => this.clearReplyTarget());
    }

    // Filter radios
    [this.filterAllEl, this.filterAnsweredEl, this.filterUnansweredEl].forEach((radio) => {
      if (radio) {
        radio.addEventListener('change', () => {
          if (this.filterAllEl && this.filterAllEl.checked) this.currentFilter = 'all';
          if (this.filterAnsweredEl && this.filterAnsweredEl.checked) this.currentFilter = 'answered';
          if (this.filterUnansweredEl && this.filterUnansweredEl.checked) this.currentFilter = 'unanswered';
          this.loadMessages();
        });
      }
    });

    // Keyboard shortcuts: Alt+T for Mode Tanya, Alt+J for Mode Jawab
    window.addEventListener('keydown', (e) => {
      // Ignore shortcut when typing in input fields inside modals
      if (e.target && e.target.tagName === 'INPUT' && e.target.closest('.win98-modal-overlay')) {
        return;
      }
      if (e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        this.setMode('tanya');
        if (this.inputMessageEl) this.inputMessageEl.focus();
      } else if (e.altKey && (e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        this.setMode('jawab');
        if (this.inputMessageEl) this.inputMessageEl.focus();
      }
    });

    // Send message
    if (this.sendBtnEl) {
      this.sendBtnEl.addEventListener('click', () => this.handleSendMessage());
    }

    if (this.inputMessageEl) {
      const adjustHeight = () => {
        this.inputMessageEl.style.minHeight = '0px';
        this.inputMessageEl.style.height = '0px';
        const contentHeight = this.inputMessageEl.scrollHeight;
        const newHeight = Math.min(Math.max(contentHeight + 4, 48), 260);
        this.inputMessageEl.style.minHeight = '';
        this.inputMessageEl.style.height = `${newHeight}px`;
      };

      ['input', 'keydown', 'keyup', 'change', 'paste'].forEach((evt) => {
        this.inputMessageEl.addEventListener(evt, adjustHeight);
      });

      this.inputMessageEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.handleSendMessage();
        } else if (e.key === 'Escape') {
          this.clearReplyTarget();
        }
      });
    }


    // Export button
    if (this.exportBtnEl) {
      this.exportBtnEl.addEventListener('click', () => this.openExportModal());
    }

    if (this.btnCancelExportEl) {
      this.btnCancelExportEl.addEventListener('click', () => this.closeExportModal());
    }

    if (this.btnConfirmExportEl) {
      this.btnConfirmExportEl.addEventListener('click', () => this.submitExportModal());
    }

    // Ide Final button
    if (this.ideFinalBtnEl) {
      this.ideFinalBtnEl.addEventListener('click', () => {
        if (!this.currentDiscussion) {
          this.showAlert('Pilih diskusi terlebih dahulu sebelum membuka Ide Final.');
          return;
        }
        if (this.ideFinalManager) {
          this.ideFinalManager.open(this.currentDiscussion.id, this.currentDiscussion.title);
        }
      });
    }

    // Reference Modal events
    if (this.btnCancelRefEl) {
      this.btnCancelRefEl.addEventListener('click', () => this.closeRefModal());
    }

    if (this.btnConfirmRefEl) {
      this.btnConfirmRefEl.addEventListener('click', () => this.submitRefModal());
    }

    // Alert Modal events
    const closeAlert = () => this.closeAlert();
    if (this.btnAlertOkEl) this.btnAlertOkEl.addEventListener('click', closeAlert);
    if (this.btnAlertTopCloseEl) this.btnAlertTopCloseEl.addEventListener('click', closeAlert);

    // Event Delegation on chat container for performance
    if (this.chatContainerEl) {
      this.chatContainerEl.addEventListener('click', async (e) => {
        // Delete message button
        const deleteBtn = e.target.closest('[data-action="delete-msg"]');
        if (deleteBtn) {
          e.stopPropagation();
          const msgId = deleteBtn.getAttribute('data-msg-id');
          if (msgId) this.deleteMessage(msgId);
          return;
        }

        // Toggle references
        const toggleRefBtn = e.target.closest('[data-action="toggle-refs"]');
        if (toggleRefBtn) {
          e.stopPropagation();
          const msgId = toggleRefBtn.getAttribute('data-msg-id');
          const refListEl = document.getElementById(`ref-list-${msgId}`);
          if (refListEl) {
            refListEl.style.display = refListEl.style.display === 'none' ? 'block' : 'none';
          }
          return;
        }

        // Add reference
        const addRefBtn = e.target.closest('[data-action="add-ref"]');
        if (addRefBtn) {
          e.stopPropagation();
          const msgId = addRefBtn.getAttribute('data-msg-id');
          this.openRefModal(msgId);
          return;
        }

        // Delete reference
        const deleteRefSpan = e.target.closest('[data-action="delete-ref"]');
        if (deleteRefSpan) {
          e.stopPropagation();
          const refId = deleteRefSpan.getAttribute('data-ref-id');
          const confirmDelete = window.showConfirm
            ? await window.showConfirm('Apakah Anda yakin ingin menghapus referensi link ini?', 'BahasIde - Hapus Referensi', 'icon-trash')
            : confirm('Hapus referensi ini?');
          if (!confirmDelete) return;

          try {
            await api.deleteReference(refId);
            await this.loadMessages();
          } catch (err) {
            this.showAlert('Gagal menghapus referensi: ' + err.message);
          }
          return;
        }

        // Question bubble click -> set reply target
        const questionEl = e.target.closest('.msg-question');
        if (questionEl) {
          const msgId = questionEl.getAttribute('data-msg-id');
          const questionMsg = this.messages.find((m) => m.id === msgId);
          if (questionMsg) {
            this.setReplyTarget(questionMsg);
          }
        }
        // Scroll to reply target
        const scrollToBtn = e.target.closest('[data-action="scroll-to"]');
        if (scrollToBtn) {
          e.stopPropagation();
          const targetId = scrollToBtn.getAttribute('data-target-id');
          if (targetId) {
            const targetEl = document.querySelector(`[data-msg-id="${targetId}"]`);
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              
              // Add a quick highlight effect
              const originalBg = targetEl.style.backgroundColor;
              targetEl.style.transition = 'background-color 0.3s ease';
              targetEl.style.backgroundColor = '#FFF099'; // subtle yellow highlight
              setTimeout(() => {
                targetEl.style.backgroundColor = originalBg || '';
                setTimeout(() => {
                  targetEl.style.transition = '';
                }, 300);
              }, 1000);
            }
          }
          return;
        }
      });
    }
  }

  showAlert(msg) {
    if (this.modalAlertEl && this.modalAlertMsgEl) {
      this.modalAlertMsgEl.textContent = msg;
      this.modalAlertEl.style.display = 'flex';
    } else {
      alert(msg);
    }
  }

  closeAlert() {
    if (this.modalAlertEl) {
      this.modalAlertEl.style.display = 'none';
    }
  }

  setMode(mode) {
    this.currentMode = mode;
    if (mode === 'tanya') {
      this.inputMessageEl.placeholder = 'Tulis pertanyaan kamu di sini...';
      this.clearReplyTarget();
      if (this.radioTanyaEl) this.radioTanyaEl.checked = true;
    } else {
      this.inputMessageEl.placeholder = this.replyTarget
        ? `Tulis jawaban untuk "${this.replyTarget.content.substring(0, 20)}..."`
        : 'Tulis jawaban kamu di sini... (tanpa reply akan jadi Ide)';
      if (this.radioJawabEl) this.radioJawabEl.checked = true;
    }
    this.updateStats();
  }

  setReplyTarget(questionMsg) {
    this.replyTarget = {
      id: questionMsg.id,
      content: questionMsg.content,
    };
    this.setMode('jawab');

    if (this.replyTargetBarEl && this.replyTargetTextEl) {
      this.replyTargetTextEl.textContent = `Replying to: "${questionMsg.content}"`;
      this.replyTargetBarEl.style.display = 'flex';
    }
    this.inputMessageEl.focus();
  }

  clearReplyTarget() {
    this.replyTarget = null;
    if (this.replyTargetBarEl) {
      this.replyTargetBarEl.style.display = 'none';
    }
    if (this.currentMode === 'jawab') {
      this.inputMessageEl.placeholder = 'Tulis jawaban kamu di sini... (tanpa reply akan jadi Ide)';
    }
  }

  async setDiscussion(discussion) {
    this.currentDiscussion = discussion;
    this.clearReplyTarget();

    if (!discussion) {
      if (this.headerTitleEl) this.headerTitleEl.textContent = 'Pilih diskusi di samping';
      if (this.headerDateEl) this.headerDateEl.textContent = '';
      if (this.chatContainerEl) {
        this.chatContainerEl.innerHTML = `
          <div style="margin: auto; text-align: center; color: #808080;">
            <h3>BahasIde</h3>
            <p>Pilih atau buat diskusi baru untuk mulai brainstorming.</p>
          </div>
        `;
      }
      return;
    }

    if (this.headerTitleEl) this.headerTitleEl.textContent = discussion.title;
    if (this.headerDateEl) {
      const dStr = new Date(discussion.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      this.headerDateEl.textContent = `Dibuat: ${dStr}`;
    }

    await this.loadMessages();
  }

  async loadMessages() {
    if (!this.currentDiscussion) return;

    try {
      this.messages = await api.getMessages(this.currentDiscussion.id, this.currentFilter);
      this.renderChat();
      this.updateStats();
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }

  async handleSendMessage() {
    if (!this.currentDiscussion) {
      this.showAlert('Pilih diskusi terlebih dahulu.');
      return;
    }

    const content = this.inputMessageEl.value.trim();
    if (!content) return;

    const payload = {
      mode: this.currentMode,
      content,
      reply_to_id: this.replyTarget ? this.replyTarget.id : null,
    };

    try {
      this.sendBtnEl.disabled = true;
      await api.sendMessage(this.currentDiscussion.id, payload);
      this.inputMessageEl.value = '';
      this.inputMessageEl.style.height = '48px';
      this.clearReplyTarget();
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal mengirim pesan: ' + err.message);
    } finally {
      this.sendBtnEl.disabled = false;
    }
  }

  async editMessage(msgId, newContent) {
    if (!this.currentDiscussion || !msgId) return;
    try {
      await api.updateMessage(this.currentDiscussion.id, msgId, newContent);
      if (window.showToast) {
        window.showToast('Pesan berhasil diedit', 'icon-floppy');
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal mengedit pesan: ' + err.message);
    }
  }

  async deleteMessage(msgId) {
    if (!this.currentDiscussion || !msgId) return;

    const msg = this.messages ? this.messages.find((m) => m.id === msgId) : null;
    const textSnippet = msg ? msg.content.substring(0, 30) : '';

    const confirmDel = window.showConfirm
      ? await window.showConfirm(`Apakah Anda yakin ingin menghapus pesan: <b>"${escapeHtml(textSnippet)}..."</b>?`, 'BahasIde - Hapus Pesan', 'icon-trash')
      : confirm('Hapus pesan ini?');

    if (!confirmDel) return;

    try {
      await api.deleteMessage(this.currentDiscussion.id, msgId);
      if (window.showToast) {
        window.showToast('Pesan berhasil dihapus', 'icon-trash');
      }
      if (this.replyTarget && this.replyTarget.id === msgId) {
        this.clearReplyTarget();
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal menghapus pesan: ' + err.message);
    }
  }

  // Export Modal Handlers
  openExportModal() {
    if (!this.currentDiscussion) {
      this.showAlert('Pilih diskusi terlebih dahulu.');
      return;
    }
    if (this.modalExportEl) this.modalExportEl.style.display = 'flex';
  }

  closeExportModal() {
    if (this.modalExportEl) this.modalExportEl.style.display = 'none';
  }

  async submitExportModal() {
    if (!this.currentDiscussion) return;

    const selectedRadio = document.querySelector('input[name="export-format"]:checked');
    const format = selectedRadio ? selectedRadio.value : 'md';

    this.closeExportModal();

    if (format === 'copy') {
      try {
        const textMd = await (await fetch(api.getExportUrl(this.currentDiscussion.id, 'md'))).text();
        await navigator.clipboard.writeText(textMd);
        if (window.showToast) {
          window.showToast('Konten diskusi berhasil disalin ke clipboard!', 'icon-floppy');
        } else {
          this.showAlert('Konten diskusi berhasil di-copy ke clipboard! Siap dipaste ke AI.');
        }
      } catch (err) {
        this.showAlert('Gagal copy: ' + err.message);
      }
    } else {
      window.open(api.getExportUrl(this.currentDiscussion.id, format), '_blank');
      if (window.showToast) {
        window.showToast(`Export .${format} sedang di-download...`, 'icon-floppy');
      }
    }
  }

  // Reference Modal Handlers
  openRefModal(msgId) {
    this.activeRefMsgId = msgId;
    if (this.inputRefUrlEl) this.inputRefUrlEl.value = '';
    if (this.inputRefTitleEl) this.inputRefTitleEl.value = '';
    if (this.modalRefEl) this.modalRefEl.style.display = 'flex';
  }

  closeRefModal() {
    this.activeRefMsgId = null;
    if (this.modalRefEl) this.modalRefEl.style.display = 'none';
  }

  async submitRefModal() {
    if (!this.activeRefMsgId) return;

    const url = this.inputRefUrlEl ? this.inputRefUrlEl.value.trim() : '';
    const title = this.inputRefTitleEl ? this.inputRefTitleEl.value.trim() : '';

    if (!url) {
      this.showAlert('URL referensi wajib diisi.');
      return;
    }

    try {
      await api.addReference(this.activeRefMsgId, url, title || undefined);
      this.closeRefModal();
      if (window.showToast) {
        window.showToast('Referensi link berhasil ditambahkan!', 'icon-link');
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal menambah referensi: ' + err.message);
    }
  }

  updateStats() {
    if (!this.messages) return;

    const questions = this.messages.filter((m) => m.type === 'question');
    const unanswered = questions.filter((q) => !q.answers_count || q.answers_count === 0);

    if (this.filterStatsEl) {
      this.filterStatsEl.textContent = `${questions.length} pertanyaan | ${unanswered.length} belum dijawab`;
    }

    if (this.onStatsUpdate) {
      this.onStatsUpdate({
        discussionTitle: this.currentDiscussion ? this.currentDiscussion.title : '-',
        totalQuestions: questions.length,
        unansweredQuestions: unanswered.length,
        mode: this.currentMode,
      });
    }
  }

  renderChat() {
    if (!this.chatContainerEl) return;

    if (this.messages.length === 0) {
      this.chatContainerEl.innerHTML = `
        <div style="margin: auto; text-align: center; color: #808080;">
          <p>Belum ada pertanyaan atau ide di diskusi ini.</p>
          <small>Gunakan mode <b>Tanya</b> untuk mengajukan pertanyaan baru, atau mode <b>Jawab</b> untuk nulis ide/jawaban.</small>
        </div>
      `;
      return;
    }

    let lastDateKey = '';

    this.chatContainerEl.innerHTML = this.messages
      .map((msg) => {
        const msgDate = new Date(msg.created_at);
        const dateKey = msgDate.toDateString();
        let dateDividerHtml = '';

        if (dateKey !== lastDateKey) {
          lastDateKey = dateKey;
          const label = formatDateDivider(msgDate);
          dateDividerHtml = `
            <div class="chat-date-divider">
              <span>${label}</span>
            </div>
          `;
        }

        const timeStr = msgDate.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        const editedTag = msg.is_edited ? ' <span style="font-style:italic; font-size:9px; color:#808080;">(diedit)</span>' : '';

        let bubbleHtml = '';

        if (msg.type === 'question') {
          const isUnanswered = !msg.answers_count || msg.answers_count === 0;
          bubbleHtml = `
            <div class="msg-bubble msg-question ${isUnanswered ? 'unanswered' : ''}" data-msg-id="${msg.id}">
              <div class="msg-header-tag" style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                <div style="display: flex; align-items: center; gap: 4px;">
                  <svg class="win98-icon"><use href="#icon-question"/></svg>
                  <span>PERTANYAAN</span>
                  ${isUnanswered ? '<span style="color:#CC0000; font-weight:bold;">(Belum Dijawab)</span>' : '<svg class="win98-icon"><use href="#icon-check"/></svg>'}
                </div>
                <button class="msg-delete-btn" data-action="delete-msg" data-msg-id="${msg.id}" title="Hapus Pesan">
                  <svg class="win98-icon" style="width: 12px; height: 12px;"><use href="#icon-trash"/></svg>
                </button>
              </div>
              <div class="msg-content">${escapeHtml(msg.content)}</div>
              <div style="font-size: 11px; color: #000080; margin-top: 2px; display: flex; align-items: center; gap: 3px;">
                <svg class="win98-icon" style="width: 12px; height: 12px;"><use href="#icon-new-doc"/></svg> Klik untuk jawab / reply
              </div>
              <div class="msg-time">${timeStr}${editedTag}</div>
            </div>
          `;
        } else if (msg.type === 'answer') {
          const hasRefs = msg.references && msg.references.length > 0;
          const refCount = hasRefs ? msg.references.length : 0;

          bubbleHtml = `
            <div class="msg-bubble msg-answer" data-msg-id="${msg.id}">
              ${
                msg.reply_to_content
                  ? `<div class="reply-quote-box" data-action="scroll-to" data-target-id="${msg.reply_to_id}" style="cursor: pointer;" title="Klik untuk melihat pertanyaan asli">RE: "${escapeHtml(msg.reply_to_content)}"</div>`
                  : ''
              }
              <div class="msg-header-tag" style="color: #404040; display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                <div style="display: flex; align-items: center; gap: 4px;">
                  <svg class="win98-icon"><use href="#icon-bulb"/></svg>
                  <span>JAWABAN</span>
                </div>
                <button class="msg-delete-btn" data-action="delete-msg" data-msg-id="${msg.id}" title="Hapus Pesan">
                  <svg class="win98-icon" style="width: 12px; height: 12px;"><use href="#icon-trash"/></svg>
                </button>
              </div>
              <div class="msg-content">${escapeHtml(msg.content)}</div>

              <!-- References Section -->
              <div class="msg-references-container">
                <button class="ref-toggle-btn" data-action="toggle-refs" data-msg-id="${msg.id}" style="display: inline-flex; align-items: center; gap: 4px;">
                  <svg class="win98-icon"><use href="#icon-link"/></svg> Referensi (${refCount})
                </button>
                <div class="ref-list" id="ref-list-${msg.id}" style="display: none;">
                  ${
                    hasRefs
                      ? msg.references
                          .map(
                            (ref) => `
                        <div class="ref-item">
                          • <a href="${escapeHtml(ref.url)}" target="_blank" class="ref-link">
                            ${escapeHtml(ref.title || ref.url)}
                          </a>
                          <span style="color:#CC0000; cursor:pointer;" data-action="delete-ref" data-ref-id="${ref.id}">[x]</span>
                        </div>
                      `
                          )
                          .join('')
                      : '<div style="font-size: 11px; color:#808080;">Belum ada referensi link.</div>'
                  }
                  <button class="ref-add-btn" data-action="add-ref" data-msg-id="${msg.id}">
                    + Tambah Referensi Link
                  </button>
                </div>
              </div>

              <div class="msg-time">${timeStr}${editedTag}</div>
            </div>
          `;
        } else {
          // Idea bubble
          bubbleHtml = `
            <div class="msg-bubble msg-idea" data-msg-id="${msg.id}">
              <div class="msg-header-tag" style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                <div style="display: flex; align-items: center; gap: 4px;">
                  <svg class="win98-icon"><use href="#icon-bulb"/></svg>
                  <span>IDE / CATATAN</span>
                </div>
                <button class="msg-delete-btn" data-action="delete-msg" data-msg-id="${msg.id}" title="Hapus Pesan">
                  <svg class="win98-icon" style="width: 12px; height: 12px;"><use href="#icon-trash"/></svg>
                </button>
              </div>
              <div class="msg-content">${escapeHtml(msg.content)}</div>
              <div class="msg-time">${timeStr}${editedTag}</div>
            </div>
          `;
        }

        return dateDividerHtml + bubbleHtml;
      })
      .join('');

    // Auto-scroll to bottom of chat
    this.chatContainerEl.scrollTop = this.chatContainerEl.scrollHeight;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateDivider(dateObj) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const targetDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());

  if (targetDate.getTime() === today.getTime()) {
    return 'Hari Ini';
  } else if (targetDate.getTime() === yesterday.getTime()) {
    return 'Kemarin';
  } else {
    return dateObj.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}
