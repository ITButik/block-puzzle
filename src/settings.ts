// Player settings, saved on the phone.
const KEY = 'bp.settings';

export interface Settings {
  sound: boolean;
  vibration: boolean;
}

function load(): Settings {
  const s: Settings = { sound: true, vibration: true };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (typeof d.sound === 'boolean') s.sound = d.sound;
    if (typeof d.vibration === 'boolean') s.vibration = d.vibration;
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
