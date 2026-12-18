import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import React from 'react';

export interface RouteState {
  path: string;
  params: Record<string, string>;
}

function parseLocation(): RouteState {
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const search = new URLSearchParams(window.location.search);
  const params: Record<string, string> = {};
  search.forEach((value, key) => {
    params[key] = value;
  });
  return { path: rawPath, params };
}

interface RouterContextValue {
  route: RouteState;
  navigate: (to: string, params?: Record<string, string | undefined>) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, params?: Record<string, string | undefined>) => {
    const [basePath, existingQuery] = to.split('?');
    const normalized = basePath.replace(/\/+$/, '') || '/';
    const search = new URLSearchParams(existingQuery || '');
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') {
          search.set(k, v);
        } else {
          search.delete(k);
        }
      }
    }
    const qs = search.toString();
    const nextUrl = qs ? `${normalized}?${qs}` : normalized;
    window.history.pushState({}, '', nextUrl);
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return React.createElement(RouterContext.Provider, { value: { route, navigate } }, children);
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider.');
  return ctx;
}
