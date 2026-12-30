import { NOINDEX_HEADER, DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE } from './gate-auth.mjs';

const JOGUEAGORA_CSS = `
@font-face {
  font-family: Fredoka;
  font-style: normal;
  font-display: swap;
  font-weight: 700;
  src: url("/__bloqueio/fredoka-700.woff2") format("woff2");
}
@font-face {
  font-family: Nunito;
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url("/__bloqueio/nunito-400.woff2") format("woff2");
}
:root {
  font-family: Nunito, "Segoe UI", sans-serif;
  color: #26402a;
  background: #8bdc5c;
}
* {
  box-sizing: border-box;
}
html, body {
  width: 100%;
  min-width: 0;
  min-height: 100%;
  min-height: 100dvh;
  margin: 0;
  background: #8bdc5c;
}
body {
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
}
.coming-soon {
  position: relative;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  display: grid;
  grid-template-rows: 1fr auto;
  justify-items: center;
  align-items: center;
  padding: max(20px, env(safe-area-inset-top)) 20px max(12px, env(safe-area-inset-bottom));
  background: #8bdc5c;
  background-image:
    radial-gradient(circle at 50% 18%, rgba(255, 244, 160, 0.78), transparent 42%),
    linear-gradient(145deg, #77c950, #a3df73);
  background-repeat: no-repeat;
  background-size: cover;
}
.coming-soon__glow {
  position: fixed;
  top: 50%;
  left: 50%;
  width: min(520px, 75vw);
  height: min(520px, 75vw);
  border-radius: 50%;
  background: rgba(255, 246, 214, 0.24);
  transform: translate(-50%, -54%);
  filter: blur(12px);
  pointer-events: none;
}
.coming-soon__panel {
  position: relative;
  z-index: 1;
  width: min(720px, calc(100vw - 32px));
  text-align: center;
  padding: clamp(28px, 5vw, 48px);
  border: 4px solid #1f3d22;
  border-radius: 28px;
  background: rgba(255, 253, 245, 0.96);
  box-shadow: 0 10px 0 #1f3d22;
}
.coming-soon__logo-wrap {
  display: inline-block;
  padding: 0;
  margin: 0 auto 12px;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  cursor: default;
}
.coming-soon__logo {
  display: block;
  width: min(176px, 42vw);
  height: auto;
  margin: 0 auto;
  -webkit-user-drag: none;
}
.coming-soon__eyebrow {
  margin: 0 0 8px;
  font: 700 0.78rem Fredoka, "Trebuchet MS", sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: #1f3d22;
}
.coming-soon__panel h1 {
  margin: 0;
  font: 700 clamp(2.7rem, 10vw, 5.5rem)/0.95 Fredoka, "Trebuchet MS", sans-serif;
  color: #1f3d22;
}
.coming-soon__panel--dev h1 {
  font-size: clamp(2rem, 6.2vw, 3.6rem);
  line-height: 1.04;
}
.coming-soon__message {
  max-width: 38ch;
  margin: 18px auto 24px;
  font-size: clamp(1rem, 2.8vw, 1.18rem);
  line-height: 1.5;
  color: #26402a;
}
.coming-soon__panel--dev .coming-soon__message {
  margin-bottom: 6px;
}
.coming-soon__countdown {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(6px, 2vw, 12px);
}
.coming-soon__unit {
  min-width: 0;
  padding: 12px 4px;
  border: 3px solid #1f3d22;
  border-radius: 16px;
  background: #fff6d6;
  box-shadow: 0 5px 0 #1f3d22;
}
.coming-soon__unit strong {
  display: block;
  font: 700 clamp(1.55rem, 6vw, 2.8rem)/1 Fredoka, "Trebuchet MS", sans-serif;
  color: #1f3d22;
  font-variant-numeric: tabular-nums;
}
.coming-soon__unit span {
  display: block;
  margin-top: 6px;
  font-size: 0.78rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #26402a;
}
.coming-soon__footer {
  position: relative;
  z-index: 1;
  width: 100%;
  margin-top: 18px;
  text-align: center;
  font-size: 0.78rem;
  font-weight: 800;
  color: #102114;
}
@media (max-width: 480px) {
  .coming-soon__panel {
    padding: 24px 14px 20px;
    border-radius: 22px;
  }
  .coming-soon__logo {
    width: 128px;
  }
  .coming-soon__countdown {
    gap: 5px;
  }
  .coming-soon__unit {
    padding: 10px 2px;
    border-width: 2px;
    border-radius: 12px;
  }
  .coming-soon__unit strong {
    font-size: 1.55rem;
  }
  .coming-soon__unit span {
    font-size: 0.68rem;
  }
  .coming-soon__footer {
    font-size: 0.7rem;
  }
}
@media (max-height: 520px) and (orientation: landscape) {
  .coming-soon {
    padding-top: 12px;
    padding-bottom: 10px;
  }
  .coming-soon__panel {
    padding: 18px 24px;
  }
  .coming-soon__logo {
    width: 96px;
  }
  .coming-soon__message {
    margin: 10px auto 14px;
  }
  .coming-soon__footer {
    margin-top: 10px;
  }
}

/* Modal discreto (aberto apenas após 5 toques no logótipo em < 3s no site dev) */
.fe-auth-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(16, 33, 20, 0.52);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.fe-auth-backdrop[hidden] {
  display: none;
}
.fe-auth-dialog {
  width: min(100%, 360px);
  padding: 26px 24px 22px;
  border: 4px solid #1f3d22;
  border-radius: 24px;
  background: #fffdf5;
  box-shadow: 0 8px 0 #1f3d22;
  text-align: left;
}
.fe-auth-dialog h2 {
  margin: 0 0 16px;
  font: 700 1.35rem Fredoka, "Trebuchet MS", sans-serif;
  color: #1f3d22;
  text-align: center;
}
.fe-auth-dialog form {
  display: grid;
  gap: 12px;
}
.fe-auth-dialog label {
  display: grid;
  gap: 5px;
  font-size: 0.88rem;
  font-weight: 800;
  color: #1f3d22;
}
.fe-auth-dialog input {
  width: 100%;
  padding: 11px 13px;
  border: 3px solid #1f3d22;
  border-radius: 12px;
  background: #ffffff;
  color: #1f3d22;
  font: inherit;
  font-size: 1rem;
  outline: none;
}
.fe-auth-dialog input:focus {
  border-color: #49ad2b;
  box-shadow: 0 0 0 3px rgba(139, 220, 92, 0.45);
}
.fe-auth-dialog button[type="submit"] {
  min-height: 44px;
  margin-top: 4px;
  padding: 10px 14px;
  border: 3px solid #1f3d22;
  border-radius: 12px;
  background: #f5c542;
  color: #1f3d22;
  font: 700 1rem Fredoka, "Trebuchet MS", sans-serif;
  cursor: pointer;
  box-shadow: 0 4px 0 #1f3d22;
}
.fe-auth-dialog button[type="submit"]:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 #1f3d22;
}
.fe-auth-dialog button[type="submit"]:disabled {
  opacity: 0.72;
  cursor: wait;
}
.fe-auth-status {
  min-height: 1.25em;
  margin: 12px 0 0;
  text-align: center;
  font-size: 0.86rem;
  font-weight: 800;
  color: #b4234a;
}
@media (prefers-reduced-motion: reduce) {
  * {
    scroll-behavior: auto !important;
    animation: none !important;
    transition: none !important;
  }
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
    "font-src 'self'",
    "img-src 'self' data:",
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
  <meta name="theme-color" content="#8bdc5c">
  <link rel="icon" type="image/svg+xml" href="/__bloqueio/favicon.svg">
  ${robotsMeta}
  <title>${escapeHtml(title)}</title>
  <style>${JOGUEAGORA_CSS}</style>
</head>
<body>
  <main class="coming-soon" lang="pt-PT">
    <div class="coming-soon__glow" aria-hidden="true"></div>
    ${bodyHtml}
    <footer class="coming-soon__footer">&copy; Light Group 2026 &mdash; Todos os direitos reservados.</footer>
  </main>
  ${scriptTag}
</body>
</html>`;
}

