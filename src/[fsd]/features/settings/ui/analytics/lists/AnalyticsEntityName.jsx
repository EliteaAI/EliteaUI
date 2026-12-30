import { memo } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import { Box, Link } from '@mui/material';

import AnalyticsKindIcon from '../components/AnalyticsKindIcon';
import AnalyticsNewTabLink from '../components/AnalyticsNewTabLink';
import AnalyticsPrivateChatIcon from '../components/AnalyticsPrivateChatIcon';
import DeletedChip from '../components/DeletedChip';

const KIND_LABELS = { agent: 'Agent', pipeline: 'Pipeline', tool: 'Tool' };
const DELETED_AGENT = 'Deleted agent or pipeline: its type is no longer known';

// The name of a row: a link to its card, with the type icon of an agent, pipeline or tool before it,
// the lock of a private chat and the way into a chat after it.
const AnalyticsEntityName = memo(props => {
  const { row, tab, href, kind } = props;

  const styles = analyticsEntityNameStyles();
  // An agent whose type the costs answer does not know keeps the agent icon and says its type is no longer known
  const hint = tab === 'agents' && !row.kind ? DELETED_AGENT : KIND_LABELS[kind];

  return (
    <Box sx={styles.root}>
      {kind && (
        <AnalyticsKindIcon
          kind={kind}
          label={hint}
          isLinked
        />
      )}
      <Link
        component={RouterLink}
        to={href}
        sx={styles.name}
      >
        {row.name}
      </Link>
      {row.deleted && <DeletedChip testId="analytics-list-row-deleted" />}
      {tab === 'chats' && row.isPrivate && <AnalyticsPrivateChatIcon size="0.75rem" />}
      {tab === 'chats' && row.chatId && (
        <AnalyticsNewTabLink
          to={`/chat/${row.chatId}`}
          label="Open chat in a new tab"
          size="0.75rem"
        />
      )}
    </Box>
  );
});

AnalyticsEntityName.displayName = 'AnalyticsEntityName';

/** @type {MuiSx} */
const analyticsEntityNameStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 },
  name: ({ palette }) => ({
    color: palette.primary.main,
    textDecoration: 'none',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    '&:hover': { textDecoration: 'underline' },
  }),
});

export default AnalyticsEntityName;
