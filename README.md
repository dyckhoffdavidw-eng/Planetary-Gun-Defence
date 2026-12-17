# Planetary Gun Defence

A browser and Windows desktop base-defence game set against a real NASA/Webb deep-space image, with gun and base skill trees plus Fire, Ice, and Lightning weapon infusions.

## Share with friends

- **Browser:** send https://dyckhoffdavidw-eng.github.io/Planetary-Gun-Defence/ — no download or installation required.
- **Mobile (Android & iOS):** open the browser link above on the phone, then tap **Install app** on Android, or **Share → Add to Home Screen** on iPhone/iPad. The game launches fullscreen with its own icon and works offline. Served over HTTPS with a strict Content-Security-Policy and a same-origin service worker.
- **Windows:** two installers in each release:
  - **Recommended:** https://github.com/dyckhoffdavidw-eng/Planetary-Gun-Defence/releases/download/v1.5.0/Planetary-Gun-Defence-Setup-1.5.0.exe — one-click installer, no admin rights needed (installs into the user profile). Unsigned, so Windows SmartScreen may warn on the first run.
  - **No-install option:** https://github.com/dyckhoffdavidw-eng/Planetary-Gun-Defence/releases/download/v1.5.0/Planetary-Gun-Defence-1.5.0-win.zip — extract anywhere and double-click `Planetary Gun Defence.exe`. Runs without installing anything or needing Node.js/Electron.

## Play in a browser

Open `index.html` in a modern browser. No installation is required.

## Run the hardened website

The browser build is a static site with no accounts, forms, backend, or third-party scripts. For local/production-style hosting with the full security header set, run:

```powershell
npm run web
```

Then open http://127.0.0.1:8080. The server binds to localhost by default, serves only the public game assets, rejects non-GET/HEAD requests, and sends CSP, anti-framing, MIME-sniffing, referrer, permissions, and cross-origin isolation headers. Set `PORT` or `HOST` only when you intentionally want a different interface.

`_headers` contains the equivalent policy for static hosts that support custom headers (Netlify and Cloudflare Pages). GitHub Pages cannot set response headers, so `index.html` also carries a strict Content Security Policy and a no-referrer policy. See `SECURITY.md` for the threat model and verification commands.

## Install as a mobile / desktop app

The site is a Progressive Web App: `manifest.webmanifest` plus `sw.js` give it an icon, offline play, and one-tap install.

