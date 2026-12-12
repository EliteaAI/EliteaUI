import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptCard from './ConceptCard';
import ConceptCutTable from './ConceptCutTable';
import ConceptFailureRates from './ConceptFailureRates';
import ConceptTile from './ConceptTile';
import { int, percent, share } from './analytics.helpers';
import { duration, listStyles, onDay } from './analyticsLists.helpers';
import { CALL_TYPES } from './analyticsRun.constants';

const timeLong = value => (value ? `${onDay(value)}, ${value.slice(11, 19)}` : '—');
const FAIL_COLUMNS = [
  { key: 'ts', label: 'Time', width: 150, isText: true, getValue: fail => fail[0] || '', format: timeLong },
  {
    key: 'ty',
    label: 'Event type',
    width: 110,
    isText: true,
    getValue: fail => CALL_TYPES[fail[1]],
    format: value => value,
  },
  {
    key: 'n',
    label: 'Model / Tool',
    width: 0,
    isText: true,
    getValue: fail => fail[2] || '—',
    format: value => value,
  },
  { key: 'ms', label: 'Latency', width: 90, getValue: fail => fail[3], format: duration },
];
const RunHealth = memo(props => {
  const { run, row, days } = props;
  const styles = runHealthStyles();
  const failedRun = row ? Boolean(row[8]) : run.err > 0;
  const rateTile = (label, tooltip, counts, none) => (
    <ConceptTile
      label={label}
      tooltip={tooltip}
      value={counts ? percent(share(counts[1], counts[0])) : '—'}
      note={counts ? `${int(counts[1])} of ${int(counts[0])}` : none}
    />
  );
  return (
    <>
      <Box sx={listStyles().tiles}>
        {rateTile(
          'Failed model calls',
          'Model calls of this run that ended with an error.',
          run.hl.llm,
          'No model calls in this run',
        )}
        {rateTile(
          'Failed tool calls',
          'Tool calls of this run that ended with an error.',
          run.hl.tool,
          'No tool calls in this run',
        )}
        <ConceptTile
          label="Result"
          tooltip="Whether the run ended with an error. A run can succeed with failed calls inside: the agent tried again or went on."
          value={failedRun ? 'Failed' : 'Success'}
          note={run.err ? `${int(run.err)} failed call${run.err === 1 ? '' : 's'} inside` : 'No failed calls'}
          alert={failedRun}
        />
      </Box>
      <ConceptFailureRates health={{ llm: run.hl.llm, tool: run.hl.tool }} />
      {run.fails.length > 0 && (
        <ConceptCard title="Failed calls">
          <Box sx={styles.failedNames}>
            <ConceptCutTable
              rows={run.fails}
              columns={FAIL_COLUMNS}
              days={days}
              defaultSort="ts"
              defaultAscending
              label="Failed calls"
            />
          </Box>
        </ConceptCard>
      )}
    </>
  );
});
RunHealth.displayName = 'RunHealth';

/** @type {MuiSx} */
const runHealthStyles = () => ({
  failedNames: ({ palette }) => ({
    '& tbody td:nth-of-type(3)': { color: palette.text.errorStrong },
  }),
});

export default RunHealth;
