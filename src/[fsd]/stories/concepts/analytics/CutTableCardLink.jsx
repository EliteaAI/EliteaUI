import { memo } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import { Link as MuiLink } from '@mui/material';

import { hasCard } from './analyticsCards.helpers';

const CutTableCardLink = memo(props => {
  const { target, days, children } = props;
  const [params] = useSearchParams();
  const styles = cutTableCardLinkStyles();
  if (!target || !hasCard(target.tab, target.id, days)) return <span>{children}</span>;
  const next = new URLSearchParams(params);
  next.set('tab', target.tab);
  next.set('id', target.id);
  next.delete('run');
  next.delete('page');
  return (
    <MuiLink
      component={Link}
      to={`?${next}`}
      sx={styles.link}
    >
      {children}
    </MuiLink>
  );
});
CutTableCardLink.displayName = 'CutTableCardLink';

/** @type {MuiSx} */
const cutTableCardLinkStyles = () => ({
  link: ({ palette }) => ({
    color: palette.primary.main,
    textDecoration: 'none',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    '&:hover': { textDecoration: 'underline' },
  }),
});

export default CutTableCardLink;
