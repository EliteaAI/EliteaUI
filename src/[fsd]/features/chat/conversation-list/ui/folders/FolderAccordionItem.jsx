import { memo, useMemo } from 'react';

import { Box, Skeleton, Typography, useTheme } from '@mui/material';

import ListInfiniteMoreLoader from '@/ComponentsLib/ListInfiniteMoreLoader';

const FolderAccordionItem = memo(props => {
  const { folder, renderConversationItem, onLoadMore, isLoadingMore } = props;

  const theme = useTheme();

  const sortedConversations = useMemo(() => {
    if (!folder?.conversations?.length) return [];

    return [...folder.conversations].sort((a, b) => {
      const dateA = new Date(a.updated_at || a.created_at || 0);
      const dateB = new Date(b.updated_at || b.created_at || 0);

      return dateB.getTime() - dateA.getTime();
    });
  }, [folder?.conversations]);

  return (
    <Box sx={{ color: theme.palette.text.primary }}>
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
                height="2.5rem"
                sx={{ borderRadius: '.375rem', marginBottom: '0.125rem' }}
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
          sx={{
            // One row high, its text under the folder's name like a chat's
            lineHeight: '2.25rem',
            marginLeft: '0.75rem',
          }}
        >
          No chats added
        </Typography>
      )}
    </Box>
  );
});

FolderAccordionItem.displayName = 'FolderAccordionItem';

export default FolderAccordionItem;
