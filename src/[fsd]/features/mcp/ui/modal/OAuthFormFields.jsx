import { memo } from 'react';

import { FormControlLabel, Typography } from '@mui/material';

import { Checkbox, Input } from '@/[fsd]/shared/ui';
import InfoTooltip from '@/[fsd]/shared/ui/tooltip/InfoTooltip';

const OAuthFormFields = memo(props => {
  const {
    clientId,
    clientSecret,
    scope,
    onClientIdChange,
    onClientSecretChange,
    onScopeChange,
    availableScopes = [],
    needClientId = false,
    needSecret = false,
    isSecretRequired = true,
    autoFocus = false,
    saveCredentials = false,
    onSaveCredentialsChange,
    showSaveCredentials = false,
    scopeLocked = false,
    hideScope = false,
  } = props;
  const styles = getStyles({ scope });
  return (
    <>
      {needClientId && (
        <Input.StyledInputEnhancer
          autoComplete="off"
          label="Client ID"
          placeholder="Enter OAuth client ID from the provider"
          onChange={onClientIdChange}
          value={clientId}
          enableAutoBlur={false}
          autoFocus={autoFocus}
          required
        />
      )}
      {needSecret && (
        <Input.StyledInputEnhancer
          autoComplete="off"
          label="Client Secret"
          placeholder={'Enter OAuth client secret'}
          onChange={onClientSecretChange}
          value={clientSecret}
          enableAutoBlur={false}
          type="password"
          required={isSecretRequired}
        />
      )}
      {!hideScope && (
        <Input.StyledInputEnhancer
          autoComplete="off"
          label={
            <Typography
              variant="bodyMedium"
              color="text.primary"
              sx={styles.labelWithIcon}
            >
              {scopeLocked ? 'Scope' : 'Scope (optional)'}
              {scopeLocked && (
                <InfoTooltip
                  infoTooltip="Set by your administrator or required by this credential."
                  sx={styles.infoIconWrapper}
                />
              )}
              {!scopeLocked && availableScopes.length > 0 && (
                <InfoTooltip
                  infoTooltip={`MCP server supports: ${availableScopes.join(', ')}.`}
                  sx={styles.infoIconWrapper}
                />
              )}
            </Typography>
          }
          onChange={onScopeChange}
          value={scope}
          placeholder="Enter OAuth scopes (space-separated)"
          enableAutoBlur={false}
          // Locked scopes wrap and stay selectable instead of a disabled one-line field cut off with "..." (#7449)
          multiline={scopeLocked}
          inputProps={scopeLocked ? { readOnly: true } : undefined}
          data-testid="oauth-scope-input"
        />
      )}
      {showSaveCredentials && (
        <FormControlLabel
          control={
            <Checkbox.BaseCheckbox
              checked={saveCredentials}
              onChange={onSaveCredentialsChange}
            />
          }
          label={
            <Typography
              variant="bodyMedium"
              color="text.primary"
            >
              Remember credentials for this session
            </Typography>
          }
          sx={styles.checkboxLabel}
        />
      )}
    </>
  );
});

/** @type {MuiSx} */
const getStyles = () => ({
  labelWithIcon: {
    display: 'flex',
    alignItems: 'center',
  },
  infoIconWrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    marginLeft: '0.25rem',
    color: 'text.secondary',
    cursor: 'default',
  },
  checkboxLabel: {
    marginTop: '0.5rem',
    marginBottom: '0.5rem',
  },
});

OAuthFormFields.displayName = 'OAuthFormFields';

export default OAuthFormFields;
