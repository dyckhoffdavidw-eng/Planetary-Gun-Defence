# Planetary Gun Defence

A browser and Windows desktop base-defence game set against a real NASA/Webb deep-space image, with gun and base skill trees plus Fire, Ice, and Lightning weapon infusions.

## Share with friends

- **Browser:** send https://dyckhoffdavidw-eng.github.io/Planetary-Gun-Defence/ — no download or installation required.
- **Mobile (Android & iOS):** open the browser link above on the phone, then tap **Install app** on Android, or **Share → Add to Home Screen** on iPhone/iPad. The game launches fullscreen with its own icon and works offline. Served over HTTPS with a strict Content-Security-Policy and a same-origin service worker.
- **Windows:** two installers in each release:
  - **Recommended:** https://github.com/dyckhoffdavidw-eng/Planetary-Gun-Defence/releases/download/v1.6.2/Planetary-Gun-Defence-Setup-1.6.0.exe — one-click installer, no admin rights needed (installs into the user profile). Unsigned, so Windows SmartScreen may warn on the first run.
  - **No-install option:** https://github.com/dyckhoffdavidw-eng/Planetary-Gun-Defence/releases/download/v1.6.2/Planetary-Gun-Defence-1.6.0-win.zip — extract anywhere and double-click `Planetary Gun Defence.exe`. Runs without installing anything or needing Node.js/Electron.

## Sign in & global leaderboard (v1.6.2)

Players can create a free account (email + password) and compete on a global leaderboard. Your best run — the highest wave reached and kills in that wave — is saved to your account automatically when a run ends, and never lowered by later runs.

- **Sign in:** the **Sign in** button on the menu (or the game-over card after a run) opens the account panel. Creating an account also asks for a commander name, shown on the leaderboard; rename it any time from the account panel.
- **Leaderboard:** the **Leaderboard** button in the header, menu, or game-over card shows the top 10 commanders worldwide, highlights your own entry, and shows your personal best.
- **Guests:** playing without an account works exactly as before, and the board is visible as read-only. If you sign in, the next run you finish posts automatically.
- **Offline / unconfigured:** when there is no internet, or the Supabase project is not yet configured, the game stays fully playable and simply reports the leaderboard as unavailable.

### Backend setup (Supabase)

