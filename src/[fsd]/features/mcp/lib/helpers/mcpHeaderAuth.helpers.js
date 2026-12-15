// Twin of elitea_sdk has_configured_authorization: the runtime sends this header and never starts OAuth (#7988)
const AUTHORIZATION_SCHEMES = new Set(['bearer', 'basic', 'token']);
const MCP_PARAM_PLACEHOLDER_RE = /(?<!\{)\{(\w+)\}(?!\})/;

export const hasConfiguredAuthorization = headers => {
  let parsed = headers;
  if (typeof parsed === 'string' && parsed.trim()) {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return false;
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const key = Object.keys(parsed).find(name => name.toLowerCase() === 'authorization');
  if (key === undefined) return false;
  const value = parsed[key];
  if (typeof value === 'string' && MCP_PARAM_PLACEHOLDER_RE.test(value)) return false;
  const parts = String(value ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return parts.length > 0 && !(parts.length === 1 && AUTHORIZATION_SCHEMES.has(parts[0].toLowerCase()));
};
