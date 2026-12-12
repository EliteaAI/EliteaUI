import { memo, useMemo } from 'react';

import { Box } from '@mui/material';

import ConceptFailureRates from './ConceptFailureRates';
import ConceptGrid from './ConceptGrid';
import ConceptMetric from './ConceptMetric';
import ConceptSwitch from './ConceptSwitch';
import { HINT } from './analyticsLists.constants';
import { emptyPeriod, listStyles, toolKind } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const FILTER_BUTTONS = [
  { value: 'all', label: 'All' },
  { value: 'agents', label: 'Agents' },
  { value: 'tools', label: 'Tools' },
];
const METRICS = [
  ['llm', 'Failed model calls', HINT.hLlm],
  ['tool', 'Failed tool calls', HINT.hTool],
  ['api', 'Failed API requests', HINT.hApi],
];

const ConceptHealth = memo(props => {
  const { current, previous, compare, days, range } = props;
  const [filter, setFilter] = useListState('filter', 'all');
  const styles = conceptHealthStyles();
  const h = current.health;
  const worst = useMemo(
    () =>
      [
        ...current.agents.map(row => ({
          ...row,
          t: 'agents',
          ty: row.kind === 'pipeline' ? 'Pipeline' : 'Agent',
        })),
        ...current.tools.map(row => ({
          ...row,
          t: 'tools',
          ty: { pipeline: 'Pipeline', agent: 'Agent', tool: 'Tool' }[toolKind(row.n)],
        })),
      ]
        .filter(row => row.err > 0 && (filter === 'all' || filter === row.t))
        .sort((a, b) => b.err - a.err)
        .slice(0, 10),
    [current, filter],
  );
  return (
    <Box
      sx={styles.root}
      data-testid="concept-page-health"
    >
      <Box sx={styles.tiles}>
        {METRICS.map(([type, label, tooltip]) => (
          <ConceptMetric
            key={type}
            label={label}
            tooltip={tooltip}
            mode="failure"
            current={(h[type] || [0, 0]).slice(0, 2).reverse()}
            previous={(previous.health[type] || [0, 0]).slice(0, 2).reverse()}
            compare={compare}
            days={days}
          />
        ))}
      </Box>
      <ConceptFailureRates health={h} />
      <ConceptGrid
        tab="worst"
        title="What fails most"
        rows={worst}
        fixed
        controls={
          <ConceptSwitch
            buttons={FILTER_BUTTONS}
            value={filter}
            onChange={setFilter}
            label="Failures: entity type"
          />
        }
        emptyText={`No failed agents or tools ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptHealth.displayName = 'ConceptHealth';
/** @type {MuiSx} */
const conceptHealthStyles = () => ({
  ...listStyles(),
});
export default ConceptHealth;
