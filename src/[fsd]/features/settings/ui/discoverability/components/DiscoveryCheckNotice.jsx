import { memo, useEffect, useRef, useState } from 'react';

import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { Alert, Box, Typography } from '@mui/material';

import { useDiscoveryCheckQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';

import DiscoveryDuplicatesHint from './DiscoveryDuplicatesHint';

const {
  CHECK_STATES,
  KEY_WORDS_SENTENCE,
  PENDING_REREAD_DELAYS_MS,
  PENDING_TITLE,
  REWORK_REQUIREMENTS,
  REWORK_TITLE,
  STALLED_NOTE,
} = DiscoverabilityConstants;

const DiscoveryCheckNotice = memo(props => {
  const { projectId, entityType, entityId, refreshKey } = props;

  const styles = discoveryCheckNoticeStyles();

  const isUnsaved = !projectId || !entityId;
  const {
    currentData: checkResponse,
    isError,
    isFetching,
    refetch,
  } = useDiscoveryCheckQuery(
    { projectId, entityType, entityId },
    { skip: isUnsaved, refetchOnMountOrArgChange: true },
  );
  const [pendingRereadCount, setPendingRereadCount] = useState(0);

  const check = isError ? null : checkResponse;
  const checkState = check?.state ?? null;

  useEffect(() => {
    setPendingRereadCount(0);
  }, [entityType, entityId]);

  const appliedRefreshKey = useRef(refreshKey);
  useEffect(() => {
    if (appliedRefreshKey.current === refreshKey) return;
    appliedRefreshKey.current = refreshKey;
    setPendingRereadCount(0);
    if (!isUnsaved) refetch();
  }, [refreshKey, isUnsaved, refetch]);

  useEffect(() => {
    if (checkState !== CHECK_STATES.pending || isFetching) return undefined;
    if (pendingRereadCount >= PENDING_REREAD_DELAYS_MS.length) return undefined;

    const rereadTimer = setTimeout(() => {
      setPendingRereadCount(count => count + 1);
      refetch();
    }, PENDING_REREAD_DELAYS_MS[pendingRereadCount]);
    return () => clearTimeout(rereadTimer);
  }, [checkState, isFetching, pendingRereadCount, refetch]);

  if (!check) return null;

  const { kind, stalled: isStalled = false, duplicates = [], duplicates_total: duplicatesTotal = 0 } = check;
  const needsRework = checkState === CHECK_STATES.needsRework;
  const isPending = checkState === CHECK_STATES.pending;
  const hasDuplicates = duplicatesTotal > 0;

  if (!needsRework && !isPending && !hasDuplicates) return null;

  const duplicatesHint = hasDuplicates && (
    <DiscoveryDuplicatesHint
      kind={kind}
      duplicates={duplicates}
      duplicatesTotal={duplicatesTotal}
    />
  );

  return (
    <Box
      sx={styles.root}
      data-testid="discovery-check-notice"
    >
      {needsRework && (
        <Alert
          severity="warning"
          data-testid="discovery-check-rework"
        >
          <Box sx={styles.content}>
            <Typography variant="labelMedium">{REWORK_TITLE}</Typography>
            <Typography variant="bodySmall">{DiscoverabilityHelpers.buildReworkLead(kind)}</Typography>
            <Box
              component="ul"
              sx={styles.list}
            >
              {REWORK_REQUIREMENTS.map(requirement => (
                <Typography
                  key={requirement}
                  component="li"
                  variant="bodySmall"
                >
                  {requirement}
                </Typography>
              ))}
            </Box>
            <Typography variant="bodySmall">{KEY_WORDS_SENTENCE}</Typography>
            {duplicatesHint}
          </Box>
        </Alert>
      )}
      {isPending && (
        <Alert
          severity="info"
          icon={<HourglassEmptyIcon fontSize="inherit" />}
          data-testid="discovery-check-pending"
        >
          <Box sx={styles.content}>
            <Typography variant="labelMedium">{PENDING_TITLE}</Typography>
            <Typography variant="bodySmall">
              {isStalled ? STALLED_NOTE : DiscoverabilityHelpers.buildPendingCopy(kind)}
            </Typography>
          </Box>
        </Alert>
      )}
      {!needsRework && hasDuplicates && (
        <Alert
          severity="info"
          data-testid="discovery-check-duplicates"
        >
          {duplicatesHint}
        </Alert>
      )}
    </Box>
  );
});

DiscoveryCheckNotice.displayName = 'DiscoveryCheckNotice';

/** @type {MuiSx} */
const discoveryCheckNoticeStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    margin: '0.75rem 0',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.5rem',
  },
  list: {
    margin: 0,
    paddingLeft: '1.25rem',
  },
});

export default DiscoveryCheckNotice;
