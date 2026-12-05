const API_BASE = '/api'

function getToken() {
  return localStorage.getItem('om_studio_token') || ''
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('om_studio_token', token)
  } else {
    localStorage.removeItem('om_studio_token')
  }
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {})
  const token = getToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  const contentType = res.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await res.json() : await res.text()

  if (!res.ok) {
    const message =
      typeof data === 'object' && data !== null
        ? data.detail || data.message || JSON.stringify(data)
        : data || `HTTP ${res.status}`
    const err = new Error(message)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export const studioApi = {
  getHealth: () => request('/health'),
  getHardware: () => request('/hardware'),
  getModels: () => request('/models'),
  enhancePrompt: (payload) =>
    request('/prompts/enhance', { method: 'POST', body: JSON.stringify(payload) }),
  generateTextToVideo: (payload) =>
    request('/generate', { method: 'POST', body: JSON.stringify(payload) }),
  generateImageToVideo: (formData) =>
    request('/generate-image', { method: 'POST', body: formData }),
  getJobStatus: (jobId) => request(`/jobs/${jobId}`),
  getHistory: (params = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString()
    return request(`/history${q ? `?${q}` : ''}`)
  },
  deleteGeneration: (jobId) => request(`/history/${jobId}`, { method: 'DELETE' }),

  getProjects: () => request('/projects'),
  createProject: (payload) =>
    request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id, payload) =>
    request(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  uploadEditorMedia: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('/edit/upload', { method: 'POST', body: fd })
  },
  probeMedia: (filename) => request(`/edit/probe/${encodeURIComponent(filename)}`),
  trimVideo: (payload) =>
    request('/edit/trim', { method: 'POST', body: JSON.stringify(payload) }),
  processVideoEdit: (payload) =>
    request('/edit/process', { method: 'POST', body: JSON.stringify(payload) }),

  getSettings: () => request('/settings'),
  updateSettings: (payload) =>
    request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  getProfile: () => request('/auth/profile'),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
}
