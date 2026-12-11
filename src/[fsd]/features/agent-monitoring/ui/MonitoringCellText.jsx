import { memo } from 'react';

import { Tooltip, Typography } from '@mui/material';

export const EMPTY_CELL = '—';

// A one-line cell value; `title` adds a tooltip with the full text
const MonitoringCellText = memo(props => {
  const { children, testId, title } = props;

  const content = (
    <Typography
      variant="bodySmall"
      component="span"
      noWrap
      data-testid={testId}
    >
      {children || EMPTY_CELL}
    </Typography>
  );
  if (!title) return content;
  return (
    <Tooltip
      title={title}
      placement="top"
    >
      {content}
    </Tooltip>
  );
});

MonitoringCellText.displayName = 'MonitoringCellText';

export default MonitoringCellText;
