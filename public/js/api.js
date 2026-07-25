// BahasIde API Client Helper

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
    const path = window.location.pathname;
    const isAuthPage = path.includes('login') || path.includes('register');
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

  // Projects
  getProjects: () => request('/api/projects', 'GET'),
  createProject: (name) => request('/api/projects', 'POST', { name }),
  deleteProject: (id) => request(`/api/projects/${id}`, 'DELETE'),

  // Discussions
  getDiscussions: () => request('/api/discussions', 'GET'),
  createDiscussion: (title, project_id = null) => request('/api/discussions', 'POST', { title, project_id }),
  updateDiscussion: (id, title, project_id = undefined) => {
    const payload = { title };
    if (project_id !== undefined) payload.project_id = project_id;
    return request(`/api/discussions/${id}`, 'PUT', payload);
  },
  deleteDiscussion: (id) => request(`/api/discussions/${id}`, 'DELETE'),

  // Messages
  getMessages: (discussionId, filter = 'all') => request(`/api/discussions/${discussionId}/messages?filter=${filter}`, 'GET'),
  sendMessage: (discussionId, payload) => request(`/api/discussions/${discussionId}/messages`, 'POST', payload),
  updateMessage: (discussionId, msgId, content) => request(`/api/discussions/${discussionId}/messages/${msgId}`, 'PUT', { content }),
  deleteMessage: (discussionId, msgId) => request(`/api/discussions/${discussionId}/messages/${msgId}`, 'DELETE'),

  // References
  addReference: (msgId, url, title) => request(`/api/messages/${msgId}/references`, 'POST', { url, title }),
  deleteReference: (refId) => request(`/api/references/${refId}`, 'DELETE'),

  // Export
  getExportUrl: (discussionId, format = 'md') => `/api/discussions/${discussionId}/export?format=${format}`,
  getExportData: (discussionId, format = 'json') => request(`/api/discussions/${discussionId}/export?format=${format}`, 'GET'),

  // Ide Final
  getIdeFinal: (discussionId) => request(`/api/discussions/${discussionId}/ide-final`, 'GET'),
  saveIdeFinal: (discussionId, content) => request(`/api/discussions/${discussionId}/ide-final`, 'PUT', { content }),
  importIdeFinal: (discussionId) => request(`/api/discussions/${discussionId}/ide-final/import`, 'POST'),
};
