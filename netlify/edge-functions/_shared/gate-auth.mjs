export const DEFAULT_GATE_HEADER = 'X-FloristEver-Gate';
export const DEFAULT_GATE_VALUE = 'blocked';

const ISO_UTC_OFFSET_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

export function readEnv(name) {
  try {
    if (typeof globalThis.Netlify?.env?.get === 'function') {
      const value = globalThis.Netlify.env.get(name);
      return typeof value === 'string' ? value : '';
    }
    if (typeof globalThis.process?.env === 'object' && globalThis.process.env !== null) {
      const value = globalThis.process.env[name];
      return typeof value === 'string' ? value : '';
    }
  } catch {
    return '';
  }
  return '';
}

export function getSiteMode(envGetter = readEnv) {
  const raw = envGetter('SITE_MODE').trim().toLowerCase();
  return raw === 'publico' ? 'publico' : null;
}

export function parseOpenAtMs(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!ISO_UTC_OFFSET_PATTERN.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}
