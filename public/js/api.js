// SiniNgobrol API Client Helper

export async function request(endpoint, method = 'GET', data = null) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(endpoint, options);

  if (response.status === 401) {
    const isAuthPage = window.location.pathname.includes('login.html') || window.location.pathname.includes('register.html');
    if (!isAuthPage) {
      window.location.href = '/login.html';
    }
  }

  let result;
  try {
    result = await response.json();
  } catch (err) {
    result = null;
  }

  if (!response.ok) {
    const message = result && result.error ? result.error : 'Terjadi kesalahan sistem';
    throw new Error(message);
  }

  return result;
}

export const api = {
  // Auth
  register: (username, password) => request('/api/auth/register', 'POST', { username, password }),
  login: (username, password) => request('/api/auth/login', 'POST', { username, password }),
  logout: () => request('/api/auth/logout', 'POST'),
  getMe: () => request('/api/auth/me', 'GET'),

  // Discussions
  getDiscussions: () => request('/api/discussions', 'GET'),
  createDiscussion: (title) => request('/api/discussions', 'POST', { title }),
  updateDiscussion: (id, title) => request(`/api/discussions/${id}`, 'PUT', { title }),
  deleteDiscussion: (id) => request(`/api/discussions/${id}`, 'DELETE'),

  // Messages
  getMessages: (discussionId, filter = 'all') => request(`/api/discussions/${discussionId}/messages?filter=${filter}`, 'GET'),
  sendMessage: (discussionId, payload) => request(`/api/discussions/${discussionId}/messages`, 'POST', payload),
  deleteMessage: (discussionId, msgId) => request(`/api/discussions/${discussionId}/messages/${msgId}`, 'DELETE'),

  // References
  addReference: (msgId, url, title) => request(`/api/messages/${msgId}/references`, 'POST', { url, title }),
  deleteReference: (refId) => request(`/api/references/${refId}`, 'DELETE'),

  // Export
  getExportUrl: (discussionId, format = 'md') => `/api/discussions/${discussionId}/export?format=${format}`,
  getExportData: (discussionId, format = 'json') => request(`/api/discussions/${discussionId}/export?format=${format}`, 'GET'),
};
