'use strict';

// Minimal production static server for the browser build. It serves only the
// game's public assets, never directory listings or repository files, and adds
// the security headers that GitHub Pages cannot set on its own.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const HOST = process.env.HOST || '127.0.0.1';
const parsedPort = Number.parseInt(process.env.PORT || '8080', 10);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 8080;
const ROOT = __dirname;

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "manifest-src 'self'",
  "connect-src 'self' https://*.supabase.co",
  "font-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'"
].join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY'
};

const PUBLIC_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/game.js', ['game.js', 'text/javascript; charset=utf-8']],
  ['/supabase-config.js', ['supabase-config.js', 'text/javascript; charset=utf-8']],
  ['/cloud.js', ['cloud.js', 'text/javascript; charset=utf-8']],
  ['/sw.js', ['sw.js', 'text/javascript; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json; charset=utf-8']],
  ['/space-background.jpg', ['space-background.jpg', 'image/jpeg']],
  ['/icon.png', ['icon.png', 'image/png']],
  ['/icon-192.png', ['icon-192.png', 'image/png']],
  ['/icon-512.png', ['icon-512.png', 'image/png']],
  ['/icon-192-maskable.png', ['icon-192-maskable.png', 'image/png']],
  ['/icon-512-maskable.png', ['icon-512-maskable.png', 'image/png']]
]);

function send(response, status, headers = {}, body = '') {
  response.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  response.end(body);
}

const server = http.createServer(
  {
    headersTimeout: 10000,
    requestTimeout: 15000,
    maxHeadersCount: 50
  },
  (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      send(response, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed\n');
      return;
    }

    let pathname;
    try {
      pathname = new URL(request.url, 'http://localhost').pathname;
    } catch {
      send(response, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request\n');
      return;
    }

    const publicFile = PUBLIC_FILES.get(pathname);
    if (!publicFile) {
      send(response, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found\n');
      return;
    }

    const [filename, contentType] = publicFile;
    const filePath = path.join(ROOT, filename);

    fs.stat(filePath, (statError, stats) => {
      if (statError || !stats.isFile()) {
        send(response, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found\n');
        return;
      }

      const noCache = filename === 'index.html' || filename === 'sw.js';
      const headers = {
        'Cache-Control': noCache ? 'no-cache, no-store, must-revalidate' : 'public, max-age=86400',
        'Content-Length': stats.size,
        'Content-Type': contentType
      };

      if (request.method === 'HEAD') {
        send(response, 200, headers);
        return;
      }

      response.writeHead(200, { ...SECURITY_HEADERS, ...headers });
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => response.destroy());
      stream.pipe(response);
    });
  }
);

server.listen(PORT, HOST, () => {
  process.stdout.write(`Planetary Gun Defence website: http://${HOST}:${PORT}\n`);
});