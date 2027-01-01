import { NOINDEX_HEADER, DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE } from './gate-auth.mjs';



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
    "style-src 'self'",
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
  <meta name="theme-color" content="#fbf1d6">
  <link rel="icon" type="image/jpeg" href="/__bloqueio/floristever-logo.jpg">
  <link rel="stylesheet" href="/__bloqueio/gate.css">
  ${robotsMeta}
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <main class="coming-soon" lang="pt-PT">
    <div class="coming-soon__glow" aria-hidden="true"></div>
    <svg class="coming-soon__botanical coming-soon__botanical--left" viewBox="0 0 96 128" aria-hidden="true">
      <path d="M47 120c4-30 4-57 2-82M49 73c-14-14-25-16-34-14 3 12 13 20 34 22m1 18c13-15 25-18 35-16-4 13-17 21-35 24" fill="none" stroke="#5fa36b" stroke-linecap="round" stroke-width="4"/>
      <path d="M49 34c-16-8-17-20-4-29 12 8 13 19 4 29m0 0c-2-17 7-25 21-22 1 14-7 22-21 22m0 0C31 33 23 25 27 12c14-2 22 5 22 22m0 0c8-15 19-17 29-8-5 13-15 17-29 8" fill="#f4a6b8" stroke="#e0577d" stroke-linejoin="round" stroke-width="2"/>
      <circle cx="49" cy="34" r="6" fill="#f7c948"/>
    </svg>
    <svg class="coming-soon__botanical coming-soon__botanical--right" viewBox="0 0 96 128" aria-hidden="true">
      <path d="M47 120c4-30 4-57 2-82M49 73c-14-14-25-16-34-14 3 12 13 20 34 22m1 18c13-15 25-18 35-16-4 13-17 21-35 24" fill="none" stroke="#5fa36b" stroke-linecap="round" stroke-width="4"/>
      <path d="M49 34c-16-8-17-20-4-29 12 8 13 19 4 29m0 0c-2-17 7-25 21-22 1 14-7 22-21 22m0 0C31 33 23 25 27 12c14-2 22 5 22 22m0 0c8-15 19-17 29-8-5 13-15 17-29 8" fill="#f4a6b8" stroke="#e0577d" stroke-linejoin="round" stroke-width="2"/>
      <circle cx="49" cy="34" r="6" fill="#f7c948"/>
    </svg>
    ${bodyHtml}
    <footer class="coming-soon__footer">&copy; 2026 Light Group. Todos os direitos reservados.</footer>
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
      <div class="coming-soon__logo-wrap"><img class="coming-soon__logo" src="/__bloqueio/floristever-logo.jpg" alt="FloristEver"></div>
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

  trigger.addEventListener('dragstart', (event) => {
    event.preventDefault();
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
      <div class="coming-soon__logo-wrap" id="fe-brand"><img class="coming-soon__logo" src="/__bloqueio/floristever-logo.jpg" alt="FloristEver"></div>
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
      <div class="coming-soon__logo-wrap"><img class="coming-soon__logo" src="/__bloqueio/floristever-logo.jpg" alt="FloristEver"></div>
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
