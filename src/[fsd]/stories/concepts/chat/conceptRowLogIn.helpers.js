// Which sign-in a row asks for — exactly when the team's warning line would end with its «Log in.» link, so the same
// order of checks as ParticipantWarning: a row never has both «Fix» and «Log in». Read by ParticipantWarning.swap.
export const logInOnRow = status => {
  const before =
    status.isSkippedContainer ||
    status.isPublishedAgentGone ||
    status.isVersionUnavailable ||
    status.isSkillGone ||
    status.isSkillVersionUnavailable ||
    status.hasMisconfigurationErrors ||
    status.shouldDisableThisItem ||
    status.mcpIsDisconnected ||
    status.blockedToolkitNames?.length ||
    status.someToolsAreUnavailable;
  if (before) return null;
  if (status.remoteMcpLoggedOut) return 'mcp';
  if (status.storedLoginLoggedOut) return 'storedLogin';
  if (status.openApiOAuthLoggedOut) return 'openapi';
  return null;
};

// Whether a row gets «Fix»: a misconfiguration the team's warning line would end with its «Check the …» link
export const fixOnRow = status =>
  Boolean(status.hasMisconfigurationErrors) &&
  !status.governedRefusal &&
  !status.isSkippedContainer &&
  !status.isPublishedAgentGone &&
  !status.isVersionUnavailable &&
  !status.isSkillGone &&
  !status.isSkillVersionUnavailable;

// The warning line of such a row: the team's text without the link
export const getLogInText = (kind, status) =>
  ({
    mcp: 'Server is disconnected! Reconnect it to use.',
    storedLogin: `${status.storedLoginLoggedOut?.label} requires authorization.`,
    openapi: 'OpenAPI requires authorization.',
  })[kind];
