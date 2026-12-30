import { NOINDEX_HEADER, DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE } from './gate-auth.mjs';

const LOGO_SVG = `<svg class="logo" viewBox="0 0 96 96" width="84" height="84" aria-hidden="true" focusable="false">
  <rect x="4" y="4" width="88" height="88" rx="24" fill="#FFF6E5" stroke="#2F5D4A" stroke-width="5"/>
  <circle cx="48" cy="44" r="14" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="48" cy="27" r="10.5" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="64" cy="39" r="10.5" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="58" cy="57" r="10.5" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="38" cy="57" r="10.5" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="32" cy="39" r="10.5" fill="#F4A6B8" stroke="#2F5D4A" stroke-width="3.5"/>
  <circle cx="48" cy="44" r="9" fill="#F7C948" stroke="#2F5D4A" stroke-width="3.5"/>
  <path d="M48 58v20" stroke="#2F5D4A" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M48 70c-8-7-16-6-19-1 4 7 12 8 19 1z" fill="#5FA36B" stroke="#2F5D4A" stroke-width="3" stroke-linejoin="round"/>
  <path d="M48 66c8-7 16-6 19-1-4 7-12 8-19 1z" fill="#5FA36B" stroke="#2F5D4A" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const SHARED_CSS = `
:root {
  --cream: #FFF6E5;
  --grass: #A8D5A2;
  --leaf: #5FA36B;
  --deep: #2F5D4A;
  --peony: #F4A6B8;
  --raspberry: #E0577D;
  --sun: #F7C948;
  --wood: #C99A6B;
  --plum: #3A2E39;
  --font: 'Quicksand', 'Nunito', ui-rounded, 'Segoe UI', system-ui, -apple-system, sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  min-height: 100%;
  font-family: var(--font);
  color: var(--plum);
  background:
    radial-gradient(circle at 15% 18%, rgba(255, 246, 229, 0.72) 0 12%, transparent 38%),
    radial-gradient(circle at 86% 12%, rgba(244, 166, 184, 0.45) 0 10%, transparent 36%),
    radial-gradient(circle at 80% 88%, rgba(247, 201, 72, 0.28) 0 12%, transparent 40%),
    linear-gradient(160deg, #A8D5A2 0%, #87C38F 50%, #6FB17F 100%);
}
body {
  display: grid;
  place-items: center;
  padding: clamp(1rem, 4vw, 2.5rem);
}
.card {
  width: min(100%, 34rem);
  background: var(--cream);
  border: 3px solid var(--deep);
  border-radius: 26px;
  box-shadow: 0 8px 0 var(--deep), 0 24px 48px rgba(47, 93, 74, 0.22);
  padding: clamp(1.5rem, 4vw, 2.5rem);
  text-align: center;
  animation: popIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes popIn {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.logo {
  display: block;
  margin: 0 auto 1rem;
  filter: drop-shadow(0 4px 0 rgba(47, 93, 74, 0.16));
}
.badge {
  display: inline-block;
  padding: 0.32rem 0.85rem;
  border-radius: 999px;
  background: rgba(95, 163, 107, 0.16);
  border: 2px solid var(--deep);
  color: var(--deep);
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: 0.8rem;
}
.badge--dev {
  background: rgba(244, 166, 184, 0.32);
}
h1 {
  margin: 0 0 0.55rem;
  font-size: clamp(1.55rem, 4vw, 2.1rem);
  line-height: 1.15;
  color: var(--deep);
}
p {
  margin: 0 auto 1.25rem;
  max-width: 28rem;
  font-size: 0.98rem;
  line-height: 1.55;
  color: rgba(58, 46, 57, 0.9);
}
.countdown {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.6rem;
  margin: 1.35rem 0 1.2rem;
}
.unit {
  background: #FFFFFF;
  border: 2.5px solid var(--deep);
  border-radius: 16px;
  padding: 0.75rem 0.35rem;
  box-shadow: 0 3px 0 var(--deep);
}
.value {
  display: block;
  font-size: clamp(1.35rem, 4.5vw, 1.95rem);
  font-weight: 800;
  color: var(--deep);
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
}
.label {
  display: block;
  margin-top: 0.28rem;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(47, 93, 74, 0.78);
}
.meta {
  margin: 0;
  padding-top: 0.85rem;
  border-top: 2px dashed rgba(47, 93, 74, 0.25);
  font-size: 0.84rem;
  color: rgba(58, 46, 57, 0.76);
}
form {
  display: grid;
  gap: 0.9rem;
  text-align: left;
  margin-top: 1.15rem;
}
label {
  display: grid;
  gap: 0.35rem;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--deep);
}
input {
  width: 100%;
  padding: 0.78rem 0.95rem;
  border: 2.5px solid var(--deep);
  border-radius: 14px;
  background: #FFFFFF;
  color: var(--plum);
  font: inherit;
  font-size: 1rem;
  outline: none;
  transition: box-shadow 0.15s ease, border-color 0.15s ease;
}
input:focus {
  border-color: var(--leaf);
  box-shadow: 0 0 0 4px rgba(95, 163, 107, 0.25);
}
button {
  margin-top: 0.25rem;
  width: 100%;
  padding: 0.85rem 1.2rem;
  border: 3px solid var(--deep);
  border-radius: 16px;
  background: var(--leaf);
  color: #FFFFFF;
  font: inherit;
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 0 var(--deep);
  transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.12s ease;
}
button:hover { background: #4F925B; }
button:active { transform: translateY(2px); box-shadow: 0 2px 0 var(--deep); }
button:disabled { opacity: 0.72; cursor: wait; }
.status {
  min-height: 1.35rem;
  margin: 0.85rem 0 0;
  font-size: 0.88rem;
  font-weight: 700;
  color: #B4234A;
}
.footer {
  margin-top: 1.25rem;
  font-size: 0.78rem;
  color: rgba(47, 93, 74, 0.72);
}
@media (max-width: 440px) {
  .countdown { gap: 0.42rem; }
  .unit { padding: 0.62rem 0.2rem; border-radius: 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .card { animation: none; }
  input, button { transition: none; }
}
`;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

async function scriptSha256Base64(script) {
  const bytes = new TextEncoder().encode(script);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  let binary = '';
  const view = new Uint8Array(digest);
  for (let i = 0; i < view.length; i += 1) {
    binary += String.fromCharCode(view[i]);
  }
  return btoa(binary);
}

function buildHeaders({ isDev = false, scriptHash = null }) {
  const scriptSrc = scriptHash ? `'sha256-${scriptHash}'` : "'none'";
  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    isDev ? "form-action 'self'" : "form-action 'none'",
    `script-src ${scriptSrc}`,
    "style-src 'unsafe-inline'",
    "img-src data:",
    isDev ? "connect-src 'self'" : "connect-src 'none'"
  ].join('; ');

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Netlify-CDN-Cache-Control': 'no-store',
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
  });

  if (isDev) {
    headers.set('X-Robots-Tag', NOINDEX_HEADER);
  }
  return headers;
}

function renderDocument({ title, robotsMeta, bodyHtml, inlineScript = '' }) {
  const scriptTag = inlineScript ? `<script>${inlineScript}</script>` : '';
  return `<!doctype html>
<html lang="pt-PT">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#2F5D4A">
  ${robotsMeta}
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <main class="card">
    ${bodyHtml}
  </main>
  ${scriptTag}
</body>
</html>`;
}

export async function buildPublicBlockResponse({ openAtMs, status = 503 }) {
  const safeMs = Number.isFinite(openAtMs) ? openAtMs : null;
  const openIso = safeMs !== null ? new Date(safeMs).toISOString() : '';

  const inlineScript = safeMs === null ? '' : `(() => {
  const target = ${safeMs};
  const elDays = document.getElementById('cd-days');
  const elHours = document.getElementById('cd-hours');
  const elMins = document.getElementById('cd-mins');
  const elSecs = document.getElementById('cd-secs');
  const pad = (n) => String(Math.max(0, n)).padStart(2, '0');
  let reloaded = false;
  function tick() {
    const diff = Math.max(0, target - Date.now());
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (elDays) elDays.textContent = String(days).padStart(2, '0');
    if (elHours) elHours.textContent = pad(hours);
    if (elMins) elMins.textContent = pad(mins);
    if (elSecs) elSecs.textContent = pad(secs);
    if (diff === 0 && !reloaded) {
      reloaded = true;
      setTimeout(() => window.location.reload(), 1200);
    }
  }
  tick();
  setInterval(tick, 1000);
})();`;

  const scriptHash = inlineScript ? await scriptSha256Base64(inlineScript) : null;
  const countdownHtml = safeMs === null
    ? `<p class="meta">A loja está temporariamente fechada. Volta mais tarde.</p>`
    : `<div class="countdown" role="timer" aria-live="off" aria-label="Contagem decrescente até à abertura">
        <div class="unit"><span class="value" id="cd-days">--</span><span class="label">Dias</span></div>
        <div class="unit"><span class="value" id="cd-hours">--</span><span class="label">Horas</span></div>
        <div class="unit"><span class="value" id="cd-mins">--</span><span class="label">Min</span></div>
        <div class="unit"><span class="value" id="cd-secs">--</span><span class="label">Seg</span></div>
      </div>
      <p class="meta">Abertura oficial: <strong>15 de janeiro de 2027, 00:00</strong> (Lisboa)</p>
      <noscript><p class="meta">Data de abertura: ${escapeHtml(openIso)}</p></noscript>`;

  const html = renderDocument({
    title: 'FloristEver — Abre em breve',
    robotsMeta: '',
    bodyHtml: `${LOGO_SVG}
      <div class="badge">Em preparação</div>
      <h1>O jardim abre em breve</h1>
      <p>Estamos a cuidar das últimas flores e ramos antes da abertura oficial do <strong>FloristEver</strong>.</p>
      ${countdownHtml}
      <div class="footer">&copy; 2026–2027 Light Group &middot; FloristEver</div>`,
    inlineScript
  });

  const headers = buildHeaders({ isDev: false, scriptHash });
  if (safeMs !== null) {
    const retrySeconds = Math.max(60, Math.min(86400, Math.ceil((safeMs - Date.now()) / 1000)));
    headers.set('Retry-After', String(retrySeconds));
  }
  return new Response(html, { status, headers });
}

export async function buildDevLoginResponse({ status = 401 } = {}) {
  const inlineScript = `(() => {
  const form = document.getElementById('dev-login-form');
  const statusEl = document.getElementById('dev-login-status');
  const btn = document.getElementById('dev-login-submit');
  if (!form || !statusEl || !btn) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    statusEl.textContent = '';
    btn.disabled = true;
    const orig = btn.textContent;
    btn.textContent = 'A verificar...';
    const data = new FormData(form);
    try {
      const response = await fetch('/__dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: String(data.get('username') || ''),
          password: String(data.get('password') || '')
        })
      });
      if (response.ok) {
        window.location.replace('/');
        return;
      }
      if (response.status === 429) {
        statusEl.textContent = 'Demasiadas tentativas. Tenta novamente dentro de momentos.';
      } else {
        const payload = await response.json().catch(() => null);
        statusEl.textContent = (payload && payload.error) || 'Credenciais inválidas.';
      }
    } catch {
      statusEl.textContent = 'Não foi possível validar o acesso. Tenta novamente.';
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  });
})();`;

  const scriptHash = await scriptSha256Base64(inlineScript);
  const html = renderDocument({
    title: 'FloristEver Dev — Acesso protegido',
    robotsMeta: '<meta name="robots" content="noindex, nofollow, noarchive">',
    bodyHtml: `${LOGO_SVG}
      <div class="badge badge--dev">Ambiente Dev</div>
      <h1>Acesso reservado</h1>
      <p>Introduz as tuas credenciais autorizadas para aceder ao ambiente de desenvolvimento do FloristEver.</p>
      <form id="dev-login-form" method="post" action="/__dev-login" autocomplete="off">
        <label for="dev-user">Utilizador
          <input id="dev-user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="64" required>
        </label>
        <label for="dev-pass">Senha
          <input id="dev-pass" name="password" type="password" autocomplete="current-password" maxlength="256" required>
        </label>
        <button id="dev-login-submit" type="submit">Entrar</button>
      </form>
      <p id="dev-login-status" class="status" role="alert" aria-live="polite"></p>
      <div class="footer">Acesso privado &middot; Light Group</div>`,
    inlineScript
  });

  return new Response(html, {
    status,
    headers: buildHeaders({ isDev: true, scriptHash })
  });
}

export function buildUnavailableResponse({ isDev = false } = {}) {
  const html = renderDocument({
    title: 'FloristEver — Temporariamente indisponível',
    robotsMeta: isDev ? '<meta name="robots" content="noindex, nofollow, noarchive">' : '',
    bodyHtml: `${LOGO_SVG}
      <div class="badge">Bloqueado</div>
      <h1>Acesso temporariamente indisponível</h1>
      <p>O acesso a este endereço encontra-se bloqueado de momento. Tenta novamente mais tarde.</p>
      <div class="footer">&copy; 2026–2027 Light Group &middot; FloristEver</div>`
  });

  return new Response(html, {
    status: 503,
    headers: buildHeaders({ isDev, scriptHash: null })
  });
}

export function buildPlainBlockedResponse({ status = 401, isDev = false, message = 'Acesso bloqueado.' } = {}) {
  const headers = new Headers({
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Netlify-CDN-Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
  });
  if (isDev) headers.set('X-Robots-Tag', NOINDEX_HEADER);
  return new Response(message, { status, headers });
}

export function buildNotFoundResponse({ isDev = false } = {}) {
  const headers = new Headers({
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Netlify-CDN-Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
  });
  if (isDev) headers.set('X-Robots-Tag', NOINDEX_HEADER);
  return new Response('Não encontrado.', { status: 404, headers });
}
