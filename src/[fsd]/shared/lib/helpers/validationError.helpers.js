const VALUE_ERROR_PREFIX = 'Value error, ';

/** A pydantic validation message without its `Value error, ` prefix. */
export const valueErrorBody = msg =>
  msg.startsWith(VALUE_ERROR_PREFIX) ? msg.slice(VALUE_ERROR_PREFIX.length) : msg;

const pythonToJson = str =>
  str
    .replace(/'/g, '"')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null');

const parseJson = text => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** A validation message's JSON body, read as JSON first and as a Python repr otherwise; null when it is neither. */
export const parseErrorBody = body => {
  const parsed = parseJson(body);
  return parsed === undefined ? (parseJson(pythonToJson(body)) ?? null) : parsed;
};

const connectionErrorsOfMessage = msg => {
  if (typeof msg !== 'string') return null;
  const errors = parseErrorBody(valueErrorBody(msg))?.__connection_errors__;
  return Array.isArray(errors) && errors.length > 0 ? errors : null;
};

const connectionErrorsOfToolkitEntry = entry =>
  entry?.type === 'connection_error' && !entry.code
    ? [
        {
          message: entry.msg,
          requires_authorization: entry.requires_authorization,
          configuration_title: entry.configuration_title,
          configuration_type: entry.configuration_type,
        },
      ]
    : null;

/**
 * The credentials validation says need a sign-in, as `{ configuration_title, configuration_type }`.
 * Unlike `connectionNoticeOf` it also reads a participant that has other errors, so a credential whose saved
 * login was rejected is never reported as connected.
 */
export const authorizationErrorsOf = (toolkitEntries = [], agentMessages = []) =>
  [...toolkitEntries.map(connectionErrorsOfToolkitEntry), ...agentMessages.map(connectionErrorsOfMessage)]
    .flat()
    .filter(error => error?.requires_authorization === true)
    .map(error => ({
      configuration_title: error.configuration_title,
      configuration_type: error.configuration_type,
    }));

/**
 * The notice a chat participant shows when every validation error it has is a connection error, else null.
 * `requiresAuthorization` holds only when each of those connection errors just needs the user to sign in.
 */
export const connectionNoticeOf = (toolkitEntries = [], agentMessages = []) => {
  const groups = [
    ...toolkitEntries.map(connectionErrorsOfToolkitEntry),
    ...agentMessages.map(connectionErrorsOfMessage),
  ];
  if (groups.length === 0 || groups.some(errors => !errors)) return null;

  const errors = groups.flat();
  const requiresAuthorization = errors.every(error => error.requires_authorization === true);
  const shown = requiresAuthorization
    ? errors[0]
    : errors.find(error => error.requires_authorization !== true);
  return { message: shown.message || 'Connection error', requiresAuthorization };
};
