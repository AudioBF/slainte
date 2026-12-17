/**
 * Fail-closed host allowlist for R2.2 local validation.
 * Rejects any non-local Supabase / Gemini target.
 */

const ALLOWED_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  '::1',
  '[::1]',
]);

const FORBIDDEN_HOST_PARTS = [
  'supabase.co',
  'functions.supabase',
  'generativelanguage.googleapis.com',
  'googleapis.com',
];

/**
 * @param {string | undefined | null} rawUrl
 * @param {string} label
 */
export function assertLocalSupabaseUrl(rawUrl, label = 'EXPO_PUBLIC_SUPABASE_URL') {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error(`${label} missing — refuse to proceed without an explicit local URL`);
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`${label} is not a valid URL: ${rawUrl}`);
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    throw new Error(
      `REFUSED: ${label} host "${host}" is not in the local allowlist (127.0.0.1/localhost).`,
    );
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`REFUSED: ${label} must use http(s)`);
  }
  for (const part of FORBIDDEN_HOST_PARTS) {
    if (rawUrl.toLowerCase().includes(part)) {
      throw new Error(`REFUSED: ${label} contains forbidden host fragment "${part}"`);
    }
  }
  return parsed;
}

/**
 * @param {string | undefined | null} rawUrl
 */
export function isAllowedLocalHost(rawUrl) {
  try {
    assertLocalSupabaseUrl(rawUrl, 'url');
    return true;
  } catch {
    return false;
  }
}

export { ALLOWED_HOSTS, FORBIDDEN_HOST_PARTS };
