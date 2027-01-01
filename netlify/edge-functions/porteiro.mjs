import {
  getSiteMode,
  parseOpenAtMs,
  readEnv
} from './_shared/gate-auth.mjs';
import {
  buildNotFoundResponse,
  buildPlainBlockedResponse,
  buildPublicBlockResponse,
  buildUnavailableResponse
} from './_shared/gate-html.mjs';

const GOOGLE_VERIFY_PATTERN = /^\/google[a-z0-9]+\.html$/i;
const LOGIN_PATHS = new Set(['/__dev-login', '/.netlify/functions/dev-auth', '/sair']);
const STATIC_ICON_PATHS = new Set([
  '/favicon.ico',
  '/imagens/favicon.svg',
  '/imagens/icons/favicon-v3.png'
]);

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

export function createGateHandler({ envGetter = readEnv, nowFn = () => Date.now() } = {}) {
  return async function gateHandler(request, context) {
    try {
      const url = new URL(request.url);
      const pathname = url.pathname;
      const lowerPath = pathname.toLowerCase();
      const wantsHtml = isHtmlRequest(request, pathname);

      if (LOGIN_PATHS.has(lowerPath)) {
        return finalizeHeadIfNeeded(request, buildNotFoundResponse());
      }

      if (getSiteMode(envGetter) !== 'publico') {
        const response = wantsHtml
          ? buildUnavailableResponse()
          : buildPlainBlockedResponse({ status: 503, message: 'O FloristEver abre em breve.' });
        return finalizeHeadIfNeeded(request, response);
      }

      if (
        lowerPath === '/robots.txt'
        || lowerPath === '/sitemap.xml'
        || STATIC_ICON_PATHS.has(lowerPath)
        || GOOGLE_VERIFY_PATTERN.test(pathname)
      ) {
        return context.next();
      }

      const openAtMs = parseOpenAtMs(envGetter('GAME_OPEN_AT'));
      if (openAtMs === null) {
        const response = wantsHtml
          ? buildUnavailableResponse()
          : buildPlainBlockedResponse({ status: 503, message: 'O FloristEver abre em breve.' });
        return finalizeHeadIfNeeded(request, response);
      }

      if (nowFn() < openAtMs) {
        const response = wantsHtml
          ? await buildPublicBlockResponse({ openAtMs, status: 503 })
          : buildPlainBlockedResponse({ status: 503, message: 'O FloristEver abre em breve.' });
        return finalizeHeadIfNeeded(request, response);
      }

      return context.next();
    } catch {
      const pathname = new URL(request.url).pathname;
      const response = isHtmlRequest(request, pathname)
        ? buildUnavailableResponse()
        : buildPlainBlockedResponse({ status: 503, message: 'O FloristEver abre em breve.' });
      return finalizeHeadIfNeeded(request, response);
    }
  };
}

export default createGateHandler();

export const config = {
  path: '/*',
  excludedPath: [
    '/api/*',
    '/account/reset-password',
    '/sw.js',
    '/__bloqueio/*',
    '/imagens/favicon.svg',
    '/imagens/icons/favicon-v3.png'
  ]
};
