import { useEffect, useState } from 'react';

const routeChange = 'giapha:routechange';
const current = () => window.location.pathname.replace(/\/+$/, '') || '/';

export function migrateLegacyRoute() {
  const { hash, origin, search } = window.location;
  if (!hash.startsWith('#/')) return;
  const url = new URL(origin + hash.slice(1));
  if (!url.search) url.search = search;
  window.history.replaceState(window.history.state, '', url.href);
}

export function useRoute() {
  const [route, setRoute] = useState(current);
  useEffect(() => {
    const syncRoute = () => setRoute(current());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener(routeChange, syncRoute);
    syncRoute();
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener(routeChange, syncRoute);
    };
  }, []);
  return route;
}

export function navigate(path) {
  if (current() === path) return;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(routeChange));
}
