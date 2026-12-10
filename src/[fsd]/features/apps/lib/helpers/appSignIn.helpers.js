// lean: 16 KB; the real answer is about 2 KB. Raise it if the sign-in data of the worker grows
const MAX_AUTH_METADATA_LENGTH = 16384;
const MAX_AUTH_METADATA_DEPTH = 8;

const ALLOWED_KEYS = [
  'server_url',
  'resource_metadata',
  'resource_metadata_url',
  'authorization_servers',
  'provided_settings',
];

// has_mcp_client_secret is a flag the dialog reads and is not in this list
const SECRET_KEYS = new Set([
  'access_token',
  'authorization',
  'client_secret',
  'id_token',
  'mcp_client_secret',
  'mcp_tokens',
  'password',
  'refresh_token',
  'token',
]);

const OAUTH_SERVER_URL_KEYS = [
  'authorization_endpoint',
  'token_endpoint',
  'registration_endpoint',
  'revocation_endpoint',
];

const isPlainObject = value => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const isHttpsUrl = value => typeof value === 'string' && /^https:\/\//i.test(value);

const isHttpsList = value => Array.isArray(value) && value.every(isHttpsUrl);

// The token exchange goes to these addresses, so a plain http address is refused
const hasValidAddresses = metadata => {
  const {
    server_url: serverUrl,
    resource_metadata_url: resourceUrl,
    authorization_servers: servers,
  } = metadata;
  if (serverUrl !== undefined && !isHttpsUrl(serverUrl)) return false;
  if (resourceUrl !== undefined && !isHttpsUrl(resourceUrl)) return false;
  if (servers !== undefined && !isHttpsList(servers)) return false;

  const resource = metadata.resource_metadata;
  if (resource === undefined) return true;
  if (resource.authorization_servers !== undefined && !isHttpsList(resource.authorization_servers)) {
    return false;
  }
  const oauthServer = resource.oauth_authorization_server;
  if (oauthServer === undefined || oauthServer === null) return true;
  if (!isPlainObject(oauthServer)) return false;
  return OAUTH_SERVER_URL_KEYS.every(key => oauthServer[key] == null || isHttpsUrl(oauthServer[key]));
};

const hasValidTypes = metadata =>
  (metadata.resource_metadata === undefined || isPlainObject(metadata.resource_metadata)) &&
  (metadata.provided_settings === undefined || isPlainObject(metadata.provided_settings));

// The first level is the object itself
const hasSecretKey = (value, level) => {
  if (value === null || typeof value !== 'object') return false;
  if (level > MAX_AUTH_METADATA_DEPTH) return true;
  const items = Array.isArray(value) ? value : Object.values(value);
  if (!Array.isArray(value) && Object.keys(value).some(key => SECRET_KEYS.has(key.toLowerCase()))) {
    return true;
  }
  return items.some(item => hasSecretKey(item, level + 1));
};

/**
 * Reads the sign-in data that the app sends with its sign-in request.
 * The data comes from a frame, so it is checked before the dialog uses it.
 * An unusable value gives null, and the caller then asks the platform check for the data.
 *
 * @param {unknown} value - the authMetadata field of the message
 * @returns {Object | null} a copy with the allowed keys only, or null
 */
export const readSignInAuthMetadata = value => {
  if (!isPlainObject(value)) return null;

  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    // A loop or a BigInt cannot be sent as JSON, so it is not sign-in data
    return null;
  }
  if (text.length > MAX_AUTH_METADATA_LENGTH) return null;

  const kept = {};
  ALLOWED_KEYS.forEach(key => {
    if (Object.hasOwn(value, key)) kept[key] = value[key];
  });
  if (!Object.keys(kept).length) return null;
  if (!hasValidTypes(kept) || !hasValidAddresses(kept) || hasSecretKey(kept, 1)) return null;

  // The copy drops what JSON cannot hold and shares nothing with the message
  return JSON.parse(JSON.stringify(kept));
};
