import axios from 'axios';
import { supabase } from '../lib/supabase';

const getApiBaseUrl = () => {
  const isBrowser = typeof window !== 'undefined';
  const isProductionBrowser = isBrowser &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.includes('127.0.0.1');

  // In production on Vercel: use relative path so Vercel proxy handles it (no CORS!)
  if (isProductionBrowser) {
    return '';
  }

  // Local development: direct backend
  return 'http://localhost:5000';
};

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 30000,
});

// Attach Supabase or Local JWT to every request
api.interceptors.request.use(async (config) => {
  let token: string | null = null;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    token = session?.access_token || null;
  } catch {
    // Ignore Supabase error if not configured
  }

  if (!token) {
    token = localStorage.getItem('ambition_token');
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors — ONLY clear session on explicit 401 from /api/auth/*
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url || '');
    if (status === 401 && url.includes('/api/auth/me') && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('ambition_token');
      localStorage.removeItem('ambition_profile_cache');
      try { await supabase.auth.signOut(); } catch {}
    }
    return Promise.reject(error);
  }
);

export default api;
