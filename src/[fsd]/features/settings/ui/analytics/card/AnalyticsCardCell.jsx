import { memo } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import { Box, Link } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';

import AnalyticsKindName from '../components/AnalyticsKindName';
import AnalyticsFailedCell from '../lists/AnalyticsFailedCell';

// One cell of a card's table: a failure count with its share, a response's status, a name with its icon, or plain text
const AnalyticsCardCell = memo(props => {
  const { column, row, getHref } = props;

  const styles = analyticsCardCellStyles();

  if (column.cell === 'failed')
    return (
      <AnalyticsFailedCell
        failed={column.value(row)}
        of={row[column.of]}
      />
    );

  if (column.cell === 'status')
    return column.value(row) ? (
      <Box
        component="span"
        sx={styles.error}
      >
        Failed
      </Box>
    ) : (
      'Success'
    );

  const text = column.format(row);
  const target = column.link?.(row);
  const isLinked = Boolean(target && getHref);
  const content = isLinked ? (
    <Link
      component={RouterLink}
      to={getHref(target)}
      sx={styles.link}
    >
      {text}
    </Link>
  ) : (
    text
  );
  const kind = column.kind?.(row);
  if (kind)
    return (
      <AnalyticsKindName
        kind={kind}
        isLinked={isLinked}
      >
        {content}
      </AnalyticsKindName>
    );
  if (!column.isText) return content;

  return (
    <Text.EllipsisTypography
      variant="inherit"
      color="inherit"
      sx={styles.text}
    >
      {content}
    </Text.EllipsisTypography>
  );
});

AnalyticsCardCell.displayName = 'AnalyticsCardCell';

/** @type {MuiSx} */
const analyticsCardCellStyles = () => ({
  text: { marginRight: 0 },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
  link: ({ palette }) => ({
    color: palette.primary.main,
    textDecoration: 'none',
    '&:hover': { textDecoration: 'underline' },
  }),
});

export default AnalyticsCardCell;
