import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptDelta from './ConceptDelta';
import ConceptGrid from './ConceptGrid';
import ConceptListChart from './ConceptListChart';
import ConceptMetric from './ConceptMetric';
import { HINT } from './analyticsLists.constants';
import { average, duration, emptyPeriod, listStyles, sum, timeChange } from './analyticsLists.helpers';

const ConceptTools = memo(props => {
  const { current, previous, compare, days, range } = props;
  const styles = listStyles();
  const rows = current.tools,
    before = previous.tools;
  const averageTime = average(rows),
    was = average(before);
  return (
    <Box
      sx={styles.root}
      data-testid="concept-page-tools"
    >
      <Box sx={styles.tiles}>
        <ConceptMetric
          label="Calls"
          tooltip={HINT.tCalls}
          current={sum(rows, 'runs')}
          previous={sum(before, 'runs')}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          label="Failed calls"
          tooltip={HINT.tFail}
          mode="failure"
          current={[sum(rows, 'err'), sum(rows, 'runs')]}
          previous={[sum(before, 'err'), sum(before, 'runs')]}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          label="Average time"
          tooltip={HINT.tTime}
          value={duration(averageTime)}
          note={compare && <ConceptDelta delta={timeChange(averageTime, was)} />}
        />
      </Box>
      <ConceptListChart
        title="Calls per day"
        dates={current.dates}
        values={current.runs.map(row => row[1])}
        previous={previous.runs.map(row => row[1])}
        names={['Calls']}
        compare={compare}
        days={days}
        range={range}
      />
      <ConceptGrid
        tab="tools"
        title="Tools"
        tooltip={HINT.tAg}
        rows={rows}
        placeholder="Search tools"
        emptyText={`Nothing ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptTools.displayName = 'ConceptTools';
export default ConceptTools;
