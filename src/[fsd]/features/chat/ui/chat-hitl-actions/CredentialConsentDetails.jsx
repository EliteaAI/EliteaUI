import { memo } from 'react';

import { Box, Typography } from '@mui/material';

const CredentialConsentDetails = memo(props => {
  const { consent } = props;

  return (
    <Box
      data-testid="credential-consent-details"
      sx={styles.wrapper}
    >
      {consent.toolkits.map((toolkit, toolkitIndex) => (
        <Box
          key={toolkit.ref || toolkitIndex}
          data-testid="credential-consent-toolkit"
          sx={styles.toolkit}
        >
          <Typography
            variant="labelSmall"
            sx={styles.toolkitName}
          >
            {`${toolkit.name} (${toolkit.toolkit_type})`}
          </Typography>
          <Typography
            variant="labelSmall"
            sx={styles.row}
          >
            {toolkit.own ? 'Set up by: you' : `Set up by: ${toolkit.author}`}
          </Typography>
          {toolkit.credentials.length > 0 && (
            <Typography
              variant="labelSmall"
              data-testid="credential-consent-credentials"
              sx={styles.row}
            >
              {`Your credential: ${toolkit.credentials.join(', ')}`}
            </Typography>
          )}
          {toolkit.destinations.map((destination, destinationIndex) => (
            <Typography
              key={`${destination.key}:${destinationIndex}`}
              variant="labelSmall"
              sx={styles.row}
            >
              {`${destination.key}: ${destination.value}`}
            </Typography>
          ))}
          {toolkit.destinations_total > toolkit.destinations.length && (
            <Typography
              variant="labelSmall"
              data-testid="credential-consent-more-addresses"
              sx={styles.row}
            >
              {`+${toolkit.destinations_total - toolkit.destinations.length} more addresses not shown`}
            </Typography>
          )}
          {toolkit.destinations_total === 0 && (
            <Typography
              variant="labelSmall"
              sx={styles.row}
            >
              This toolkit sets no address of its own.
            </Typography>
          )}
        </Box>
      ))}
      {consent.toolkits_total > consent.toolkits.length && (
        <Typography
          variant="labelSmall"
          data-testid="credential-consent-more-toolkits"
          sx={styles.row}
        >
          {`+${consent.toolkits_total - consent.toolkits.length} more toolkits not shown`}
        </Typography>
      )}
    </Box>
  );
});

CredentialConsentDetails.displayName = 'CredentialConsentDetails';

/** @type {MuiSx} */
const styles = {
  wrapper: ({ palette }) => ({
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.375rem',
    padding: '0.375rem 0.625rem',
    borderRadius: '0.375rem',
    border: `0.0625rem solid ${palette.border?.lines || palette.divider}`,
  }),
  toolkit: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.125rem',
  },
  toolkitName: ({ palette }) => ({
    fontSize: '0.75rem',
    fontWeight: 600,
    color: palette.text.primary,
  }),
  row: ({ palette }) => ({
    fontSize: '0.75rem',
    fontWeight: 400,
    color: palette.text.secondary,
    wordBreak: 'break-word',
  }),
};

export default CredentialConsentDetails;
