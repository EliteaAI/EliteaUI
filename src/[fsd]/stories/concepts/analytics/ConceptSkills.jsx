import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptGrid from './ConceptGrid';
import ConceptListChart from './ConceptListChart';
import ConceptMetric from './ConceptMetric';
import { HINT, USE_BUTTONS } from './analyticsLists.constants';
import { emptyPeriod, listStyles, sum, tokens } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const ConceptSkills = memo(props => {
  const { current, previous, compare, days, range } = props;
  const [mode, setMode] = useListState('uses', 'all');
  const styles = listStyles();
  const rows = current.skills,
    before = previous.skills;
  const count = (mode === 'ins' ? 0 : sum(rows, 'own')) + (mode === 'own' ? 0 : sum(rows, 'ins'));
  const was = (mode === 'ins' ? 0 : sum(before, 'own')) + (mode === 'own' ? 0 : sum(before, 'ins'));
  return (
    <Box
      sx={styles.root}
      data-testid="concept-page-skills"
    >
      <Box sx={styles.tiles}>
        <ConceptMetric
          label="Uses"
          tooltip={HINT.sUses}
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
          tooltip={HINT.sFail}
          mode="failure"
          current={[sum(rows, 'err'), sum(rows, 'own')]}
          previous={[sum(before, 'err'), sum(before, 'own')]}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          tooltip={HINT.sSpend}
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
        values={current.runs.map(row => row[2])}
        previous={previous.runs.map(row => row[2])}
        names={['Runs']}
        compare={compare}
        days={days}
        range={range}
      />
      <ConceptGrid
        tab="skills"
        title="Skills"
        rows={rows}
        tools={current.tools}
        placeholder="Search skills"
        emptyText={`Nothing ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptSkills.displayName = 'ConceptSkills';
export default ConceptSkills;