The cloud side is a free-tier [Supabase](https://supabase.com) project:

1. Create a project at https://supabase.com and note the **Project URL** and public **anon key** (Project Settings → API).
2. Run `supabase-schema.sql` in the project's SQL editor (Dashboard → SQL). It creates the `leaderboard_entries` table with row level security (public read, no direct writes) and the `submit_score(p_wave, p_kills)` function that owns every write — it only ever updates the signed-in player's own row, and only when the new score beats their current best.
3. Paste the URL and anon key into `supabase-config.js`.

That key is public by design: it only grants read access to the board and is protected server-side by RLS. Scores are game-client-verified (a modified client could submit inflated numbers), which is acceptable for a casual board.

This uses no npm packages — `cloud.js` is a small REST client that works under the strict CSP in the browser, PWA, and Electron builds. Email auto-confirmation can be turned off in Supabase (Authentication → Providers → Email) so sign-ups are immediate; otherwise new accounts must confirm by email first.

## The weapon art (v1.6.1 – v1.6.4)

Each weapon is drawn with hardware-grounded military/CIWS details — counterweight housings, armored shrouds with thermal vents, rivets, panel seams, ammunition drums and belts, pronged muzzle brakes, status lights, and (for the Laser) glowing capacitor cells — so the five weapons read as one mechanical system instead of a simple barrel. Uninfused shots fire as glowing lime-green plasma.

## The black base, acid lines, and side turrets (v1.6.4)

The base is a bigger, more aggressive obsidian installation: black hull plating with acid-green edges, corner blades, hazard chevrons, a glowing reactor conduit, vent grilles, and radar masts, with **PGD-01** hull markings. Acid-green feed lines flow continuously through the side pods and up the pedestal into the turret, and the same lime plasma powers the gun's shots.

Two side **defense towers** — one on each pod, unlocked from the Armory's Weapons tab for **5,000 gold each** — defend the base on their own. Each big twin-barrel turret tracks the closest creature on its side, fires lime plasma bolts about once per second, and deals light damage that scales with gun level. Their kills pay out the usual gold and XP. Locked towers show their 5K price on the pad.

## Player options (v1.6.2)

An **Options** button in the header (and on the pause menu) opens the systems console. Every option applies immediately, is saved per device, and covers:

- **Sound effects** on/off (the M key still toggles at any time)
- **Base health bar** above the battlefield, on/off
- **Enemy health bars** above damaged enemies, color-coded green/yellow/red
- **Screen shake** when the base takes a hit
- **Aiming guide**: a dashed targeting line from the gun to your aim point
- **Show FPS counter** in the footer

## Play in a browser

Open `index.html` in a modern browser. No installation is required.

## Run the hardened website

The browser build is a static site with no third-party scripts; the only network calls it makes are to your own Supabase project (optional leaderboard, see above). For local/production-style hosting with the full security header set, run:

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

The standalone executable is created at `dist\Planetary-Gun-Defence-Setup-1.6.0.exe` (installer), with a `dist\Planetary-Gun-Defence-1.6.0-win.zip` no-install archive alongside it. Send either to other Windows users; they do not need Node.js or Electron installed.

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
- Enemy health, damage, gold, and XP scale with both wave number and gun level. Health grows steeply: about 22% more per wave plus an additional 9% every five waves (and 5% per gun level), so later waves are considerably tougher than the same waves in early versions. Gold rewards grow much more slowly than before (11% per wave, 5% per gun level). Enemy takedowns and wave bonuses award 0.75× gold.

## Skill trees

- **Gunnery:** 10 bullet-damage ranks (+1 each), 10 fire-rate ranks (+0.6 shots/sec each), 10 Single shot ranks, 10 Crit Chance ranks, and 10 Crit Amount ranks, for 50 total ranks. Each Single shot rank adds 50% projectile damage and multiplies fire rate by 0.8, with the fire-rate penalty compounding across ranks. Each Crit Chance rank adds 3% critical chance, reaching 30% at rank 10. Critical hits start at 150% damage, and each Crit Amount rank adds 25%, reaching 400% at rank 10. Critical hits apply to bullets and the Laser; critical bullets are pink. Focused Shot and Split Shot are mutually exclusive upgrade paths.
- **Base:** 10 ranks each of maximum-health plating and engineering, for 20 total ranks. Engineering adds damage resistance and repairs after each wave.
- **Shield tech:** 10 ranks each of Shield capacity (Aegis Core), Recharge (Reboot Pulse), Deflection (Deflector), Thorns (Spiked Plating), and Damage reduction (Bulwark), for 50 total ranks. Installing capacity adds a deflector shield with **+25 capacity per rank** that absorbs every hit before base health takes damage and fully reboots at the start of each wave; purchasing capacity refills it. While the shield holds, enemies stop at its edge and batter it there — and enemy shells explode on the bubble instead of reaching the base. Recharge adds **+3 shield regeneration per second per rank**, active after 3 seconds without the base taking a hit. Deflection adds **+4% damage resistance per rank while the shield holds**. Thorns reflects **+12 damage per rank** (scaling with gun level) to any creature that strikes the base or the shield, killing them if the reflected damage runs out — reflected kills award normal gold and XP. Damage reduction (Bulwark) adds **+5% resistance per rank** at all times. A vivid light-blue energy bubble rings the whole base while the shield holds, flashing when something strikes it; the shield is shown in the live stats console.
- **Projectile tech:** 10 Split Shot ranks, 10 Bounce Shot ranks, 10 Bounce Range ranks, 10 Explosive Rounds ranks, and 10 damage-per-meter ranks, for 50 total ranks. Split Shot is locked and inactive while the twin machine gun is equipped. When Split Shot is active on other weapons, the shot splits after traveling 120 pixels into 1 + Split Shot rank projectiles, with a 0.12-radian spread between shots. Each Split Shot rank multiplies projectile damage by 0.8. Bounce Shot replaces wall bouncing: after a full-damage first hit, the projectile redirects to the nearest enemy behind the hit enemy within range, and each bounced hit deals 60% of normal projectile damage. Bounce Shot cannot be purchased or used while Lightning is attuned. Each Bounce Shot rank adds one enemy bounce. Bounce Range starts at 140 pixels and adds 30 pixels per rank, reaching 440 pixels at rank 10. Explosive Rounds creates 50-pixel explosions and adds 10% splash damage per rank, stacking with the Cannon's existing splash damage. One in-game meter is 100 pixels, and each Longshot rank adds 0.15% damage per meter; the distance bonus is capped at +200%.
- **Laser tech:** 10 Penetration ranks and 10 Multi laser ranks, for 20 total ranks. The Laser must be equipped to purchase these upgrades. Each Penetration rank adds one target per beam, with 20% damage falloff per target. Each Multi laser rank adds a beam; secondary beams deal 45% damage.
- There are 190 total upgrades across 19 branches. Later ranks require only the previous rank and gold; there are no gun-level requirements. Rank-one upgrades cost 75 gold; later ranks cost 200 × their rank number (400, 600, and so on through rank 10 at 2,000 gold). Damage, fire-rate bonuses, plating health, shield capacity, and engineering repairs scale with gun level. Gold comes from enemy takedowns and wave bonuses. The Armory is available between waves and from the pause menu, and the Skill trees tab lists every branch as a compact row so the whole arsenal is visible at a glance.
