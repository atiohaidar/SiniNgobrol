import { api } from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const errorAlert = document.getElementById('auth-error');

  function showError(msg) {
    if (errorAlert) {
      errorAlert.textContent = msg;
      errorAlert.style.display = 'block';
    } else {
      alert(msg);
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
        window.location.href = '/index.html';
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
        alert('Registrasi berhasil! Silakan masuk.');
        window.location.href = '/index.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }
});
