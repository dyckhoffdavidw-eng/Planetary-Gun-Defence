# Security

Planetary Gun Defence is a static browser/PWA game with an Electron Windows wrapper. It has no accounts, backend, database, analytics, third-party scripts, or runtime npm dependencies. `npm audit --omit=dev` reports zero vulnerabilities for the shipped runtime.

## Protections in this repository

- **Browser:** strict Content Security Policy with no inline or third-party script sources, no referrer, no forms, no objects, and no framing of other sites. `server.cjs` adds anti-framing, MIME-sniffing, permissions, and cross-origin isolation headers and serves only an allowlist of public game files.
- **Offline/PWA:** the service worker handles same-origin GET requests only, uses a fixed precache list, and caches only successful basic responses.
- **Electron:** context isolation and sandboxing are enabled, Node integration is disabled, web security is enforced, permissions are denied by default, unexpected navigation is blocked, and external links are restricted to the NASA credit URL.
- **Distribution:** Windows packages are built from the same source as the browser version. Release checks include syntax checks and launch tests for the unpacked, zip, and portable builds.

## Limits

No software can be guaranteed "unhackable."

- Browser game state (gold, unlocks, and scores) is client-side and can be modified by someone controlling their own device. It must not be treated as authoritative for competitive or multiplayer play.
- GitHub Pages cannot set all security headers. Use `server.cjs` or a static host that supports `_headers` for the full header set, including `frame-ancestors 'none'`.
- Windows artifacts are unsigned unless a code-signing certificate is configured. Signing and publishing checksums are recommended for public distribution.

## Checks

```powershell
npm run test:syntax
npm audit --omit=dev
```