import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptCard from './ConceptCard';
import ConceptCutTable from './ConceptCutTable';
import ConceptTile from './ConceptTile';
import { int, percent, share } from './analytics.helpers';
import { HINT } from './analyticsLists.constants';
import { duration, listStyles, toolKind } from './analyticsLists.helpers';

const TOOL_COLUMNS = [
  {
    key: 'n',
    label: 'Tool',
    width: 0,
    isText: true,
    getValue: tool => tool[1],
    format: value => value,
    kind: tool => toolKind(tool[1]),
    link: tool => ({ tab: 'tools', id: tool[0] }),
  },
  { key: 'runs', label: 'Calls', width: 80, getValue: tool => tool[2], format: int },
  {
    key: 'err',
    label: 'Failed',
    width: 98,
    getValue: tool => (tool[2] ? tool[3] : -1),
    failed: { errors: tool => tool[3], total: tool => tool[2] },
  },
  { key: 'ms', label: 'Avg time', width: 90, getValue: tool => tool[4], format: duration },
];
const RunTools = memo(props => {
  const { run, days } = props;
  const styles = runToolsStyles();
  const calls = run.tools.reduce((total, tool) => total + tool[2], 0);
  const failed = run.tools.reduce((total, tool) => total + tool[3], 0);
  const average = calls ? run.tools.reduce((total, tool) => total + tool[2] * tool[4], 0) / calls : 0;
  return (
    <>
      <Box sx={styles.tiles}>
        <ConceptTile
          label="Calls"
          tooltip={HINT.tCalls}
          value={int(calls)}
        />
        <ConceptTile
          label="Failed calls"
          tooltip={HINT.tFail}
          value={calls ? percent(share(failed, calls)) : '—'}
          note={calls ? `${int(failed)} of ${int(calls)}` : ''}
        />
        <ConceptTile
          label="Average time"
          tooltip={HINT.tTime}
          value={duration(average)}
        />
      </Box>
      <ConceptCard
        title="Tools"
        tooltip={HINT.tAg}
      >
        <ConceptCutTable
          rows={run.tools}
          columns={TOOL_COLUMNS}
          days={days}
          label="Tools"
        />
      </ConceptCard>
    </>
  );
});
RunTools.displayName = 'RunTools';

/** @type {MuiSx} */
const runToolsStyles = () => ({
  tiles: listStyles().tiles,
});

export default RunTools;
