import { useEffect, useMemo, useState } from 'react';

import { useDispatch } from 'react-redux';

import { Box, Tooltip, Typography } from '@mui/material';

import { NO_VALUE } from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import { parseRunTimestamp } from '@/[fsd]/entities/run-history/lib/helpers';
import { analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useGetPlatformSettingsQuery } from '@/api/platformSettings';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import ComplexityLabelChip from '../components/ComplexityLabelChip';

const { NOT_SCORED_TOOLTIP, PENDING_SCORE_TOOLTIP, PENDING_WINDOW_MS } = ComplexityConstants;
const { RUN_SCORE_STATE } = ComplexityHelpers;
// One request per Run History page; the API returns at most one row per id, so nothing is cut off
const CHUNK_SIZE = 20;
// Run History has no date filter, so labels cover the retention window of scored runs
const LOOKBACK_DAYS = 400;

const COMPLEXITY_LABEL_ORDER = ['L', 'M', 'H', 'X'];

// Same muted italic as "Not enough runs" on the version table
const unscoredSx = ({ palette }) => ({
  color: palette.text.metrics || palette.text.disabled,
  fontStyle: 'italic',
});

const chunkIds = ids => {
  const chunks = [];
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) chunks.push(ids.slice(i, i + CHUNK_SIZE));
  return chunks;
};

// Viewers hold no complexity permission: the API denies them, so complexity is not offered to them (#7784).
// isKnown tells "still loading" from "denied": settings and permissions load asynchronously, and a list that
// reads the first as the second would fetch once without the complexity filter and again with it.
export const useComplexityAccess = () => {
  const { data: platformSettings, isLoading: settingsLoading } = useGetPlatformSettingsQuery();
  const { checkPermission, permissionsLoaded } = useCheckPermission();
  const switchedOn = Boolean(platformSettings?.complexity_enabled);

  return {
    // A failed settings call counts as known (complexity off); permissions only matter once it is switched on
    isKnown: !settingsLoading && (!switchedOn || Boolean(permissionsLoaded)),
    isAllowed: switchedOn && checkPermission(PERMISSIONS.complexity.view),
  };
};

export const useRunComplexityColumn = ({ entityId, rows }) => {
  const projectId = useSelectedProjectId();
  const dispatch = useDispatch();
  const { isAllowed: enabled } = useComplexityAccess();

  const chunks = useMemo(
    () => chunkIds([...new Set((rows ?? []).map(row => row.uuid).filter(Boolean))]),
    [rows],
  );
  const range = useMemo(() => ComplexityHelpers.periodRange(LOOKBACK_DAYS), []);
  const [byConversation, setByConversation] = useState(() => new Map());

  // Chunks already loaded come from the RTK cache, so Load more only requests the new page's ids
  useEffect(() => {
    if (!enabled || !projectId || !entityId || !chunks.length) return undefined;
    const subscriptions = chunks.map(conversationIds =>
      dispatch(
        analyticsApi.endpoints.analyticsComplexityDetail.initiate({
          projectId,
          entityId,
          conversationIds,
          ...range,
          limit: conversationIds.length,
        }),
      ),
    );
    let cancelled = false;
    Promise.all(subscriptions.map(subscription => subscription.unwrap().catch(() => null))).then(results => {
      if (cancelled) return;
      const next = new Map();
      results.forEach(result => (result?.runs ?? []).forEach(run => next.set(run.conversation_id, run)));
      setByConversation(next);
    });
    return () => {
      cancelled = true;
      subscriptions.forEach(subscription => subscription.unsubscribe());
    };
  }, [enabled, projectId, entityId, chunks, range, dispatch]);

  return useMemo(() => {
    if (!enabled) return null;
    return {
      id: 'complexity',
      // Short header so the chip column stays narrow; the full name shows on hover
      label: 'Complexity',
      title: 'Complexity',
      width: '7.5rem',
      // Unscored runs sort last
      sortValue: row => {
        const run = byConversation.get(row.uuid);
        const index = COMPLEXITY_LABEL_ORDER.indexOf(run?.label);
        return index === -1 ? COMPLEXITY_LABEL_ORDER.length : index;
      },
      render: row => {
        const run = byConversation.get(row.uuid);
        const state = ComplexityHelpers.runScoreState(
          run,
          parseRunTimestamp(row.updated_at || row.created_at),
          PENDING_WINDOW_MS,
        );
        if (state !== RUN_SCORE_STATE.scored) {
          const pending = state === RUN_SCORE_STATE.pending;
          return (
            <Tooltip
              title={pending ? PENDING_SCORE_TOOLTIP : NOT_SCORED_TOOLTIP}
              placement="top"
            >
              <Typography
                variant="bodySmall"
                sx={unscoredSx}
                data-testid={pending ? 'run-complexity-pending' : 'run-complexity-not-scored'}
              >
                {pending ? 'Scoring…' : NO_VALUE}
              </Typography>
            </Tooltip>
          );
        }
        return (
          <Tooltip
            title={ComplexityHelpers.runTooltip(run)}
            placement="top"
          >
            <Box component="span">
              <ComplexityLabelChip
                label={run.label}
                testId="run-complexity-label"
              />
            </Box>
          </Tooltip>
        );
      },
    };
  }, [enabled, byConversation]);
};
