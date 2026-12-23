import { memo, useCallback } from 'react';

import { useNavigate } from 'react-router-dom';

import { Alert, Box } from '@mui/material';

import { agentUrl } from '@/[fsd]/features/agent-monitoring/lib/helpers/agentMonitoring.helpers';
import { useRunMonitoredAgents } from '@/[fsd]/features/agent-monitoring/lib/hooks/useRunMonitoredAgents.hooks';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';

import {
  COMPLEXITY_PARTS,
  DISCOVERY_PARTS,
  MONITORING_NEEDS,
  MONITORING_PARTS,
  NEED_ACTIONS,
  PROJECT_QUALITY_TABS,
} from '../lib/constants/projectQuality.constants';
import { buildNeeds, formatDay, formatUtcDay, sumCounts, withValues } from '../lib/helpers/overview.helpers';
import { useOverviewData } from '../lib/hooks/useOverviewData.hooks';
import QualityNeeds from './QualityNeeds';
import QualityTile from './QualityTile';

const formatNumber = value => (value ?? 0).toLocaleString('en-US');

// The Overview tab: a tile per tab in the order of the tabs, each opening its tab, and «What needs you». Run again
// queues the agents that scored low (the team's Run now), Sign in opens the agent whose toolkit needs it, Rework opens
// the descriptions to rework. A tile shows only for a tab the user may open.
const QualityOverview = memo(props => {
  const { tabIds, canManage, onOpenTab } = props;
  const navigate = useNavigate();
  const { run, isRunning } = useRunMonitoredAgents();
  const { monitoring, discovery, complexity, complexityCounts, range, lastResult, isError } =
    useOverviewData(tabIds);
  const styles = qualityOverviewStyles();

  const has = tab => tabIds.includes(tab);
  const tiles = monitoring?.tiles;
  const discoveryCounts = discovery?.counts;
  const discoveryTotal = sumCounts(discoveryCounts);
  // meta.last_checked is a backend item; until the answer carries it, the newest check of the page stands in
  const lastChecked = discovery?.meta?.last_checked;

  const needs = buildNeeds({
    monitoring: has(PROJECT_QUALITY_TABS.monitoring) ? monitoring : null,
    discoveryCounts: has(PROJECT_QUALITY_TABS.discoverability) ? discoveryCounts : null,
    canManage,
  });

  const handleAction = useCallback(
    need => {
      const { action } = need;
      if (action.type === NEED_ACTIONS.run) run(action.applicationIds);
      else if (action.type === NEED_ACTIONS.rework)
        onOpenTab({ tab: PROJECT_QUALITY_TABS.discoverability, check: 'needs_rework' });
      else if (action.applicationId) navigate(agentUrl(action.applicationId));
      else onOpenTab({ tab: PROJECT_QUALITY_TABS.monitoring, ...MONITORING_NEEDS.oauth.filters });
    },
    [navigate, onOpenTab, run],
  );

  return (
    <Box sx={styles.root}>
      {isError && <Alert severity="error">Failed to load some of the project quality numbers.</Alert>}
      <Box sx={styles.tiles}>
        {has(PROJECT_QUALITY_TABS.monitoring) && (
          <QualityTile
            label="Monitoring"
            asOf={lastResult ? `Last result ${formatDay(lastResult)}` : ''}
            value={monitoring ? (tiles?.passed ?? 0) : '—'}
            suffix={monitoring ? `of ${tiles?.monitored ?? 0} pass` : ''}
            parts={withValues(MONITORING_PARTS, tiles)}
            onOpen={() => onOpenTab({ tab: PROJECT_QUALITY_TABS.monitoring })}
            testId="quality-overview-tile-monitoring"
          />
        )}
        {has(PROJECT_QUALITY_TABS.complexity) && (
          <QualityTile
            label="Complexity"
            asOf={`Last 30 days: ${formatUtcDay(range.dateFrom)} – ${formatUtcDay(ComplexityHelpers.lastCoveredDay(range.dateTo))}`}
            value={complexityCounts ? complexityCounts.H + complexityCounts.X : '—'}
            suffix={complexityCounts ? `of ${complexity.rows.length} high or extreme` : ''}
            parts={withValues(COMPLEXITY_PARTS, complexityCounts)}
            onOpen={() => onOpenTab({ tab: PROJECT_QUALITY_TABS.complexity })}
            testId="quality-overview-tile-complexity"
          />
        )}
        {has(PROJECT_QUALITY_TABS.discoverability) && (
          <QualityTile
            label="Discoverability"
            asOf={lastChecked ? `Last check ${formatDay(lastChecked)}` : ''}
            value={discoveryCounts ? formatNumber(discoveryCounts.ok) : '—'}
            suffix={discoveryCounts ? `of ${formatNumber(discoveryTotal)} pass` : ''}
            parts={withValues(DISCOVERY_PARTS, discoveryCounts)}
            onOpen={() => onOpenTab({ tab: PROJECT_QUALITY_TABS.discoverability })}
            testId="quality-overview-tile-discoverability"
          />
        )}
      </Box>
      <QualityNeeds
        needs={needs}
        onAction={handleAction}
        busy={isRunning}
      />
    </Box>
  );
});

QualityOverview.displayName = 'QualityOverview';

/** @type {MuiSx} */
const qualityOverviewStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  tiles: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' },
});

export default QualityOverview;
