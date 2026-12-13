import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { AppLink } from '@/[fsd]/shared/ui';

const { DUPLICATES_ADVICE, MAX_LISTED_DUPLICATES } = DiscoverabilityConstants;

const DiscoveryDuplicatesHint = memo(props => {
  const { kind, duplicates, duplicatesTotal } = props;

  const styles = discoveryDuplicatesHintStyles();
  const listedDuplicates = duplicates.slice(0, MAX_LISTED_DUPLICATES);
  const unlistedCount = duplicatesTotal - listedDuplicates.length;

  return (
    <Box
      sx={styles.root}
      data-testid="discovery-duplicates-hint"
    >
      <Typography variant="bodySmall">
        {DiscoverabilityHelpers.buildDuplicatesLead(kind, duplicatesTotal)}
      </Typography>
      <Box
        component="ul"
        sx={styles.list}
      >
        {listedDuplicates.map(duplicate => (
          <Typography
            key={duplicate.id}
            component="li"
            variant="bodySmall"
          >
            <AppLink
              to={DiscoverabilityHelpers.buildEntityEditorPath(kind, duplicate.id, duplicate.name)}
              sx={styles.link}
              data-testid="discovery-duplicate-link"
            >
              {DiscoverabilityHelpers.buildDuplicateLabel(duplicate)}
            </AppLink>
          </Typography>
        ))}
        {unlistedCount > 0 && (
          <Typography
            component="li"
            variant="bodySmall"
            data-testid="discovery-duplicates-more"
          >
            and {unlistedCount} more
          </Typography>
        )}
      </Box>
      <Typography variant="bodySmall">{DUPLICATES_ADVICE}</Typography>
    </Box>
  );
});

DiscoveryDuplicatesHint.displayName = 'DiscoveryDuplicatesHint';

/** @type {MuiSx} */
const discoveryDuplicatesHintStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  list: {
    margin: 0,
    paddingLeft: '1.25rem',
  },
  link: ({ palette }) => ({
    color: palette.primary.main,
    textDecoration: 'underline',
  }),
});

export default DiscoveryDuplicatesHint;
