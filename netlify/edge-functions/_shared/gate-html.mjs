import { NOINDEX_HEADER, DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE } from './gate-auth.mjs';

const LOGO_SVG = `<svg class="brand-svg" viewBox="0 0 112 112" width="112" height="112" role="img" aria-label="FloristEver" focusable="false">
  <defs>
    <radialGradient id="petalG" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#fffdf5"/>
      <stop offset="68%" stop-color="#fbf1d6"/>
      <stop offset="100%" stop-color="#f2d6b6"/>
    </radialGradient>
    <radialGradient id="pinkPetalG" cx="50%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#ffd5e0"/>
      <stop offset="100%" stop-color="#f4a6b8"/>
    </radialGradient>
    <radialGradient id="goldG" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#ffe785"/>
      <stop offset="100%" stop-color="#f7b731"/>
    </radialGradient>
  </defs>
  <circle cx="56" cy="56" r="50" fill="var(--cream)" stroke="var(--ink)" stroke-width="5"/>
  <circle cx="56" cy="56" r="43" fill="none" stroke="rgba(47,90,59,0.14)" stroke-width="2" stroke-dasharray="4 5"/>
  <g stroke="var(--ink)" stroke-width="3.2" stroke-linejoin="round">
    <path d="M56 64V90" stroke-linecap="round"/>
    <path d="M56 80c-10-9-19-8-22-1 5 9 14 10 22 1z" fill="#6fcf41"/>
    <path d="M56 75c10-9 19-8 22-1-5 9-14 10-22 1z" fill="#49ad2b"/>
  </g>
  <g stroke="var(--ink)" stroke-width="3.2" stroke-linejoin="round">
    <circle cx="56" cy="30" r="12" fill="url(#pinkPetalG)"/>
    <circle cx="75.5" cy="44" r="12" fill="url(#petalG)"/>
    <circle cx="68" cy="67" r="12" fill="url(#pinkPetalG)"/>
    <circle cx="44" cy="67" r="12" fill="url(#petalG)"/>
    <circle cx="36.5" cy="44" r="12" fill="url(#pinkPetalG)"/>
    <circle cx="56" cy="49" r="12.5" fill="url(#goldG)"/>
  </g>
  <circle cx="51.5" cy="44.5" r="3.5" fill="rgba(255,255,255,0.72)"/>
</svg>`;

const PETALS_HTML = `<div class="flora" aria-hidden="true">
  <svg class="flower f1" viewBox="0 0 80 80"><g fill="#fff8e8" fill-opacity="0.52" stroke="#2f5a3b" stroke-opacity="0.16" stroke-width="2"><circle cx="40" cy="22" r="13"/><circle cx="57" cy="34" r="13"/><circle cx="51" cy="54" r="13"/><circle cx="29" cy="54" r="13"/><circle cx="23" cy="34" r="13"/></g><circle cx="40" cy="40" r="9.5" fill="#ffc93a" fill-opacity="0.65" stroke="#2f5a3b" stroke-opacity="0.18" stroke-width="2"/></svg>
  <svg class="flower f2" viewBox="0 0 80 80"><g fill="#ffd0dc" fill-opacity="0.52" stroke="#2f5a3b" stroke-opacity="0.14" stroke-width="2"><circle cx="40" cy="22" r="13"/><circle cx="57" cy="34" r="13"/><circle cx="51" cy="54" r="13"/><circle cx="29" cy="54" r="13"/><circle cx="23" cy="34" r="13"/></g><circle cx="40" cy="40" r="9" fill="#ffe07a" fill-opacity="0.7" stroke="#2f5a3b" stroke-opacity="0.16" stroke-width="2"/></svg>
  <svg class="flower f3" viewBox="0 0 80 80"><g fill="#fff8e8" fill-opacity="0.46" stroke="#2f5a3b" stroke-opacity="0.14" stroke-width="2"><circle cx="40" cy="22" r="12"/><circle cx="57" cy="34" r="12"/><circle cx="51" cy="54" r="12"/><circle cx="29" cy="54" r="12"/><circle cx="23" cy="34" r="12"/></g><circle cx="40" cy="40" r="8.5" fill="#ffc93a" fill-opacity="0.6" stroke="#2f5a3b" stroke-opacity="0.14" stroke-width="2"/></svg>
  <span class="petal p1"></span>
  <span class="petal p2"></span>
  <span class="petal p3"></span>
  <span class="petal p4"></span>
  <span class="petal p5"></span>
  <span class="petal p6"></span>
</div>`;

