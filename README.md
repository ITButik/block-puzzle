# Gem Block Puzzle

A relaxing gem block puzzle game for Android. Drag pieces onto an 8×8 grid and fill whole rows or columns to clear them.

## How to test (on your Android phone)

1. On your phone, open this page in the browser:
   **https://github.com/ITButik/block-puzzle/releases/tag/test-latest**
2. Under **Assets**, tap **block-puzzle-test.apk**. It downloads.
3. Open the downloaded file (from the browser's download bar or your Files app) and tap **Install**.
   - The first time, Android says installing apps from this source is blocked. Tap **Settings**, turn on **Allow from this source** (also called "Install unknown apps"), go back and tap **Install** again.
   - If Google Play Protect warns you, tap **More details → Install anyway**. This is normal for test apps that aren't on the Play Store yet.
4. Open **Gem Block Puzzle**. The small text at the bottom of the Home screen (e.g. "Build 7 · 2026-12-13") shows which build you have. It should match the build number on the release page.

New builds install over the old one and keep your best score.

> **Build 11 and later** use the new app ID `com.itbutik.gemblockpuzzle`. They install as a new app: uninstall the old "Block Puzzle" (its test scores are not carried over).

**Publishing on Google Play:** see **[PLAY_STORE_GUIDE.md](PLAY_STORE_GUIDE.md)**. Store texts and pictures are in the [`store/`](store/) folder.

### What to try (Phase 1)
- Tap **Play**. Drag a piece from the bottom tray onto the grid. The piece floats above your finger and a faded "ghost" shows where it will land.
- Fill a full row or column: it clears. Rows/columns that are about to clear light up while you drag.
- Score: +1 per block placed, bonus for lines (more lines at once = bigger bonus), and "Combo" if you keep clearing lines.
- When all 3 pieces are used, 3 new ones appear. Pieces that can't fit anywhere look faded.
- When no piece fits, the game ends and shows your score and best score.
- Pause button (top right) and the phone's Back button pause the game. If you leave the app mid-game, **Continue game** on Home brings it back.

### What to try (Phase 2: polish)
- **Sounds:** a soft click when you pick up and place a piece, a rising chime when lines clear, an extra sound for combos, and a short tune at game over.
- **Vibration:** a light buzz when placing, a stronger one when clearing lines, and a buzz at game over.
- **Animations:** blocks "pop" when placed, cleared lines flash and burst into small pieces, the board shakes a little when you clear 3 or more lines, and new pieces pop into the tray. A piece you drop in the wrong place flies back to the tray.
- **Praise text:** "Great!", "Excellent!", "Amazing!" and "Unbelievable!" for big clears and combos.
- **Settings:** the gear button (top right of Home, or "Settings" in the Pause menu). Turn Sound and Vibration on/off. Your choice is remembered.
- The score counts up on the Game over screen. "New best score!" pulses when you beat your record.

### What to try (Phase 2b: more fun)
- **Home screen:** Classic, Adventure, Daily Challenge, plus Trophies (top left) and Settings (top right). A 🔥 streak badge shows how many days in a row you've played.
- **Classic → choose Easy / Medium / Hard.**
  - Easy: smaller pieces, 2 of 3 pieces always fit, and after 6 seconds without moving a dashed outline hints where a piece fits.
  - Hard: bigger pieces, no help, ×1.5 points. Each difficulty keeps its own best score.
- **Themes change as you score (test values):** 50 → Ice Crystal, 100 → Lava, 150 → Galaxy, 200 → Royal Gold. Every theme keeps the same gem blocks but changes the colours, background (snow, embers, stars, gold sparkles), glowing board frame and blast effect (sparkles, snowflakes, embers, stars, coins). Reached themes unlock in Settings → "Classic starting theme". Adventure worlds use the same 5 looks.
- **Background reacts:** it glows brighter during combos, the board frame glows at Combo ×3 ("On fire!"), and the screen edges turn red when the board is nearly full.
- **Adventure:** 5 worlds × 20 levels. Goals: score points, clear lines, collect ★ stars (clear the lines they sit in), break 🪨 stones (need 2 clears). Limited moves; earn 1–3 stars (more moves left = more stars). Finishing a world's last level opens the next world.
- **Daily Challenge:** one puzzle per day, the same for everyone; a calendar ticks off the days you completed.
- **Trophies:** 24 badges and your stats. A pop-up appears when you earn one.

### What to try (Phase 3: test ads)
All ads are Google's **test ads** (they say "Test Ad" and earn nothing). Ads need internet; offline, the game works normally with no ads.
- **Banner:** a small ad strip at the bottom of **Home** and **Game over / level result**, with a gap and thin line above it. Its space is kept free from the start, so the screen does not jump when the ad appears. There is **never** a banner while you play.
- **Continue:** on Classic "No more moves", tap the orange **Continue** button, watch the test ad to the end, and you get 3 new pieces that fit, with your score kept. Only once per game, at most 10 a day. If you close the ad early, you get no reward. If no ad is ready, the button is hidden.
- **Full-screen ad:** only when you leave a finished game, never in your first 2 games, then at most once every 3 games and at least 2 minutes apart.
- **Privacy options:** in Settings. Google's consent form only appears in regions that require it (e.g. Europe/UK), so in India it usually says nothing needs changing.

### What to try (Phase 4: release prep)
- The app is now called **Gem Block Puzzle**, with a gem icon on your home screen and a gem start-up screen.
- Settings → **Privacy policy** opens the policy page in your browser (after Step 1 of the guide).
- On small phones the score and "BEST · MEDIUM" label fit on one line.

## One-time setup: test signing key (GitHub Secrets)

The builds are signed with one fixed test key so each new APK installs over the old one. The key is stored as two GitHub Secrets:

| Secret name | What it is |
|---|---|
| `TEST_KEYSTORE_BASE64` | The test key file, as text |
| `TEST_KEYSTORE_PASSWORD` | Its password |

To add a secret: repository **Settings → Secrets and variables → Actions → New repository secret**, type the name, paste the value, tap **Add secret**.
Then re-run the build: **Actions → Build test APK → Run workflow**.

## How builds work (for reference)
- Every push to `main` (and to Claude's working branches) runs `.github/workflows/test-apk.yml` in GitHub Actions.
- It builds the game (TypeScript + Vite), wraps it with Capacitor into an Android app (target API 36), signs it with the test key and publishes it as the pre-release **"Latest test build"** (tag `test-latest`, replaced each time).
- If the secrets are missing, the build still checks that the code compiles, but nothing is published.
