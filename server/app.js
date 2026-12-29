const express = require('express');
const http = require('http');
const fs = require('fs');
const { Server } = require('socket.io');
const path = require('path');
const { handleSocket } = require('./socketHandler');
const adminRoutes = require('./adminRoutes');
require('dotenv').config();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));

app.use((_req, res, next) => {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.gstatic.com https://www.googleapis.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "connect-src 'self' https://*.firebaseapp.com https://*.firebaseio.com https://*.googleapis.com https://securetoken.googleapis.com wss: ws:",
    "frame-src 'self' https://*.firebaseapp.com https://*.google.com",
    "form-action 'self'",
    "upgrade-insecure-requests"
  ].join('; '));
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const server = http.createServer(app);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const io = new Server(server, { cors: { origin: CLIENT_URL === '*' ? true : CLIENT_URL, methods: ['GET', 'POST'] } });

const baseFirebaseConfig = require('../shared/firebase-config.json');

app.get('/config.js', (_req, res) => {
  const sanitize = (value) => (typeof value === 'string' ? value.trim() : value);
  const firebaseConfig = {
    ...baseFirebaseConfig,
    apiKey: sanitize(process.env.FIREBASE_API_KEY) || baseFirebaseConfig.apiKey,
    authDomain: sanitize(process.env.FIREBASE_AUTH_DOMAIN) || baseFirebaseConfig.authDomain,
    projectId: sanitize(process.env.FIREBASE_PROJECT_ID) || baseFirebaseConfig.projectId,
    storageBucket: sanitize(process.env.FIREBASE_STORAGE_BUCKET) || baseFirebaseConfig.storageBucket,
    messagingSenderId: sanitize(process.env.FIREBASE_MESSAGING_SENDER_ID) || baseFirebaseConfig.messagingSenderId,
    appId: sanitize(process.env.FIREBASE_APP_ID) || baseFirebaseConfig.appId,
    measurementId: sanitize(process.env.FIREBASE_MEASUREMENT_ID) || baseFirebaseConfig.measurementId
  };
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.type('application/javascript');
  res.send(`window.__TRUCOMANIA_CONFIG__ = ${JSON.stringify({ firebaseConfig })};`);
});

app.use('/admin', adminRoutes);
app.get('/robots.txt', (_req, res) => res.type('text/plain').send('User-agent: *\nAllow: /\nSitemap: https://trucomania.onrender.com/sitemap.xml\n'));
app.get('/sitemap.xml', (_req, res) => res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://trucomania.onrender.com/</loc></url></urlset>'));

app.get('/', (_req, res) => {
  const indexPath = path.join(__dirname, '..', 'client', 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace('<title>Truco Mania</title>', '<title>TrucoMania — Jogue Truco Paulista Online</title>\n  <meta name="description" content="Jogue Truco Paulista online no TrucoMania. Crie ou entre em salas e dispute partidas multiplayer em tempo real.">\n  <meta name="robots" content="index,follow">\n  <meta property="og:type" content="website">\n  <meta property="og:title" content="TrucoMania — Jogue Truco Paulista Online">\n  <meta property="og:description" content="Jogue Truco Paulista online com partidas multiplayer em tempo real.">\n  <meta property="og:url" content="https://trucomania.onrender.com/">\n  <meta name="twitter:card" content="summary">');

  res.type('html').send(html);
});

app.use('/docs', express.static(path.join(__dirname, '..', 'docs'), { maxAge: '1d' }));

app.use(express.static(path.join(__dirname, '..', 'client'), {
  setHeaders: (res, filePath) => {
    if (/\.(?:js|css|png|jpg|jpeg|webp|gif|svg|mp3|wav|ico)$/i.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  }
}));

handleSocket(io);
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => { console.log(`TrucoMania rodando na porta ${PORT}`); });
