import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import './index.css';
import App from './App.tsx';

// The login token is only ever sent to our own API: same-origin /api/... or the
// configured VITE_API_URL (plus the localhost:4000 dev default). Never to other sites.
const API_ORIGINS = new Set<string>([window.location.origin, 'http://localhost:4000']);
if (import.meta.env.VITE_API_URL) {
  try {
    API_ORIGINS.add(new URL(import.meta.env.VITE_API_URL).origin);
  } catch {
    // ignore a malformed VITE_API_URL
  }
}

function isOwnApiUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl, window.location.origin);
    return API_ORIGINS.has(url.origin) && url.pathname.startsWith('/api/');
  } catch {
    return false;
  }
}

// Attach JWT Bearer token automatically to axios requests for our API
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const fullUrl = config.baseURL && config.url && !/^https?:/i.test(config.url)
    ? config.baseURL.replace(/\/$/, '') + '/' + config.url.replace(/^\//, '')
    : config.url;
  if (token && token !== 'client-token' && isOwnApiUrl(fullUrl)) {
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Attach JWT Bearer token automatically to native fetch requests for our API
const originalFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const token = localStorage.getItem('token');
  const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
  if (token && token !== 'client-token' && isOwnApiUrl(url)) {
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return originalFetch(input, { ...init, headers });
  }
  return originalFetch(input, init);
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
