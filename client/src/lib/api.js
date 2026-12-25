const TOKEN_KEY = 'vibemusic_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(url, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body: isFormData || typeof options.body === 'string' || !options.body ? options.body : JSON.stringify(options.body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Yêu cầu thất bại (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  me: () => request('/api/auth/me'),

  // Tracks & Moods
  getTracks: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.mood && params.mood !== 'all') qs.set('mood', params.mood);
    if (params.search) qs.set('search', params.search);
    if (params.liked) qs.set('liked', '1');
    if (params.mine) qs.set('mine', '1');
    const query = qs.toString();
    return request(`/api/tracks${query ? `?${query}` : ''}`);
  },
  getMoodStats: () => request('/api/moods/stats'),
  uploadTrack: (formData) => request('/api/tracks', { method: 'POST', body: formData }),
  deleteTrack: (id) => request(`/api/tracks/${id}`, { method: 'DELETE' }),
  recordPlay: (id) => request(`/api/tracks/${id}/play`, { method: 'POST' }),
  toggleLike: (id) => request(`/api/tracks/${id}/like`, { method: 'POST' }),
  getRecentlyPlayed: () => request('/api/recently-played'),

  // Playlists
  getPlaylists: () => request('/api/playlists'),
  createPlaylist: (payload) => request('/api/playlists', { method: 'POST', body: payload }),
  getPlaylist: (id) => request(`/api/playlists/${id}`),
  updatePlaylist: (id, payload) => request(`/api/playlists/${id}`, { method: 'PATCH', body: payload }),
  deletePlaylist: (id) => request(`/api/playlists/${id}`, { method: 'DELETE' }),
  addTrackToPlaylist: (playlistId, trackId) =>
    request(`/api/playlists/${playlistId}/tracks`, { method: 'POST', body: { track_id: trackId } }),
  removeTrackFromPlaylist: (playlistId, trackId) =>
    request(`/api/playlists/${playlistId}/tracks/${trackId}`, { method: 'DELETE' }),
};
