import { memo, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsListsHelpers, AnalyticsPeriodHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsHealth } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsFailureRates from './AnalyticsFailureRates';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { HEALTH_FILTER_BUTTONS, HEALTH_METRICS } = AnalyticsV2Constants;
const { normalizeName, worstRows } = AnalyticsListsHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const NO_CALLS = [0, 0];

// [failed, calls] out of the type's [calls, failed, average ms]
const failedOf = (health, type) => (health?.[type] ?? NO_CALLS).slice(0, 2).reverse();

// Health: failed model calls, tool calls and API requests; failure rate by type; what fails most
const AnalyticsHealth = memo(props => {
  const { projectId, range, compare, days, getHref, onOpen } = props;

  const styles = analyticsListStyles();
  const [filter, setFilter] = useState('all');

  const { data, isError } = useAnalyticsHealth({ projectId, range, withPrevious: compare });

  const kindOfTool = useMemo(() => {
    const agents = new Map(
      (data?.agents ?? []).map(agent => [normalizeName(agent.name), agent.kind || 'agent']),
    );
    return name => agents.get(normalizeName(name)) ?? 'tool';
  }, [data]);

  const worst = useMemo(
    () => (data ? worstRows({ agents: data.agents, tools: data.tools, filter, kindOfTool }) : []),
    [data, filter, kindOfTool],
  );

  if (!data) return <AnalyticsListState isError={isError} />;

  const withBefore = compare && Boolean(data.before);

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-page-health"
    >
      <Box sx={styles.tiles}>
        {HEALTH_METRICS.map(([type, label, tooltip]) => (
          <AnalyticsMetric
            key={type}
            mode="failure"
            label={label}
            tooltip={tooltip}
            current={failedOf(data.current, type)}
            previous={failedOf(data.before, type)}
            compare={withBefore}
            days={days}
            testId={`analytics-tile-health-${type}`}
          />
        ))}
      </Box>
      <AnalyticsFailureRates health={data.current} />
      <AnalyticsListTable
        tab="worst"
        title="What fails most"
        rows={worst}
        fixed
        emptyText={`No failed agents or tools ${emptyPeriod(range)}.`}
        getHref={getHref}
        onOpen={onOpen}
        controls={
          <AnalyticsSwitch
            buttons={HEALTH_FILTER_BUTTONS}
            value={filter}
            onChange={setFilter}
            label="Failures: entity type"
          />
        }
      />
    </Box>
  );
});

AnalyticsHealth.displayName = 'AnalyticsHealth';

export default AnalyticsHealth;