export async function buildPublicBlockResponse({ openAtMs, status = 503 }) {
  const safeMs = Number.isFinite(openAtMs) ? openAtMs : null;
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
    if (elDays) elDays.textContent = pad(days);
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
    ? ''
    : `<div class="coming-soon__countdown" role="timer" aria-label="Contagem até ao lançamento">
        <div class="coming-soon__unit"><strong id="cd-days">00</strong><span>Dias</span></div>
        <div class="coming-soon__unit"><strong id="cd-hours">00</strong><span>Horas</span></div>
        <div class="coming-soon__unit"><strong id="cd-mins">00</strong><span>Minutos</span></div>
        <div class="coming-soon__unit"><strong id="cd-secs">00</strong><span>Segundos</span></div>
      </div>`;

  const html = renderDocument({
    title: 'FloristEver — Em breve',
    robotsMeta: '',
    bodyHtml: `<section class="coming-soon__panel" aria-labelledby="coming-soon-title">
      <div class="coming-soon__logo-wrap"><img class="coming-soon__logo" src="/__bloqueio/favicon.svg" alt="FloristEver"></div>
      <p class="coming-soon__eyebrow">FloristEver</p>
      <h1 id="coming-soon-title">Em breve</h1>
      <p class="coming-soon__message">${safeMs === null ? 'A data de lançamento está a ser atualizada.' : 'Estamos a preparar o próximo passo.'}</p>
      ${countdownHtml}
    </section>`,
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
  const trigger = document.getElementById('fe-brand');
  const backdrop = document.getElementById('fe-gate');
  const form = document.getElementById('fe-gate-form');
  const userEl = document.getElementById('fe-gate-u');
  const passEl = document.getElementById('fe-gate-p');
  const statusEl = document.getElementById('fe-gate-status');
  const submitBtn = document.getElementById('fe-gate-submit');
  if (!trigger || !backdrop || !form || !userEl || !passEl || !statusEl || !submitBtn) return;

  let taps = [];
  function openModal() {
    backdrop.hidden = false;
    statusEl.textContent = '';
    setTimeout(() => userEl.focus(), 20);
  }
  function closeModal() {
    backdrop.hidden = true;
    form.reset();
    statusEl.textContent = '';
  }

  trigger.addEventListener('click', () => {
    const now = Date.now();
    taps = taps.filter((t) => now - t < 3000);
    taps.push(now);
    if (taps.length >= 5) {
      taps = [];
      openModal();
    }
  });

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdrop.hidden) closeModal();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    statusEl.textContent = '';
    submitBtn.disabled = true;
    const orig = submitBtn.textContent;
    submitBtn.textContent = 'A verificar...';
    try {
      const response = await fetch('/__dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: String(userEl.value || ''),
          password: String(passEl.value || '')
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
      submitBtn.disabled = false;
      submitBtn.textContent = orig;
    }
  });
})();`;

  const scriptHash = await scriptSha256Base64(inlineScript);
  const html = renderDocument({
    title: 'FloristEver — Versão de desenvolvimento',
    robotsMeta: '<meta name="robots" content="noindex, nofollow, noarchive">',
    bodyHtml: `<section class="coming-soon__panel coming-soon__panel--dev" aria-labelledby="coming-soon-title">
      <div class="coming-soon__logo-wrap" id="fe-brand"><img class="coming-soon__logo" src="/__bloqueio/favicon.svg" alt="FloristEver"></div>
      <p class="coming-soon__eyebrow">FloristEver</p>
      <h1 id="coming-soon-title">Versão de desenvolvimento</h1>
      <p class="coming-soon__message">Acesso reservado à equipa FloristEver.</p>
    </section>
    <div id="fe-gate" class="fe-auth-backdrop" hidden>
      <div class="fe-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="fe-gate-title">
        <h2 id="fe-gate-title">Área reservada</h2>
        <form id="fe-gate-form" method="post" action="/__dev-login" autocomplete="off">
          <label for="fe-gate-u">Utilizador
            <input id="fe-gate-u" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="64" required>
          </label>
          <label for="fe-gate-p">Senha
            <input id="fe-gate-p" name="password" type="password" autocomplete="current-password" maxlength="256" required>
          </label>
          <button id="fe-gate-submit" type="submit">Entrar</button>
        </form>
        <p id="fe-gate-status" class="fe-auth-status" role="alert" aria-live="polite"></p>
      </div>
    </div>`,
    inlineScript
  });

  return new Response(html, {
    status,
    headers: buildHeaders({ isDev: true, scriptHash })
  });
}

export function buildUnavailableResponse({ isDev = false } = {}) {
  const heading = isDev ? 'Versão de desenvolvimento' : 'Em breve';
  const phrase = isDev
    ? 'Acesso reservado à equipa FloristEver.'
    : 'Estamos a preparar o próximo passo.';
  const html = renderDocument({
    title: isDev ? 'FloristEver — Versão de desenvolvimento' : 'FloristEver — Em breve',
    robotsMeta: isDev ? '<meta name="robots" content="noindex, nofollow, noarchive">' : '',
    bodyHtml: `<section class="coming-soon__panel${isDev ? ' coming-soon__panel--dev' : ''}" aria-labelledby="coming-soon-title">
      <div class="coming-soon__logo-wrap"><img class="coming-soon__logo" src="/__bloqueio/favicon.svg" alt="FloristEver"></div>
      <p class="coming-soon__eyebrow">FloristEver</p>
      <h1 id="coming-soon-title">${heading}</h1>
      <p class="coming-soon__message">${phrase}</p>
    </section>`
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
