# Publishing Gem Block Puzzle on Google Play: step by step

Do the steps in order. Most are done once. A computer browser is easier than a phone for Play Console and AdMob, but a phone works too.

---

## Step 1: Turn on the privacy policy web page (once, 2 minutes)
1. Open **https://github.com/ITButik/block-puzzle/settings/pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, pick **main** and folder **/docs**, then tap **Save**.
4. After 1–2 minutes, check that this opens: **https://itbutik.github.io/block-puzzle/privacy-policy.html**

## Step 2: Add the upload key to GitHub Secrets (once)
Claude gave you two values in chat (the upload key's long text and its password). Add them exactly like the test key:
1. Open **https://github.com/ITButik/block-puzzle/settings/secrets/actions** → **New repository secret**.
2. Name `RELEASE_KEYSTORE_BASE64`, Secret: the long text. **Add secret**.
3. Name `RELEASE_KEYSTORE_PASSWORD`, Secret: the password. **Add secret**.

⚠️ **Back up the upload key.** Save the file `gem-block-puzzle-upload.jks` and its password somewhere safe, such as Google Drive plus a USB stick or a password manager. If you lose it, Google can reset it, but that takes days and needs a support request.

## Step 3: Create a Google Play Developer account (once, US$25)
1. Go to **https://play.google.com/console/signup**.
2. Choose **Yourself** (personal) or **An organisation**, pay the US$25 one-time fee and verify your identity.
3. **Personal accounts:** new personal accounts must run a **closed test with at least 12 testers for 14 days** before they can publish to everyone. Ask friends and family to join, using their Gmail addresses.

## Step 4: Create the app in Play Console
1. Play Console → **Create app**.
2. Fill in:
   - App name: **Gem Block Puzzle**
   - Language: English
   - App or game: **Game**
   - Free or paid: **Free**
3. Tick the declarations and tap **Create app**.

## Step 5: Create your AdMob account and real ad IDs
1. Go to **https://admob.google.com** and sign in with the same Google account.
2. **Apps → Add app → Android**. Answer "Is the app listed on a supported app store?" with **No** for now (you'll link it after publishing). Name it **Gem Block Puzzle**.
3. Copy the **App ID**. It looks like `ca-app-pub-1234567890123456~1234567890`.
4. **Ad units → Add ad unit**, three times:
   - **Banner**, named "Home banner"
   - **Interstitial**, named "After game"
   - **Rewarded**, named "Continue". Reward: amount `1`, item `continue`.
5. Copy each **ad unit ID**. They look like `ca-app-pub-1234567890123456/1234567890`.
6. **Privacy & messaging** (left menu) → create a **European regulations (GDPR)** message for this app and publish it. This is the consent form that players in Europe and the UK will see.
7. Add 4 GitHub Secrets (same place as Step 2):
   - `ADMOB_APP_ID`: the App ID (with `~`)
   - `ADMOB_BANNER_ID`: the banner unit ID
   - `ADMOB_INTERSTITIAL_ID`: the interstitial unit ID
   - `ADMOB_REWARDED_ID`: the rewarded unit ID

⚠️ **Never tap your own real ads.** AdMob can close your account for that. The test APKs keep using Google's test ads, so test with those.

## Step 6: Build the Play Store file (AAB)
1. Open **https://github.com/ITButik/block-puzzle/actions** → **Build Play Store release (AAB)** → **Run workflow**.
2. Version: `1.0.0`. Leave "Allow test ads" off. Tap **Run workflow**.
3. When it turns green (about 5 minutes), open **https://github.com/ITButik/block-puzzle/releases**. You'll find a **Draft** release with a file such as `gem-block-puzzle-1.0.0.aab`. Download it. (Drafts are visible only to you.)
4. Next time, use a higher version, such as `1.0.1` or `1.1.0`. The version code goes up by itself.

## Step 7: Fill in the Play Console app content (Policy → App content)
- **Privacy policy:** `https://itbutik.github.io/block-puzzle/privacy-policy.html`
- **Ads:** **Yes, my app contains ads.**
- **App access:** All functionality is available without special access.
- **Content rating:** fill in the questionnaire. Category: **Game → Puzzle**; answer **No** to violence, fear, gambling, etc. You should get **Everyone / PEGI 3 / IARC 3+**.
- **Target audience:** choose **13–15, 16–17 and 18+**. Don't choose under-13 age groups: that would bring in Google's strict "Families" rules, which limit which ads can be shown. The game is still rated suitable for everyone.
- **Data safety** (answers for AdMob; the game itself stores everything only on the phone):
  - Does your app collect or share user data? **Yes**
  - Is all data encrypted in transit? **Yes**
  - Can users request data deletion? **No** (we don't store any data ourselves)
  - Data types (all **Collected** and **Shared**, processed by Google AdMob, **not optional**):
    - **Location → Approximate location**, for Advertising, Analytics and Fraud prevention
    - **App activity → App interactions**, for Advertising and Analytics
    - **App info and performance → Crash logs and Diagnostics**, for Analytics
    - **Device or other IDs**, for Advertising, Analytics and Fraud prevention
- **Government apps / Financial features / Health:** No.

## Step 8: Store listing (Grow → Store presence → Main store listing)
Copy the texts from **`store/listing.md`** and upload the pictures from the **`store/graphics`** and **`store/screenshots`** folders. On your phone, open each file on GitHub and use **Download**.

## Step 9: Upload and test
1. **Testing → Closed testing** (personal accounts need this first; organisations can also start with **Internal testing**) → create a release → **upload the .aab** from Step 6.
2. Play Console will ask to use **Play App Signing**: accept. Google keeps the real app-signing key, and your upload key is only used to send updates.
3. Release notes: "First release of Gem Block Puzzle."
4. Add testers (email list), save and send for review. Testers install from the Play Store link.
5. When the rules allow it (after 14 days and 12 testers, for personal accounts), go to **Production → Create new release**, pick the same AAB and roll out.

## Step 10: Link AdMob and app-ads.txt (after the app is live)
1. In AdMob → **Apps → your app → App settings → Link to app store**, find **Gem Block Puzzle**.
2. **app-ads.txt** helps you earn more, because advertisers trust your app. It must be on the **website** shown on your store listing:
   1. On GitHub, create a new **public** repository named exactly **`itbutik.github.io`**.
   2. Add a file named **`app-ads.txt`** containing the line AdMob shows you (AdMob → Apps → app-ads.txt). It looks like:
      `google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0`
   3. In that repo: **Settings → Pages → Deploy from a branch → main / (root)**.
   4. In Play Console, set the store listing **Website** to `https://itbutik.github.io`.
   5. AdMob checks it within about a day.

---

### Checklist
- [ ] Privacy policy page opens
- [ ] Upload key added to GitHub Secrets and backed up
- [ ] Play developer account ready
- [ ] AdMob app, 3 ad units, GDPR message, 4 secrets added
- [ ] AAB built and downloaded
- [ ] App content (privacy, ads, rating, audience, data safety) done
- [ ] Store listing texts and pictures uploaded
- [ ] Closed test running, then Production
- [ ] AdMob linked and app-ads.txt live
