import { api } from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const errorAlert = document.getElementById('auth-error');

  // Win98 Modal Alert Helper
  function showAlert(message, title = 'BahasIde - Informasi', iconId = 'icon-info') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-alert');
      const titleEl = document.getElementById('modal-alert-title');
      const msgEl = document.getElementById('modal-alert-msg');
      const iconEl = document.getElementById('modal-alert-icon');
      const btnOk = document.getElementById('modal-btn-alert-ok');
      const btnClose = document.getElementById('modal-alert-close-top');

      if (!modal) {
        alert(message);
        resolve();
        return;
      }

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.innerHTML = message;
      if (iconEl) {
        iconEl.innerHTML = `<svg class="win98-icon" style="width: 28px; height: 28px;"><use href="#${iconId}"/></svg>`;
      }

      modal.style.display = 'flex';

      function closeAlert() {
        modal.style.display = 'none';
        btnOk.removeEventListener('click', closeAlert);
        if (btnClose) btnClose.removeEventListener('click', closeAlert);
        resolve();
      }

      btnOk.addEventListener('click', closeAlert);
      if (btnClose) btnClose.addEventListener('click', closeAlert);
    });
  }

  // Bind Help Buttons
  document.getElementById('btn-help-login')?.addEventListener('click', () => {
    showAlert('<b>BahasIde v1.0</b> — Brainstorming metode Socrates.<br><br>Masukkan username & password untuk mengakses diskusi kamu.', 'BahasIde - Informasi', 'icon-info');
  });

  document.getElementById('btn-help-register')?.addEventListener('click', () => {
    showAlert('<b>BahasIde v1.0</b> — Brainstorming metode Socrates.<br><br>Buat akun baru untuk menyimpan sesi brainstorming kamu secara terpisah.', 'BahasIde - Informasi', 'icon-info');
  });

  function showError(msg) {
    if (errorAlert) {
      errorAlert.textContent = msg;
      errorAlert.style.display = 'block';
    } else {
      showAlert(msg, 'BahasIde - Kesalahan', 'icon-warning');
    }
  }

  function hideError() {
    if (errorAlert) {
      errorAlert.style.display = 'none';
      errorAlert.textContent = '';
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const usernameInput = document.getElementById('username');
      const passwordInput = document.getElementById('password');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';

      if (!username || !password) {
        showError('Username dan password wajib diisi');
        return;
      }

      try {
        await api.login(username, password);
        window.location.href = '/chat.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const usernameInput = document.getElementById('username');
      const passwordInput = document.getElementById('password');
      const confirmInput = document.getElementById('confirm-password');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';
      const confirmPassword = confirmInput ? confirmInput.value.trim() : '';

      if (!username || !password) {
        showError('Semua field wajib diisi');
        return;
      }

      if (password !== confirmPassword) {
        showError('Konfirmasi password tidak cocok');
        return;
      }

      try {
        await api.register(username, password);
        await showAlert('Registrasi berhasil! Silakan masuk.', 'BahasIde - Berhasil', 'icon-info');
        window.location.href = '/chat.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }
});
