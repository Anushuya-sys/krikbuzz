const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export const api = async (path, { token, body } = {}) => {
  const response = await fetch(`${API}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error('Cannot reach the server. Check your connection.'); });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && token) window.dispatchEvent(new Event('logout'));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
};
