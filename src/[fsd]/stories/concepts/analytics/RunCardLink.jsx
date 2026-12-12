import { memo } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import { Link as MuiLink } from '@mui/material';

import { findEntity } from './analyticsCards.helpers';

const RunCardLink = memo(props => {
  const { tab, id, children } = props;
  const [params] = useSearchParams();
  if (!id || !findEntity(tab, id)) return children;
  const next = new URLSearchParams(params);
  ['run', 'page', 'rtab'].forEach(key => next.delete(key));
  next.set('tab', tab);
  next.set('id', id);
  return (
    <MuiLink
      component={Link}
      to={`?${next}`}
    >
      {children}
    </MuiLink>
  );
});
RunCardLink.displayName = 'RunCardLink';

export default RunCardLink;
