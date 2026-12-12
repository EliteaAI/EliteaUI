import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptGrid from './ConceptGrid';
import ConceptListChart from './ConceptListChart';
import ConceptMetric from './ConceptMetric';
import { HINT, USE_BUTTONS } from './analyticsLists.constants';
import { emptyPeriod, listStyles, sum, tokens, uses } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const ConceptAgents = memo(props => {
  const { current, previous, compare, days, range } = props;
  const [mode, setMode] = useListState('uses', 'all');
  const styles = listStyles();
  const rows = current.agents,
    before = previous.agents;
  const count = uses(rows, current.tools, mode);
  const was = uses(before, previous.tools, mode);
  return (
    <Box
      sx={styles.root}
      data-testid="concept-page-agents"
    >
      <Box sx={styles.tiles}>
        <ConceptMetric
          label="Uses"
          tooltip={HINT.aUses}
          current={count}
          previous={was}
          compare={compare}
          days={days}
          buttons={USE_BUTTONS}
          selected={mode}
          onSelect={setMode}
        />
        <ConceptMetric
          label="Failed runs"
          tooltip={HINT.aFail}
          mode="failure"
          current={[sum(rows, 'err'), sum(rows, 'runs')]}
          previous={[sum(before, 'err'), sum(before, 'runs')]}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          tooltip={HINT.aSpend}
          mode="spend"
          current={[sum(rows, 'cost'), tokens(rows)]}
          previous={[sum(before, 'cost'), tokens(before)]}
          compare={compare}
          days={days}
        />
      </Box>
      <ConceptListChart
        title="Runs per day"
        dates={current.dates}
        values={current.runs.map(row => row[0])}
        previous={previous.runs.map(row => row[0])}
        names={['Runs']}
        compare={compare}
        days={days}
        range={range}
      />
      <ConceptGrid
        tab="agents"
        title="Agents & Pipelines"
        rows={rows}
        tools={current.tools}
        placeholder="Search by name"
        emptyText={`Nothing ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptAgents.displayName = 'ConceptAgents';
export default ConceptAgents;
