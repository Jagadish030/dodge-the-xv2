# Dodge the X, version 2

A living-room party game: your phone's camera tracks your body, and the TV shows the game.

- **Play (Netlify):** https://dodge-the-xv2.netlify.app
- **Play (GitHub Pages, backup):** https://jagadish030.github.io/dodge-the-xv2/
- **Google TV app:** download `DodgeTheX-TV.apk` from [Releases](https://github.com/Jagadish030/dodge-the-xv2/releases/latest)

In this repository, `web/` is the website (deployed to GitHub Pages automatically on every push) and `android/` is the TV app source and build script. The app's signing key is deliberately not in the repository.

Everything for version 2 is in this folder. Your original `dodge-the-x` folder and `dodge-the-x.zip` were not touched.

| What | Where |
|---|---|
| Website (TV page, phone page, start page) | `web/` and `dist/dodge-the-x-web.zip` |
| Google TV app | `dist/DodgeTheX-TV.apk` (about 450 KB) |
| App source and build script | `android/` |

## 1. Put the website online

The phone always opens the website, because it needs a secure (https) address to use the camera.

**Netlify (your current host)**
1. Open your site in Netlify, then **Deploys**.
2. Unzip `dist/dodge-the-x-web.zip` and drag the unzipped folder onto the deploy area.
3. Done. `netlify.toml` already sets the caching rules.

**GitHub Pages (if you move)**
1. Create a repository (public, or private with GitHub Pro).
2. Upload everything **inside** `web/` to the top level of the repository. Keep the `.nojekyll` file.
3. Go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, pick **main** and **/ (root)**, then save.
4. Your site will be at `https://<your-name>.github.io/<repo-name>/`.

The phone downloads about 25 MB the first time (the body-tracking model). After that it is stored on the phone and loads instantly.

## 2. Install the TV app on the Sony Bravia 3

1. Install **Send Files to TV** from the Play Store on the TV and on your Vivo.
2. On the TV: **Settings → System → About → Android TV OS build**. Press OK 7 times to turn on developer options.
3. On the TV: **Settings → Apps → Security & restrictions → Unknown sources**, and allow **Send Files to TV**.
4. Send `DodgeTheX-TV.apk` from the phone (or PC) to the TV with Send Files to TV, open it on the TV and choose **Install**.
5. **Dodge the X** now appears in the TV's app row.

**First run:** the TV shows a 4-letter code. On the phone, open your website, tap **This is the phone**, type the code and tap **Connect**. The TV then remembers the website address and shows a QR code from then on. You can also set the address yourself with **Set website address** on the TV.

**Remote:** arrows and OK move around the menus. Back pauses during a game and returns to the menu from other screens. Pressing Back twice in the menu closes the app.

The TV keeps the same code between sessions, so the phone reconnects by itself.

## 3. Tips for the least lag (free)
- TV: set **Picture mode** to **Game**.
- Put the phone and TV on the same 5 GHz Wi-Fi.
- Vivo: **Settings → Battery → Chrome → Don't restrict**, so Chrome doesn't slow down the camera.
- In the phone's last setup step, keep **Game players**. **Live camera** sends video to the TV and adds some delay.
- Press **i** or the **Info** key on the remote (or open `tv.html?debug`) to see frame rate, quality level and phone-to-TV delay.

## 4. Updating the app later
Run this in PowerShell:
```
D:\Tv_Phone\dodge-the-x-v2\android\build.ps1 -VersionCode 6 -VersionName "3.1" -Site "https://your-site.netlify.app"
```
Then send the new APK to the TV again. The `-Site` part is optional.

**Keep `android/keystore/` safe.** Updates must be signed with the same key, or the TV will refuse to install them over the old version. The build tools are in `D:\DevTools` (Java 17 + Android SDK, about 600 MB). Delete that folder whenever you no longer need to rebuild.

## What's new in version 3
- **Fairer hits:** a hit is checked against the same body you see on the TV, using the moment the camera took the picture. Whole arms, legs, body and head count, with one small allowance for everyone. Two players are told apart by size, direction, shirt colour and position.
- **5-second setup:** stand, jump, duck and side-step once, so jumps and ducks are measured for each person. It warns you when to step back or when the room is too dark.
- **Perfect Dodge:** move away at the last moment for slow motion and bonus points.
- **Rounds that build up:** warm-up, patterns, a surprise in the middle (IRON X, Giant Melon, Mole King, penalty shoot-out and more) and a finale. The boss has three stages and fireballs you can hit back.
- **How to win:** Classic, Together (shared hearts), Last one standing, and Team relay.
- **3D arenas and players:** attacks fly in from the distance, players move with your real joints. The TV is speed-tested once; slower TVs keep the classic look. You can choose it on the phone under **Graphics on the TV**.
- **Replay and winner scene:** the best move and the funniest hit are shown again, then the winners' stage.
- **Buzz phone:** a second phone can join with **Join as a buzz phone** and vibrate on hits. The camera phone never vibrates, so it can't shake itself off the stand.
- **New colours:** deep teal with warm amber instead of purple.

Tracking tests: `node tests/track.test.js`

## What's new in version 2
- **Less lag:** two channels from the phone to the TV (small binary pose packets that are never queued, plus a reliable channel for settings). The TV measures the phone's delay and tunes its motion prediction. The phone uses the accurate tracking model and drops to the fast one if it can't keep up. All libraries, fonts and models are stored with the site, and an offline cache makes reopening near-instant.
- **Smoother on the TV:** effects are drawn once and reused instead of redrawn every frame. Graphics quality adjusts itself (3 levels) when the TV can't keep 60 fps.
- **Looks more premium:** screen wipes between screens, fading menus, squash-and-stretch and a short freeze on hits, scores that count up, a results podium, drawn icons instead of emoji, background depth, and floating tiles in the menu.
- **Game photos to your phone:** after each game the TV sends a results card and up to 10 highlight snapshots to the phone, which you can save or share on WhatsApp.
- **Progress:** XP and levels, 14 achievements, best scores per player, a daily challenge with day streaks, and unlockable content: 5 new masks (Halo, Pirate, Wizard, Pagdi, Headphones) and a new **Neon Space** theme with its own music.
- **Wide lens:** the phone can switch to the 0.5× ultra-wide camera, so two players fit in a small room.
