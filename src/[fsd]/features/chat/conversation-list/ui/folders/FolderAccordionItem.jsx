import { memo, useMemo } from 'react';

import { Box, Skeleton, Typography } from '@mui/material';

import ListInfiniteMoreLoader from '@/ComponentsLib/ListInfiniteMoreLoader';

const FolderAccordionItem = memo(props => {
  const { folder, renderConversationItem, onLoadMore, isLoadingMore, keepOrder = false } = props;

  const styles = folderAccordionItemStyles();

  const sortedConversations = useMemo(() => {
    if (!folder?.conversations?.length) return [];
    // A date group is already in the order the list gave it: `updated_at` mixes zoneless server times with
    // local `toISOString()` ones, so sorting by it again can drop a chat that was just updated
    if (keepOrder) return folder.conversations;

    return [...folder.conversations].sort((a, b) => {
      const dateA = new Date(a.updated_at || a.created_at || 0);
      const dateB = new Date(b.updated_at || b.created_at || 0);

      return dateB.getTime() - dateA.getTime();
    });
  }, [folder?.conversations, keepOrder]);

  return (
    <Box sx={styles.root}>
      {sortedConversations?.length ? (
        <>
          {sortedConversations.map(conversation => renderConversationItem(conversation))}

          {isLoadingMore &&
            Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={`skeleton-${index}`}
                animation="wave"
                variant="rectangular"
                width="100%"
                height="2.25rem"
                sx={styles.skeleton}
              />
            ))}
          <ListInfiniteMoreLoader
            listCurrentSize={sortedConversations.length}
            totalAvailableCount={folder.total || 0}
            onLoadMore={onLoadMore || (() => {})}
            isLoading={isLoadingMore}
          />
        </>
      ) : (
        <Typography
          data-testid="chat-folder-empty-state"
          variant="bodySmall2"
          sx={styles.emptyState}
        >
          No chats added
        </Typography>
      )}
    </Box>
  );
});

FolderAccordionItem.displayName = 'FolderAccordionItem';

/** @type {MuiSx} */
const folderAccordionItemStyles = () => ({
  root: ({ palette }) => ({
    color: palette.text.primary,
  }),
  // As high and round as a row, so the list does not jump when the next page loads
  skeleton: {
    borderRadius: '0.5rem',
    marginBottom: '0.125rem',
  },
  // One row high, its text under the folder's name like a chat's
  emptyState: {
    lineHeight: '2.25rem',
    marginLeft: '0.75rem',
  },
});

export default FolderAccordionItem;
