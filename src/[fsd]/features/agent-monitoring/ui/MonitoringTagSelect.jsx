import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { SingleSelect } from '@/[fsd]/shared/ui/select';

import { useMonitoredAgentTagsQuery } from '../api/agentMonitoringApi';

// The tags on the agent's versions, so a tag pick can only name a tag that exists. A stored tag no
// version carries any more is still offered, marked, so the admin sees why the agent is skipped.
const MonitoringTagSelect = memo(props => {
  const { projectId, applicationId, value, onChange, testId } = props;
  const { currentData, isFetching } = useMonitoredAgentTagsQuery({ projectId, applicationId });
  const tags = currentData?.tags;

  const styles = monitoringTagSelectStyles();

  const options = useMemo(() => {
    const list = (tags ?? []).map(tag => ({ value: tag, label: tag }));
    if (value && tags && !tags.some(tag => tag.toLowerCase() === value.toLowerCase())) {
      list.unshift({ value, label: `${value} (no version has it)` });
    }
    return list;
  }, [tags, value]);

  const isEmpty = Boolean(tags) && !options.length;
  let hint = '';
  if (isEmpty) hint = 'No version of this agent has a tag. Tag a version, or use the default version.';
  else if (!value) hint = 'Pick a tag.';

  return (
    <Box
      sx={styles.root}
      data-testid={testId}
    >
      <SingleSelect
        showBorder
        label="Tag"
        options={options}
        value={value}
        onValueChange={onChange}
        disabled={isFetching || isEmpty}
        showEmptyPlaceholder={false}
        inputProps={{ 'aria-label': 'Version tag' }}
      />
      {hint && (
        <Typography
          variant="bodySmall"
          color={isEmpty || !value ? 'error' : 'text.secondary'}
          data-testid={`${testId}-hint`}
        >
          {hint}
        </Typography>
      )}
    </Box>
  );
});

MonitoringTagSelect.displayName = 'MonitoringTagSelect';

/** @type {MuiSx} */
const monitoringTagSelectStyles = () => ({
  root: { width: '11rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' },
});

export default MonitoringTagSelect;
