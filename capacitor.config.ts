import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.itbutik.gemblockpuzzle',
  appName: 'Gem Block Puzzle',
  webDir: 'dist',
  backgroundColor: '#1a1f3d',
  android: {
    // Game must run fully offline; no web debugging in release builds.
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SystemBars: {
      // Keep the game below the status bar and above the navigation bar.
      insetsHandling: 'native',
      style: 'DARK',
    },
  },
};

export default config;
