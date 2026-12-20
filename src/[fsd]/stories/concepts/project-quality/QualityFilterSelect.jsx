// A filter over a tab's table, one look on every tab as the prototype draws it: «Status: All ⌄» in the 12 px of the
// table's bar, no frame — the team's SingleSelect with its value written as «<name>: <option>» (no name: the option alone).
// «All» is the empty value: without displayEmpty MUI's Select draws nothing for it and the filter showed a bare chevron.
import { memo, useCallback } from 'react';

import { Typography } from '@mui/material';

import { SingleSelect } from '@/[fsd]/shared/ui/select';

const QualityFilterSelect = memo(props => {
  const { name, value, options, onChange, testId } = props;
  const renderValue = useCallback(
    option => (
      <Typography
        variant="labelSmall"
        color="inherit"
        component="div"
        noWrap
      >
        {name ? `${name}: ${option?.label ?? ''}` : option?.label}
      </Typography>
    ),
    [name],
  );
  return (
    <SingleSelect
      separateLabel
      displayEmpty
      label=""
      value={value}
      options={options}
      onValueChange={onChange}
      customRenderValue={renderValue}
      showEmptyPlaceholder={false}
      inputProps={{ 'aria-label': name || options[0]?.label }}
      data-testid={testId}
    />
  );
});

QualityFilterSelect.displayName = 'QualityFilterSelect';

export default QualityFilterSelect;
