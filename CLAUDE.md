# Block Puzzle Game — Project Brief

## About the owner
The project owner does **not** write code. All code is written by Claude Code (on the web). The owner's **only** way of testing is to download the APK built by GitHub Actions, install it on an Android phone, play, and give feedback in plain language. There is no local computer setup and no browser preview. So:
- Explain every change in simple, non-technical words (what changed, how to test it).
- Keep a short "How to test" section in README.md up to date.
- Prefer small, working steps over big rewrites. Every commit should leave the game playable.
- Never commit secrets (keystore files, passwords, real ad IDs in plain text). Use GitHub Secrets.

## Goal
A simple, polished **block puzzle game** (place blocks on a grid, clear full rows/columns) for Android, published on Google Play, earning money from **AdMob** ads. Target players: India first (low-end Android phones, patchy internet), plus English-speaking countries.

## Tech stack (keep it lightweight — the owner's computer is weak, all work happens in the cloud)
- **TypeScript + Vite**
- **HTML5 Canvas 2D** for rendering (no heavy game engine). A tiny tween/animation helper is fine.
- **Capacitor** to package the web game as an Android app
- **@capacitor-community/admob** for ads (banner, interstitial, rewarded) + Google UMP consent
- **GitHub Actions** to build the Android APK/AAB in the cloud (no local Android SDK)
- Target Android API level 36; make sure the build supports 16 KB page sizes

## Game rules (version 1)
- 8×8 grid.
- A tray shows 3 random pieces. The player drags a piece onto the grid. When all 3 are placed, 3 new pieces appear.
- While dragging, show the piece slightly **above the finger** so it isn't hidden, and show a ghost preview where it will land.
- A full row or column clears. Several lines at once = bigger bonus.
- Scoring: +1 per cell placed; line clears give a bonus that grows with the number of lines cleared together; consecutive turns with clears build a **combo** multiplier.
- Game over when none of the remaining tray pieces fits anywhere.
- Save **best score** locally (works offline).
- Piece set: single cell, 2/3/4/5-cell lines (horizontal and vertical), 2×2 and 3×3 squares, L and J shapes (several sizes/rotations), T, S/Z shapes. Tune frequencies so the game feels fair.
- **Fairness rule:** piece generation must be honestly random (light balancing to avoid impossible starts is fine). Never secretly make the game harder to push players into ads.

## Screens
1. **Home**: Play button, best score, settings icon.
2. **Game**: score, best score, grid, tray, pause button.
3. **Pause**: resume, restart, home.
4. **Game over**: final score, best score, "Continue (watch ad)" button (phase 3), Play again, Home.
5. **Settings**: sound on/off, vibration on/off, privacy options (consent form, phase 3), privacy policy link.

## Feel and polish (phase 2)
- Smooth placement and line-clear animations, small particle burst on clears, combo text ("Great!", "Excellent!").
- Short sound effects (place, clear, combo, game over) and light haptic feedback.
- Clean, bright, original visual style (do not copy names, logos or art from existing games).
- Must run smoothly (target 60 fps) on low-end Android phones. Keep assets small. Fully playable offline.

## Ads plan (phase 3) — follow AdMob policies strictly
- Use **Google's official test ad unit IDs only** until the owner says to switch to real IDs. Real IDs go in GitHub Secrets / build config, not in code.
- **Banner**: only on Home and Game-over screens, anchored at the bottom with a clear gap/border. **No banner on the gameplay screen** (accidental-click risk).
- **Interstitial**: only after a game ends, at most once every 3 games and at least 2 minutes apart. Never during the first 2 games of a new player.
- **Rewarded ("Continue")**: on Game over, offer "Watch an ad to continue" once per game. The player must tap to opt in; clearly say what they get. Reward: replace the tray with 3 new pieces that fit, and keep the score. Grant the reward only after the reward callback fires.
- Daily cap: max 10 rewarded ads per player per day.
- Handle "no ad available" gracefully (hide or disable the button, never break the game).
- Rewards are in-game only. Never offer cash, gift cards, recharges or anything with real-money value. Never ask players to click ads.
- Show the **UMP consent** form where required, and a "Privacy options" entry in Settings.

## Builds and testing (APK only)
- On every push to `main`, a GitHub Actions workflow builds a **test APK**.
- Publish it as a GitHub **pre-release** named "Latest test build" (tag `test-latest`, replaced on every build) with the file named `block-puzzle-test.apk`, so the owner can download the `.apk` directly on the phone without unzipping. Also show a version number (e.g. build number + date) on the Home screen so the owner can confirm they installed the newest build.
- Sign test APKs with **one fixed test keystore** stored in GitHub Secrets (create it once and give the owner simple steps to add it as a secret). Do not let CI generate a new debug key on each run, otherwise every new APK fails to install over the old one and the owner must uninstall and lose saved data.
- Keep Actions artifacts for 3 days at most (free storage limit is small).
- If a build fails, read the Actions log, fix it, and push again before telling the owner it is ready.
- Remind the owner to enable "Install unknown apps" for their browser/Files app the first time.
- Later (phase 4): signed **release AAB** for Google Play with a separate upload key stored in GitHub Secrets. Remind the owner to back up the release keystore safely.

## Phases
1. **Playable game as an APK**: grid, pieces, drag and drop, clearing, scoring, game over, best score. Capacitor Android project, test keystore, and the GitHub Actions workflow that publishes the test APK. Phase 1 is done only when the owner can install the APK and play.
2. **Polish**: animations, sounds, haptics, screens, settings.
3. **Ads**: AdMob test ads and UMP consent as described above.
4. **Release prep**: release AAB, app icon, privacy policy page, app-ads.txt guidance, Play Store listing text and screenshots.

Work on one phase at a time. At the end of each phase, summarise what was done and list exactly what the owner should test.
