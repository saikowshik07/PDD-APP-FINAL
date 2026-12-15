import { translations } from '../translations';

function resolveApiUrl() {
  const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!configured) return '';
  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1';
    const isConfigLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured);
    // Avoid calling localhost from a phone browser on LAN or from Vite dev proxy
    if ((!isPageLocal && isConfigLocal) || (import.meta.env.DEV && isConfigLocal)) {
      return '';
    }
  }
  return configured;
}

export const API_URL = resolveApiUrl();

export function currentTimestamp() {
  return Date.now();
}

export async function makeAPIRequest(endpoint, method = 'GET', body = null) {
  const token = localStorage.getItem('authToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    });
  } catch {
    throw new Error("Can't connect to server. Check that Express is running and try again.");
  }
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }
  if (!response.ok) {
    const err = new Error(data.error || data.message || `HTTP ${response.status}`);
    err.status = response.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export async function getBackendHealth() {
  return makeAPIRequest('/api/health', 'GET');
}

export async function getModelsStatus() {
  const response = await fetch(`${API_URL}/api/models/status`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  return { ok: response.ok, statusCode: response.status, ...data };
}

export async function predictSignLanguage({
  language = 'ISL',
  imageBase64 = null,
  landmarks = null,
  source = 'upload',
  mirrored = false,
  rotationDegrees = 0
}) {
  const token = localStorage.getItem('authToken');
  const response = await fetch(`${API_URL}/api/predict`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      language,
      landmarks,
      image_base64: imageBase64,
      source,
      mirrored,
      rotation_degrees: rotationDegrees
    })
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { status: 'error', error: text };
    }
  }
  return { ok: response.ok, statusCode: response.status, ...data };
}

export async function fetchSignSequence(language, text) {
  const qs = new URLSearchParams({ language, text });
  return makeAPIRequest(`/api/sign-sequences?${qs.toString()}`, 'GET');
}

export function getTranslation(lang, key) {
  const dict = translations[lang] || translations.en;
  return dict[key] || translations.en[key] || key;
}