const SHARED_CSS = `
:root {
  --font: "Fredoka", "Quicksand", "Nunito", "Baloo 2", "Trebuchet MS", ui-rounded, system-ui, -apple-system, sans-serif;
  --ink: #2f5a3b;
  --ink-soft: rgba(47, 90, 59, 0.78);
  --meadow: #a9d96f;
  --meadow-light: #bfe68d;
  --meadow-deep: #7ebc59;
  --cream: #fbf1d6;
  --cream-2: #f3e4bd;
  --leaf: #49ad2b;
  --leaf-hover: #3d9523;
  --gold: #ffc93a;
  --pink: #f4a6b8;
  --danger: #b4234a;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  margin: 0;
  padding: 0;
  width: 100%;
  min-height: 100%;
  background-color: var(--meadow);
  -webkit-text-size-adjust: 100%;
}

body {
  margin: 0;
  padding: 0;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  font-family: var(--font);
  color: var(--ink);
  background-color: var(--meadow);
  background-image:
    radial-gradient(ellipse 68% 54% at 50% 42%, rgba(255, 255, 228, 0.48) 0%, rgba(255, 255, 228, 0) 70%),
    radial-gradient(ellipse 100% 90% at 50% 50%, rgba(169, 217, 111, 0) 48%, rgba(46, 110, 40, 0.24) 100%),
    linear-gradient(180deg, #b5e17c 0%, #a9d96f 48%, #93c962 100%);
  background-repeat: no-repeat;
  background-size: cover;
  background-attachment: fixed;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
  position: relative;
}

.flora {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.flower {
  position: absolute;
  width: clamp(58px, 10vw, 118px);
  height: auto;
  will-change: transform;
}

.f1 {
  top: clamp(14px, 5vh, 52px);
  left: clamp(12px, 5vw, 64px);
  transform: rotate(-10deg);
  animation: sway 7.5s ease-in-out infinite alternate;
}

.f2 {
  bottom: clamp(46px, 8vh, 88px);
  right: clamp(12px, 5vw, 68px);
  width: clamp(66px, 11vw, 128px);
  transform: rotate(12deg);
  animation: sway 8.8s ease-in-out infinite alternate-reverse;
}

.f3 {
  top: clamp(32px, 12vh, 110px);
  right: clamp(20px, 9vw, 120px);
  width: clamp(44px, 7vw, 82px);
  opacity: 0.72;
  animation: sway 9.2s ease-in-out infinite alternate;
}

.petal {
  position: absolute;
  border-radius: 70% 30% 65% 35% / 60% 40% 60% 40%;
  opacity: 0.55;
  animation: drift var(--d, 11s) ease-in-out infinite alternate;
}

.p1 { width: 18px; height: 12px; background: #fff8e8; top: 18%; left: 22%; --d: 9.5s; }
.p2 { width: 15px; height: 10px; background: #ffd0dc; top: 28%; left: 78%; --d: 11.5s; }
.p3 { width: 20px; height: 13px; background: #ffd0dc; bottom: 26%; left: 12%; --d: 10.5s; }
.p4 { width: 14px; height: 9px; background: #fff8e8; bottom: 20%; left: 68%; --d: 12.5s; }
.p5 { width: 16px; height: 11px; background: #ffe48d; top: 62%; left: 86%; --d: 8.8s; }
.p6 { width: 13px; height: 9px; background: #fff8e8; top: 46%; left: 7%; --d: 13s; }

@keyframes sway {
  from { transform: translateY(0) rotate(-6deg); }
  to { transform: translateY(-8px) rotate(6deg); }
}

@keyframes drift {
  from { transform: translate3d(0, 0, 0) rotate(0deg); }
  to { transform: translate3d(14px, -18px, 0) rotate(28deg); }
}

@keyframes logoIn {
  from { opacity: 0; transform: translateY(14px) scale(0.94); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}

.stage {
  position: relative;
  z-index: 1;
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: max(2rem, env(safe-area-inset-top)) clamp(1.25rem, 5vw, 3rem) clamp(1.5rem, 4vh, 2.5rem);
  text-align: center;
}

.content {
  width: min(100%, 38rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(0.85rem, 2.4vh, 1.35rem);
  animation: logoIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  margin: 0;
  background: none;
  border: 0;
  cursor: default;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.brand-svg {
  display: block;
  width: clamp(86px, 14vw, 118px);
  height: auto;
  filter: drop-shadow(0 8px 12px rgba(47, 90, 59, 0.24));
  animation: bob 5.4s ease-in-out 0.6s infinite;
}

.wordmark {
  font-size: clamp(1.05rem, 2.2vw, 1.25rem);
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--ink);
  background: var(--cream);
  border: 2.5px solid var(--ink);
  border-radius: 999px;
  padding: 0.3rem 1.05rem;
  box-shadow: 0 3px 0 rgba(47, 90, 59, 0.32);
}

h1 {
  margin: 0.15rem 0 0;
  font-size: clamp(1.9rem, 5vw, 2.95rem);
  line-height: 1.12;
  font-weight: 700;
  color: var(--ink);
  text-shadow: 0 2px 0 rgba(255, 255, 240, 0.55);
}

.lead {
  margin: 0;
  max-width: 30rem;
  font-size: clamp(1rem, 2.2vw, 1.16rem);
  line-height: 1.5;
  font-weight: 500;
  color: var(--ink-soft);
}

.countdown {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(0.5rem, 2vw, 0.9rem);
  width: min(100%, 28rem);
  margin-top: 0.55rem;
}

.unit {
  background: var(--cream);
  border: 3px solid var(--ink);
  border-radius: 20px;
  padding: clamp(0.75rem, 2.2vw, 1.05rem) 0.4rem;
  box-shadow: 0 4px 0 rgba(47, 90, 59, 0.36), inset 0 2px 0 rgba(255, 255, 255, 0.72);
}

.value {
  display: block;
  font-size: clamp(1.45rem, 4.4vw, 2.15rem);
  font-weight: 700;
  line-height: 1.05;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.label {
  display: block;
  margin-top: 0.3rem;
  font-size: clamp(0.68rem, 1.6vw, 0.76rem);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-soft);
}

.open-date {
  margin: 0.3rem 0 0;
  font-size: clamp(0.86rem, 1.8vw, 0.95rem);
  font-weight: 600;
  color: var(--ink);
  background: rgba(251, 241, 214, 0.72);
  border: 2px solid rgba(47, 90, 59, 0.25);
  border-radius: 999px;
  padding: 0.38rem 1rem;
}

.site-footer {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 100%;
  text-align: center;
  padding: 0.9rem 1rem max(1.1rem, env(safe-area-inset-bottom));
  font-size: clamp(0.74rem, 1.4vw, 0.82rem);
  font-weight: 600;
  color: rgba(47, 90, 59, 0.82);
  white-space: nowrap;
}

@media (max-width: 420px) {
  .site-footer {
    white-space: normal;
  }
}

@media (max-height: 520px) and (orientation: landscape) {
  .stage {
    padding-top: 1rem;
    padding-bottom: 0.75rem;
  }
  .brand-svg {
    width: 72px;
  }
  .content {
    gap: 0.55rem;
  }
  .countdown {
    margin-top: 0.25rem;
  }
  .site-footer {
    padding: 0.45rem 1rem 0.6rem;
  }
}

/* Modal discreto (aberto apenas após 5 toques no logótipo em < 3s no site dev) */
.auth-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 1.25rem;
  background: rgba(34, 64, 41, 0.46);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.auth-backdrop[hidden] {
  display: none;
}

.auth-dialog {
  width: min(100%, 22.5rem);
  background: var(--cream);
  border: 3px solid var(--ink);
  border-radius: 24px;
  padding: 1.5rem 1.45rem 1.35rem;
  box-shadow: 0 8px 0 rgba(47, 90, 59, 0.45), 0 22px 44px rgba(25, 55, 32, 0.34);
  text-align: left;
  animation: logoIn 0.22s ease-out both;
}

.auth-dialog h2 {
  margin: 0 0 1rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--ink);
  text-align: center;
}

.auth-dialog form {
  display: grid;
  gap: 0.85rem;
}

.auth-dialog label {
  display: grid;
  gap: 0.3rem;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--ink);
}

.auth-dialog input {
  width: 100%;
  padding: 0.72rem 0.9rem;
  border: 2.5px solid var(--ink);
  border-radius: 14px;
  background: #ffffff;
  color: var(--ink);
  font: inherit;
  font-size: 1rem;
  outline: none;
}

.auth-dialog input:focus {
  border-color: var(--leaf);
  box-shadow: 0 0 0 4px rgba(73, 173, 43, 0.22);
}

.auth-dialog button[type="submit"] {
  margin-top: 0.2rem;
  width: 100%;
  padding: 0.8rem 1rem;
  border: 3px solid var(--ink);
  border-radius: 16px;
  background: linear-gradient(180deg, #6fcf41 0%, #49ad2b 100%);
  color: #ffffff;
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 0 rgba(47, 90, 59, 0.45);
}

.auth-dialog button[type="submit"]:hover {
  background: linear-gradient(180deg, #62c435 0%, #3d9523 100%);
}

.auth-dialog button[type="submit"]:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 rgba(47, 90, 59, 0.45);
}

.auth-dialog button[type="submit"]:disabled {
  opacity: 0.72;
  cursor: wait;
}

.auth-status {
  min-height: 1.25rem;
  margin: 0.75rem 0 0;
  text-align: center;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--danger);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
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
  <meta name="theme-color" content="#a9d96f">
  ${robotsMeta}
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  ${PETALS_HTML}
  <main class="stage">
    ${bodyHtml}
  </main>
  <footer class="site-footer">&copy; 2026 Light Group. Todos os direitos reservados.</footer>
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
    ? ''
    : `<div class="countdown" role="timer" aria-live="off" aria-label="Contagem decrescente até à abertura">
        <div class="unit"><span class="value" id="cd-days">--</span><span class="label">Dias</span></div>
        <div class="unit"><span class="value" id="cd-hours">--</span><span class="label">Horas</span></div>
        <div class="unit"><span class="value" id="cd-mins">--</span><span class="label">Min</span></div>
        <div class="unit"><span class="value" id="cd-secs">--</span><span class="label">Seg</span></div>
      </div>
      <p class="open-date">Abertura oficial: 15 de janeiro de 2027, 00:00 (Lisboa)</p>
      <noscript><p class="open-date">Data de abertura: ${escapeHtml(openIso)}</p></noscript>`;

  const html = renderDocument({
    title: 'FloristEver — Abre em breve',
    robotsMeta: '',
    bodyHtml: `<section class="content">
      <div class="brand-mark">${LOGO_SVG}</div>
      <span class="wordmark">FloristEver</span>
      <h1>O jardim abre em breve</h1>
      <p class="lead">Estamos a cuidar das últimas flores e ramos antes da abertura oficial.</p>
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
    bodyHtml: `<section class="content">
      <div class="brand-mark" id="fe-brand">${LOGO_SVG}</div>
      <span class="wordmark">FloristEver</span>
      <h1>Versão de desenvolvimento</h1>
      <p class="lead">Acesso reservado à equipa FloristEver.</p>
    </section>
    <div id="fe-gate" class="auth-backdrop" hidden>
      <div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="fe-gate-title">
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
        <p id="fe-gate-status" class="auth-status" role="alert" aria-live="polite"></p>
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
  const heading = isDev ? 'Versão de desenvolvimento' : 'O jardim abre em breve';
  const phrase = isDev
    ? 'Acesso reservado à equipa FloristEver.'
    : 'Estamos a cuidar das últimas flores e ramos antes da abertura oficial.';
  const html = renderDocument({
    title: isDev ? 'FloristEver — Versão de desenvolvimento' : 'FloristEver — Abre em breve',
    robotsMeta: isDev ? '<meta name="robots" content="noindex, nofollow, noarchive">' : '',
    bodyHtml: `<section class="content">
      <div class="brand-mark">${LOGO_SVG}</div>
      <span class="wordmark">FloristEver</span>
      <h1>${heading}</h1>
      <p class="lead">${phrase}</p>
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
