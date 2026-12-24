import React, { memo, useEffect, useMemo, useRef } from 'react';

import { Box, Typography } from '@mui/material';

import { useChatHistoryData } from '@/[fsd]/features/chat/conversation-list/lib/hooks';

import DateGroupAccordion from './DateGroupAccordion';

const GroupedConversations = memo(props => {
  const {
    dateGroups,
    totalConversationsAmount,
    renderConversationItem,
    onLoadMoreInGroup,
    loadingGroups,
    selectedConversationId,
    isSearchMode = false,
    searchQuery = '',
  } = props;

  const visibleGroups = useMemo(
    () => dateGroups.filter(group => group.conversations?.length > 0),
    [dateGroups],
  );

  const { dateGroupExpansion } = useChatHistoryData();
  const { isGroupExpanded, toggleGroup, initializeExpansion, setSearchModeExpansion, exitSearchMode } =
    dateGroupExpansion;

  const prevSearchModeRef = useRef(isSearchMode);
  const prevSearchQueryRef = useRef(searchQuery);
  const prevTotalConversationsRef = useRef(0);

  useEffect(() => {
    const searchModeChanged = prevSearchModeRef.current !== isSearchMode;
    const searchQueryChanged = prevSearchQueryRef.current !== searchQuery;
    const totalConversations = visibleGroups.reduce((sum, g) => sum + g.conversations.length, 0);
    const dataChanged = prevTotalConversationsRef.current !== totalConversations;

    if (isSearchMode && (searchModeChanged || searchQueryChanged || dataChanged)) {
      setSearchModeExpansion(visibleGroups.map(g => g.name));
    } else if (!isSearchMode && searchModeChanged) {
      exitSearchMode();
    }

    prevSearchModeRef.current = isSearchMode;
    prevSearchQueryRef.current = searchQuery;
    prevTotalConversationsRef.current = totalConversations;
  }, [isSearchMode, searchQuery, visibleGroups, setSearchModeExpansion, exitSearchMode]);

  useEffect(() => {
    if (!isSearchMode) initializeExpansion(visibleGroups, selectedConversationId);
  }, [visibleGroups, initializeExpansion, selectedConversationId, isSearchMode]);

  return (
    <>
      {visibleGroups.length > 0 && (
        <Box>
          {visibleGroups.map(group => (
            <DateGroupAccordion
              key={group.name}
              group={group}
              expanded={isGroupExpanded(group.name)}
              onToggle={toggleGroup}
              renderConversationItem={renderConversationItem}
              onLoadMore={onLoadMoreInGroup}
              isLoadingMore={!!loadingGroups?.has(group.name)}
            />
          ))}
        </Box>
      )}
      {visibleGroups.length === 0 && totalConversationsAmount === 0 && (
        <Typography
          variant="bodyMedium"
          color="text.button.disabled"
        >
          Still no chats created.
        </Typography>
      )}
    </>
  );
});

GroupedConversations.displayName = 'GroupedConversations';

export default GroupedConversations;
