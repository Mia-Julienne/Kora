import axios from 'axios';
import type { Session } from 'next-auth';
import { getSession } from 'next-auth/react';

let cachedSession: Session | null = null;
let cachedAt = 0;
let sessionRequest: Promise<Session | null> | null = null;
let cachedToken: string | null = null;
const SESSION_CACHE_MS = 30_000;
const TOKEN_STORAGE_KEY = 'kora_auth_token';

if (typeof window !== 'undefined') {
  cachedToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 8_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function primeAuthSession(session: Session | null) {
  cachedSession = session;
  cachedAt = Date.now();
  cachedToken = session?.user?.token || null;

  if (typeof window !== 'undefined') {
    if (cachedToken) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, cachedToken);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }
}

api.interceptors.request.use(async (config) => {
  if (cachedToken) {
    config.headers.Authorization = `Bearer ${cachedToken}`;
    return config;
  }

  const now = Date.now();
  let session = cachedSession;

  if (!session || now - cachedAt > SESSION_CACHE_MS) {
    sessionRequest ||= getSession().finally(() => {
      sessionRequest = null;
    });
    session = await sessionRequest;
    cachedSession = session;
    cachedAt = Date.now();
  }

  if (session?.user?.token) {
    primeAuthSession(session);
    config.headers.Authorization = `Bearer ${session.user.token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      primeAuthSession(null);
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default api;
