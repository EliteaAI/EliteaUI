// Chat concept — the chat's header row: the chat's name on the left, the access control on the right, no divider under
// it (Figma 31851:28727 «Frame 2634»: 64 high, padding 14 24, name 14/600). It stands over the chat column (NewChat's
// splitChatWrapper, the patch `concept-new-chat` in .storybook/main.js), in a new chat too: «New chat» until it is saved,
// its access kept until the first message (dev's draft mode of the window: External links wait for the first message).
// Shown only in a concept story with `chatAccess` (ConceptSwapProvider); everywhere else NewChat is dev's.
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import ConceptAccessControl from './ConceptAccessControl';

const ConceptChatHeader = memo(props => {
  const { conversation, onAccessSaved } = props;

  const isNew = !conversation?.id || !!conversation?.isNew;
  const name = isNew ? 'New chat' : conversation?.name || 'New chat';
  const styles = conceptChatHeaderStyles();

  return (
    <Box
      sx={styles.root}
      data-testid="concept-chat-header"
    >
      <Typography
        variant="headingSmall"
        color="text.secondary"
        noWrap
        sx={styles.name}
        title={name}
      >
        {name}
      </Typography>
      <ConceptAccessControl
        key={isNew ? 'new' : conversation.id}
        conversation={conversation}
        isDraft={isNew}
        onAccessSaved={onAccessSaved}
      />
    </Box>
  );
});

ConceptChatHeader.displayName = 'ConceptChatHeader';

/** @type {MuiSx} */
const conceptChatHeaderStyles = () => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    height: '4rem',
    minHeight: '4rem',
    padding: '0.875rem 1.5rem',
    boxSizing: 'border-box',
    width: '100%',
    flexShrink: 0,
  },
  name: {
    minWidth: 0,
    fontSize: '0.875rem',
    fontWeight: 600,
    lineHeight: '1.5rem',
  },
});

export default ConceptChatHeader;
