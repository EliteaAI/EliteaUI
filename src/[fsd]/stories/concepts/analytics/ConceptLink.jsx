import { memo } from 'react';

import { Link } from '@mui/material';

// The text link of Usage («View in Analytics»), as a button: it switches a tab or opens a table
const ConceptLink = memo(props => {
  const { children, onClick, sx = {}, testId } = props;

  const styles = conceptLinkStyles();

  return (
    <Link
      component="button"
      type="button"
      onClick={onClick}
      sx={[styles.link, sx]}
      data-testid={testId}
    >
      {children}
    </Link>
  );
});

ConceptLink.displayName = 'ConceptLink';

/** @type {MuiSx} */
const conceptLinkStyles = () => ({
  link: ({ palette, typography }) => ({
    ...typography.labelSmall,
    alignSelf: 'flex-start',
    flexShrink: 0,
    color: palette.primary.main,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    '&:hover': { textDecoration: 'underline' },
  }),
});

export default ConceptLink;
