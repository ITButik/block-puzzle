// Light vibration feedback (can be turned off in Settings).
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { settings } from './settings';

const safe = (p: Promise<void>) => p.catch(() => {});

export const haptics = {
  place() {
    if (settings.vibration) safe(Haptics.impact({ style: ImpactStyle.Light }));
  },
  clear(lines: number) {
    if (settings.vibration) safe(Haptics.impact({ style: lines >= 2 ? ImpactStyle.Heavy : ImpactStyle.Medium }));
  },
  gameOver() {
    if (settings.vibration) safe(Haptics.notification({ type: NotificationType.Warning }));
  },
  tap() {
    if (settings.vibration) safe(Haptics.impact({ style: ImpactStyle.Light }));
  },
};
