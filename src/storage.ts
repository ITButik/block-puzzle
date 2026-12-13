// Small wrapper around localStorage (works offline, kept by the app between launches).
const BEST_KEY = 'bp.best';
const SAVE_KEY = 'bp.save';

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function set(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage full or unavailable: ignore */
  }
}

export const storage = {
  getBest: () => Number(get(BEST_KEY)) || 0,
  setBest: (n: number) => set(BEST_KEY, String(n)),
  getSave: () => get(SAVE_KEY),
  setSave: (s: string | null) => set(SAVE_KEY, s),
};
