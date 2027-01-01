import '../../../js/copyright-year.js';
import { DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE } from './gate-auth.mjs';

async function scriptSha256Base64(script) {
  const bytes = new TextEncoder().encode(script);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  let binary = '';
  for (const byte of new Uint8Array(digest)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function buildHeaders(scriptHash = null) {
  const scriptSrc = scriptHash ? `'sha256-${scriptHash}'` : "'none'";
  return new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Netlify-CDN-Cache-Control': 'no-store',
    'Content-Security-Policy': [
      "default-src 'none'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'none'",
      `script-src ${scriptSrc}`,
      "style-src 'self'",
      "font-src 'self'",
      "img-src 'self' data:",
      "connect-src 'none'"
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
  });
}

function renderDocument({ title, bodyHtml, inlineScript = '' }) {
  const scriptTag = inlineScript ? `<script>${inlineScript}</script>` : '';
  return `<!doctype html>
<html lang="pt-PT">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#8bdc5c">
  <link rel="icon" type="image/svg+xml" href="/imagens/favicon.svg">
  <link rel="icon" type="image/png" sizes="64x64" href="/imagens/icons/favicon-v3.png">
  <link rel="stylesheet" href="/__bloqueio/gate.css">
  <title>${title}</title>
</head>
<body>
  <main class="coming-soon">
    ${bodyHtml}
    <footer class="coming-soon__footer">&copy; ${globalThis.FloristEverCopyrightYear()} Light Group · FloristEver. Todos os direitos reservados.</footer>
  </main>
  ${scriptTag}
</body>
</html>`;
}

function renderPublicPanel(message, countdownHtml = '') {
  return `<section class="coming-soon__panel" aria-labelledby="coming-soon-title">
    <div class="coming-soon__logo-wrap"><img class="coming-soon__logo" src="/__bloqueio/floristever-logo.jpg" alt="FloristEver"></div>
    <p class="coming-soon__eyebrow">FloristEver</p>
    <h1 id="coming-soon-title">Em breve</h1>
    <p class="coming-soon__message">${message}</p>
    ${countdownHtml}
  </section>`;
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
    bodyHtml: renderPublicPanel(
      safeMs === null ? 'A data de lançamento está a ser atualizada.' : 'Estamos a preparar o próximo passo.',
      countdownHtml
    ),
    inlineScript
  });
  const scriptHash = inlineScript ? await scriptSha256Base64(inlineScript) : null;
  const headers = buildHeaders(scriptHash);
  if (safeMs !== null) {
    const retrySeconds = Math.max(60, Math.min(86400, Math.ceil((safeMs - Date.now()) / 1000)));
    headers.set('Retry-After', String(retrySeconds));
  }
  return new Response(html, { status, headers });
}

export function buildUnavailableResponse() {
  const html = renderDocument({
    title: 'FloristEver — Em breve',
    bodyHtml: renderPublicPanel('A data de lançamento está a ser atualizada.')
  });
  return new Response(html, { status: 503, headers: buildHeaders() });
}

export function buildPlainBlockedResponse({ status = 503, message = 'O FloristEver abre em breve.' } = {}) {
  return new Response(message, {
    status,
    headers: new Headers({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Netlify-CDN-Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
    })
  });
}

export function buildNotFoundResponse() {
  return new Response('Não encontrado.', {
    status: 404,
    headers: new Headers({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Netlify-CDN-Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      [DEFAULT_GATE_HEADER]: DEFAULT_GATE_VALUE
    })
  });
}
