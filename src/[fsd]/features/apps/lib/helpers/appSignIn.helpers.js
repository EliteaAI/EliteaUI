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

// Key names are compared with no case, "_" or "-", so clientSecret and client-secret match client_secret.
// The names that hold "secret" or "password" are refused too. A name that only holds "token"
// (token_endpoint, id_token_signing_alg_values_supported) is part of the discovery data and stays allowed
const SECRET_KEYS = new Set([
  'accesstoken',
  'apikey',
  'authorization',
  'clientsecret',
  'idtoken',
  'mcpclientsecret',
  'mcptokens',
  'privatekey',
  'refreshtoken',
  'token',
]);
const SECRET_KEY_PARTS = ['secret', 'password'];
// A prefix does not hide a secret: x-api-key, bearer_token, my_private_key and credentials end like one.
// Only the end of the name counts, so token_endpoint and credential_type stay allowed
const SECRET_KEY_ENDINGS = ['token', 'tokens', 'apikey', 'privatekey', 'credentials'];
// A flag the dialog reads, not a secret. It is a flag only while its value is a boolean
const ALLOWED_FLAG_KEYS = new Set(['hasmcpclientsecret']);

// userinfo_endpoint is not pinned: the dialog never reads it, and Microsoft v2.0 serves it from
// graph.microsoft.com, so a pin would refuse real data
const OAUTH_SERVER_URL_KEYS = [
  'authorization_endpoint',
  'token_endpoint',
  'registration_endpoint',
  'revocation_endpoint',
  'issuer',
];

// The settings the dialog reads. A dialog setting can override the form values, so nothing else passes
const ALLOWED_SETTINGS_KEYS = [
  'mcp_client_id',
  'scopes',
  'oauth_app_id',
  'credential_type',
  'has_mcp_client_secret',
  'has_pat',
];

// The prototype check refuses class instances and other non-plain objects that a message can carry
const isPlainObject = value => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

// An https address with a host, as a URL object, or null
const parseHttpsUrl = value => {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname ? url : null;
  } catch {
    return null;
  }
};

const isSecretKey = (key, value) => {
  const name = key.toLowerCase().replace(/[_-]/g, '');
  if (ALLOWED_FLAG_KEYS.has(name) && typeof value === 'boolean') return false;
  return (
    SECRET_KEYS.has(name) ||
    SECRET_KEY_PARTS.some(part => name.includes(part)) ||
    SECRET_KEY_ENDINGS.some(ending => name.endsWith(ending))
  );
};

// The user is sent to these addresses and the token exchange goes to them, so each one is https
// and has the origin of the credential. Another host would open a sign-in page the platform did not choose
const hasValidAddresses = (metadata, origin) => {
  const isSignInAddress = value => parseHttpsUrl(value)?.origin === origin;
  const isSignInList = value => Array.isArray(value) && value.every(isSignInAddress);

  const {
    server_url: serverUrl,
    resource_metadata_url: resourceUrl,
    authorization_servers: servers,
  } = metadata;
  // The server URL is the resource, not a sign-in address, so only its scheme is checked
  if (serverUrl !== undefined && !parseHttpsUrl(serverUrl)) return false;
  if (resourceUrl !== undefined && !isSignInAddress(resourceUrl)) return false;
  if (servers !== undefined && !isSignInList(servers)) return false;

  const resource = metadata.resource_metadata;
  if (resource === undefined) return true;
  if (resource.authorization_servers !== undefined && !isSignInList(resource.authorization_servers)) {
    return false;
  }
  // Like server_url, this is the resource and not a sign-in address, so only its scheme is checked
  if (resource.resource != null && !parseHttpsUrl(resource.resource)) return false;
  const oauthServer = resource.oauth_authorization_server;
  if (oauthServer === undefined || oauthServer === null) return true;
  if (!isPlainObject(oauthServer)) return false;
  return OAUTH_SERVER_URL_KEYS.every(key => oauthServer[key] == null || isSignInAddress(oauthServer[key]));
};

const hasValidTypes = metadata =>
  (metadata.resource_metadata === undefined || isPlainObject(metadata.resource_metadata)) &&
  (metadata.provided_settings === undefined || isPlainObject(metadata.provided_settings));

const pickSettings = settings =>
  Object.fromEntries(
    ALLOWED_SETTINGS_KEYS.filter(key => settings[key] !== undefined).map(key => [key, settings[key]]),
  );

// The dialog signs in only with an authorization server, an authorization endpoint and a token endpoint
const hasSignInServer = metadata => {
  const resource = metadata.resource_metadata;
  const servers = resource?.authorization_servers?.length
    ? resource.authorization_servers
    : metadata.authorization_servers;
  const oauthServer = resource?.oauth_authorization_server;
  return Boolean(
    servers?.length &&
    isPlainObject(oauthServer) &&
    oauthServer.authorization_endpoint &&
    oauthServer.token_endpoint,
  );
};

// The first level is the object itself
const hasSecretKey = (value, level) => {
  if (value === null || typeof value !== 'object') return false;
  if (level > MAX_AUTH_METADATA_DEPTH) return true;
  const items = Array.isArray(value) ? value : Object.values(value);
  if (!Array.isArray(value) && Object.entries(value).some(([key, item]) => isSecretKey(key, item))) {
    return true;
  }
  return items.some(item => hasSecretKey(item, level + 1));
};

/**
 * Reads the sign-in data that the app sends with its sign-in request.
 * The data comes from a frame, so it is checked before the dialog uses it.
 * An unusable value gives null, and the caller then asks the platform check for the data.
 * The sign-in addresses must have the origin of the credential's discovery endpoint.
 *
 * @param {unknown} value - the authMetadata field of the message
 * @param {unknown} discoveryEndpoint - oauth_discovery_endpoint of the credential that was found
 * @returns {Object | null} a copy with the allowed keys only, or null
 */
export const readSignInAuthMetadata = (value, discoveryEndpoint) => {
  const origin = parseHttpsUrl(discoveryEndpoint)?.origin;
  if (!origin || !isPlainObject(value)) return null;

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
    // A key with no value is no data: JSON would drop it, and an empty copy must not open the dialog
    if (Object.hasOwn(value, key) && value[key] !== undefined) kept[key] = value[key];
  });
  if (!Object.keys(kept).length) return null;
  if (!hasValidTypes(kept)) return null;
  // Only the settings of the dialog stay, at both places, so the secret-name check is not the only guard
  if (kept.provided_settings) kept.provided_settings = pickSettings(kept.provided_settings);
  const nested = kept.resource_metadata?.provided_settings;
  if (nested !== undefined) {
    if (!isPlainObject(nested)) return null;
    kept.resource_metadata.provided_settings = pickSettings(nested);
  }
  if (!hasValidAddresses(kept, origin) || hasSecretKey(kept, 1)) return null;
  // Data without a server to sign in to would open a dialog that cannot sign in. The caller then runs the check
  if (!hasSignInServer(kept)) return null;

  // The copy drops what JSON cannot hold and shares nothing with the message
  return JSON.parse(JSON.stringify(kept));
};
