// Player settings, saved on the phone.
const KEY = 'bp.settings';

export interface Settings {
  sound: boolean;
  vibration: boolean;
  startTheme: string; // Classic starting theme id
  difficulty: string; // last chosen Classic difficulty
}

function load(): Settings {
  const s: Settings = { sound: true, vibration: true, startTheme: 'gem', difficulty: 'medium' };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (typeof d.sound === 'boolean') s.sound = d.sound;
    if (typeof d.vibration === 'boolean') s.vibration = d.vibration;
    if (typeof d.startTheme === 'string') s.startTheme = d.startTheme;
    if (typeof d.difficulty === 'string') s.difficulty = d.difficulty;
  } catch {
    /* use defaults */
  }
  return s;
}

export const settings: Settings = load();

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}