- **Android (Chrome):** open the site, tap the **Install app** button in the header (or Chrome's menu → Install app).
- **iOS (Safari):** open the site, then **Share → Add to Home Screen**.
- **Desktop Chrome / Edge:** click the install icon in the address bar, or the in-game **Install app** button.
- The service worker precaches the game assets and keeps them updated; HTML pages are network-first so new deployments always reach players. It caches same-origin GET responses only, and the page runs under a strict Content-Security-Policy (`default-src 'none'`).

## Run the desktop app for development

With Node.js installed:

```powershell
npm install
npm start
```

## Build the shareable Windows app

```powershell
npm run dist
```

The standalone executable is created at `dist\Planetary-Gun-Defence-Setup-1.5.0.exe` (installer), with a `dist\Planetary-Gun-Defence-1.5.0-win.zip` no-install archive alongside it. Send either to other Windows users; they do not need Node.js or Electron installed.

The executable is unsigned, so Windows SmartScreen may display a warning when it is first opened.

## Controls

- Mouse or touch: aim
- Hold click or touch: fire
- Space: fire with auto-aim
- P or Escape: pause/resume; the pause menu provides Armory access
- M: mute or unmute the sound effects (synthesized weapon fire, laser zaps, and enemy takedown impacts)
- E: cycle Fire, Ice, and Lightning elemental infusions at any time
- The battlefield uses a shaded NASA/ESA/CSA/STScI Webb image of the Carina Nebula, with the gun always viewed from above (its detailed side stays facing up no matter where it aims)

## Elemental infusions

Every weapon can be infused with one element at a time. Each element must first be unlocked for **10,000 gold** in the Armory's **Elements** tab; until then the weapon fires without an element. Choose an owned element in the Armory or press **E** while playing to cycle owned elements.

- **Fire:** direct hits ignite enemies for 3 seconds, burning for 20% of hit damage each second.
- **Ice:** direct hits deal 15% bonus damage and slow enemy movement by 35% for 2.5 seconds.
- **Lightning:** direct hits deal 10% bonus damage and arc 45% damage to up to two nearby enemies. The continuous laser arcs at a controlled rate instead of chaining every frame. While Lightning is attuned, **Bounce Shot is locked and its ranks are suspended**; switch to another owned element to restore it.

Elemental bullets, laser beams, burning enemies, cryo slowdown, and lightning arcs are color-coded. Burn damage can finish enemies and still awards the normal gold and XP.

## Space backdrop

The background is Webb's “Cosmic Cliffs” view of the Carina Nebula, credited to NASA, ESA, CSA, and STScI. The image is bundled locally so the browser, PWA, and Windows versions keep working offline. Image source: [NASA Image and Video Library](https://images.nasa.gov/details/carina_nebula).
- Start next wave: use the button beside the Wave number after clearing a wave
- Base stats: the full-width console at the bottom of the screen shows weapon damage, fire rate, critical stats, projectile upgrades, and base defenses, updating immediately when upgrades are purchased

## Weapons

Unlock and equip weapons between waves:

- **Rifle:** balanced single-shot weapon, available at gun level 1.
- **Cannon:** unlocks at gun level 5; heavy shells with area splash damage and a slow fire rate.
- **Twin machine gun:** unlocks at gun level 15; always fires parallel shots with visible muzzle flashes from both barrels, including with Focused Shot, with rapid fire and lower damage per bullet. Split Shot is locked while this weapon is equipped.
- **Sniper:** unlocks at gun level 25; high-velocity rounds with high damage and three-target penetration.
- **Laser:** unlocks at gun level 50; continuous, instant-hit beam. Gunnery skills increase its power; projectile skills do not apply.

All weapons can be unlocked by gun level 50.

Weapons require both the necessary gun level and a one-time gold unlock cost.

## Enemies and gun levels

- **Fast:** low health and high speed.
- **Tank:** appears from wave 20; slow armored enemy with high health and base damage.
- **Splitter:** creates five mini-enemies when destroyed.
- **Boss:** guaranteed every fifth wave, with high health, damage, gold, and XP. The first boss is named Butters, wears glasses, and has 26% less health than the standard boss scaling.
- **Ranged:** appears from wave 5; stops at firing distance and shoots visible projectiles at the base.
- **Shield:** appears from wave 15; projects a 110-pixel aura that reduces damage to itself and nearby allies by 55%.
- **Healer:** appears from wave 10; restores 12% health to the most injured nearby ally every 2.4 seconds.
- Kills grant gun XP. The maximum gun level is 100. Each level adds 3% gun damage and 1% firing speed, and each level requires more XP.
- Enemy health, damage, gold, and XP scale with both wave number and gun level. Enemies gain an additional 6% health every five waves. Enemy takedowns and wave bonuses award 0.75× gold.

## Skill trees

- **Gunnery:** 10 bullet-damage ranks (+1 each), 10 fire-rate ranks (+0.6 shots/sec each), 10 Single shot ranks, 10 Crit Chance ranks, and 10 Crit Amount ranks, for 50 total ranks. Each Single shot rank adds 50% projectile damage and multiplies fire rate by 0.8, with the fire-rate penalty compounding across ranks. Each Crit Chance rank adds 3% critical chance, reaching 30% at rank 10. Critical hits start at 150% damage, and each Crit Amount rank adds 25%, reaching 400% at rank 10. Critical hits apply to bullets and the Laser; critical bullets are pink. Focused Shot and Split Shot are mutually exclusive upgrade paths.
- **Base:** 10 ranks each of maximum-health plating and engineering, for 20 total ranks. Engineering adds damage resistance and repairs after each wave.
- **Projectile tech:** 10 Split Shot ranks, 10 Bounce Shot ranks, 10 Bounce Range ranks, 10 Explosive Rounds ranks, and 10 damage-per-meter ranks, for 50 total ranks. Split Shot is locked and inactive while the twin machine gun is equipped. When Split Shot is active on other weapons, the shot splits after traveling 120 pixels into 1 + Split Shot rank projectiles, with a 0.12-radian spread between shots. Each Split Shot rank multiplies projectile damage by 0.8. Bounce Shot replaces wall bouncing: after a full-damage first hit, the projectile redirects to the nearest enemy behind the hit enemy within range, and each bounced hit deals 60% of normal projectile damage. Bounce Shot cannot be purchased or used while Lightning is attuned. Each Bounce Shot rank adds one enemy bounce. Bounce Range starts at 140 pixels and adds 30 pixels per rank, reaching 440 pixels at rank 10. Explosive Rounds creates 50-pixel explosions and adds 10% splash damage per rank, stacking with the Cannon's existing splash damage. One in-game meter is 100 pixels, and each Longshot rank adds 0.15% damage per meter; the distance bonus is capped at +200%.
- **Laser tech:** 10 Penetration ranks and 10 Multi laser ranks, for 20 total ranks. The Laser must be equipped to purchase these upgrades. Each Penetration rank adds one target per beam, with 20% damage falloff per target. Each Multi laser rank adds a beam; secondary beams deal 45% damage.
- There are 140 total upgrades across 14 branches. Later ranks require only the previous rank and gold; there are no gun-level requirements. Rank-one upgrades cost 75 gold; later ranks cost 200 × their rank number (400, 600, and so on through rank 10 at 2,000 gold). Damage, fire-rate bonuses, plating health, and engineering repairs scale with gun level. Gold comes from enemy takedowns and wave bonuses. The Armory is available between waves and from the pause menu.
