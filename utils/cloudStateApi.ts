const apiBase = (import.meta.env.VITE_AVATAR_API_BASE || '').replace(/\/$/, '');
const stateScope = (import.meta.env.VITE_APP_SCOPE || 'default').trim() || 'default';

const toUrl = (path: string) => `${apiBase}${path}`;

export const cloudStateApi = {
  scope: stateScope,

  async get<T>(key: string): Promise<T | null> {
    try {
      const response = await fetch(toUrl(`/api/state/${encodeURIComponent(key)}?scope=${encodeURIComponent(stateScope)}`));
      if (response.status === 404) return null;
      if (!response.ok) return null;
      const data = await response.json();
      return (data?.payload as T) ?? null;
    } catch {
      return null;
    }
  },

  async set<T>(key: string, payload: T): Promise<boolean> {
    try {
      const response = await fetch(toUrl(`/api/state/${encodeURIComponent(key)}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: stateScope, payload })
      });
      return response.ok;
    } catch {
      return false;
    }
  }
};
