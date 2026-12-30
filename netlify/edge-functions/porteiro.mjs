import {
  NOINDEX_HEADER,
  SESSION_COOKIE_NAME,
  applyNoStoreHeaders,
  buildClearSessionCookie,
  getCookieValue,
  getSiteMode,
  parseDevUsers,
  parseOpenAtMs,
  parseSessionSecret,
  readEnv,
  verifySessionToken
} from './_shared/gate-auth.mjs';
import {
  buildDevLoginResponse,
  buildNotFoundResponse,
  buildPlainBlockedResponse,
  buildPublicBlockResponse,
  buildUnavailableResponse
} from './_shared/gate-html.mjs';

const GOOGLE_VERIFY_PATTERN = /^\/google[a-z0-9]+\.html$/i;
const LOGIN_PATHS = new Set(['/__dev-login', '/.netlify/functions/dev-auth']);
const LOGOUT_PATH = '/sair';
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

function isHtmlRequest(request, pathname) {
  if (pathname === '/' || pathname.toLowerCase().endsWith('.html') || pathname.toLowerCase().endsWith('.htm')) {
    return true;
  }
  const secFetchMode = request.headers.get('sec-fetch-mode');
  if (secFetchMode === 'navigate') return true;
  const accept = (request.headers.get('accept') || '').toLowerCase();
  return accept.includes('text/html');
}

function finalizeHeadIfNeeded(request, response) {
  if (request.method !== 'HEAD') return response;
  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers)
  });
}

function cloneWithHeaders(response, mutate) {
  const headers = new Headers(response.headers);
  mutate(headers);
  const body = NULL_BODY_STATUSES.has(response.status) ? null : response.body;
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export function createGateHandler({ envGetter = readEnv, nowFn = () => Date.now() } = {}) {
  return async function gateHandler(request, context) {
    let mode = null;
    try {
      mode = getSiteMode(envGetter);
      const url = new URL(request.url);
      const pathname = url.pathname;
      const lowerPath = pathname.toLowerCase();
      const wantsHtml = isHtmlRequest(request, pathname);

      // Fail-closed se SITE_MODE estiver em falta ou inválido.
      if (!mode) {
        const res = wantsHtml
          ? buildUnavailableResponse({ isDev: false })
          : buildPlainBlockedResponse({ status: 503, isDev: false, message: 'Acesso temporariamente indisponível.' });
        return finalizeHeadIfNeeded(request, res);
      }

      if (mode === 'publico') {
        // Login/logout nunca existem no site público (mesmo após o lançamento).
        if (LOGIN_PATHS.has(lowerPath) || lowerPath === LOGOUT_PATH) {
          return finalizeHeadIfNeeded(request, buildNotFoundResponse({ isDev: false }));
        }

        // Exceções mínimas públicas (não expõem ficheiros do jogo).
        if (
          lowerPath === '/robots.txt'
          || lowerPath === '/sitemap.xml'
          || lowerPath === '/favicon.ico'
          || GOOGLE_VERIFY_PATTERN.test(pathname)
        ) {
          return context.next();
        }

        const openAtMs = parseOpenAtMs(envGetter('GAME_OPEN_AT'));
        if (openAtMs === null) {
          const res = wantsHtml
            ? buildUnavailableResponse({ isDev: false })
            : buildPlainBlockedResponse({ status: 503, isDev: false, message: 'Acesso temporariamente indisponível.' });
          return finalizeHeadIfNeeded(request, res);
        }

        if (nowFn() < openAtMs) {
          const res = wantsHtml
            ? await buildPublicBlockResponse({ openAtMs, status: 503 })
            : buildPlainBlockedResponse({ status: 503, isDev: false, message: 'O FloristEver abre em breve.' });
          return finalizeHeadIfNeeded(request, res);
        }

        return context.next();
      }

      // SITE_MODE === 'dev'
      if (lowerPath === '/robots.txt') {
        const headers = new Headers({
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store, max-age=0',
          'CDN-Cache-Control': 'no-store',
          'Netlify-CDN-Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Robots-Tag': NOINDEX_HEADER
        });
        return finalizeHeadIfNeeded(request, new Response('User-agent: *\nDisallow: /\n', { status: 200, headers }));
      }

      if (lowerPath === '/sitemap.xml') {
        return finalizeHeadIfNeeded(request, buildNotFoundResponse({ isDev: true }));
      }

      if (lowerPath === LOGOUT_PATH) {
        const headers = new Headers({
          Location: '/',
          'Set-Cookie': buildClearSessionCookie(),
          'Cache-Control': 'no-store, max-age=0',
          'CDN-Cache-Control': 'no-store',
          'Netlify-CDN-Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'X-Robots-Tag': NOINDEX_HEADER
        });
        return new Response(null, { status: 302, headers });
      }

      if (LOGIN_PATHS.has(lowerPath)) {
        const response = await context.next();
        return cloneWithHeaders(response, (headers) => {
          applyNoStoreHeaders(headers, { isDev: true, isBlocked: false, varyCookie: true });
        });
      }

      if (lowerPath === '/favicon.ico') {
        const response = await context.next();
        return cloneWithHeaders(response, (headers) => {
          headers.set('X-Robots-Tag', NOINDEX_HEADER);
        });
      }

      const secret = parseSessionSecret(envGetter('SESSION_SECRET'));
      const users = parseDevUsers(envGetter('DEV_USERS'));
      if (!secret || !users) {
        const res = wantsHtml
          ? await buildDevLoginResponse({ status: 503 })
          : buildPlainBlockedResponse({ status: 503, isDev: true, message: 'Acesso reservado.' });
        return finalizeHeadIfNeeded(request, res);
      }

      const token = getCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
      const session = await verifySessionToken({
        token,
        secret,
        users,
        nowMs: nowFn()
      });

      if (!session) {
        const res = wantsHtml
          ? await buildDevLoginResponse({ status: 401 })
          : buildPlainBlockedResponse({ status: 401, isDev: true, message: 'Autenticação necessária.' });
        return finalizeHeadIfNeeded(request, res);
      }

      const response = await context.next();
      return cloneWithHeaders(response, (headers) => {
        applyNoStoreHeaders(headers, { isDev: true, isBlocked: false, varyCookie: true });
      });
    } catch {
      const isDev = mode === 'dev';
      const res = isHtmlRequest(request, new URL(request.url).pathname)
        ? buildUnavailableResponse({ isDev })
        : buildPlainBlockedResponse({ status: 503, isDev, message: 'Acesso temporariamente indisponível.' });
      return finalizeHeadIfNeeded(request, res);
    }
  };
}

export default createGateHandler();

export const config = {
  path: '/*',
  excludedPath: ['/api/*', '/account/reset-password', '/sw.js', '/__bloqueio/*']
};
