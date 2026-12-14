# Install Lyric Canvas on Your iPhone (Without Downloading Xcode)

This folder builds a native iOS app (**all 22 kinetic lyric styles** + **iPhone Lock Screen Live Activity & Dynamic Island** lyric display + built-in Spotify OAuth loopback server) in the cloud using GitHub Actions.

## Step 1: Build the `.ipa` in the Cloud (0 GB on your Mac)
1. Create a free repository on GitHub and push `/Users/ranveergulati/Downloads/lyric-canvas` (or upload the folder).
2. Open the **Actions** tab on GitHub → select **Build iOS IPA** → click **Run workflow** (it also runs automatically on push to `main`/`master`).
3. When it finishes (~2 minutes), download the **`LyricCanvas-iOS-IPA`** artifact and unzip **`LyricCanvas-iOS.ipa`**.

## Step 2: Install onto Your iPhone
1. Download **Sideloadly** (free for macOS, small app) or **AltStore** on your Mac, and plug your iPhone in via USB (or Wi-Fi sync).
2. Drag **`LyricCanvas-iOS.ipa`** into Sideloadly / AltStore, enter your Apple ID, and click **Start / Install**.
3. On your iPhone go to **Settings → General → VPN & Device Management** → tap your Apple ID → **Trust**.
4. Open **Lyric Canvas** on your iPhone, tap **Connect Spotify**, and play music on Spotify!

> **Note:** Sideloading with a free Apple ID expires after 7 days (just re-click Start in Sideloadly/AltStore to refresh). On the locked Lock Screen, iOS shows the live lyric line inside the compact **Live Activity** widget card (Apple does not permit full-screen animated WebGL wallpapers while locked).
