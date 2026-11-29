// Shared fetch helper for every call to the PHP API

export const API_BASE = `${window.location.protocol}//${window.location.hostname}/BaiParts_INVENTORY_POS_IT14-L/api`;

export async function apiRequest(path, { method = 'GET', body, params } = {}) {
  let url = `${API_BASE}/${path}`;

  if (params) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query.append(key, value);
      }
    }
    const text = query.toString();
    if (text) url += `?${text}`;
  }

  const options = { method, credentials: 'include', headers: {} };

  if (body instanceof FormData) {
    options.body = body; // the browser sets the upload header itself
  } else if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}