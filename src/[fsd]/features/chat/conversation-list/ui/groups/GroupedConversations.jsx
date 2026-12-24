import React, { memo, useEffect, useMemo, useRef } from 'react';

import { Box, Typography } from '@mui/material';

import { DATE_GROUP_DISPLAY_NAMES } from '@/[fsd]/features/chat/conversation-list/lib/constants';
import { useChatHistoryData } from '@/[fsd]/features/chat/conversation-list/lib/hooks';
import { FolderAccordion, FolderAccordionItem } from '@/[fsd]/features/chat/conversation-list/ui/folders';

import { groupAccordionSlotProps } from './groupAccordion.styles';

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
            <FolderAccordion
              key={group.name}
              // Scopes the group's header row AND its conversations, so automation can assert
              // "conversation X is under Today specifically" (ELITEA-2095)
              testId={`chat-conversation-group-header-${group.name}`}
              showFolderIcon={false}
              showArrow
              expanded={isGroupExpanded(group.name)}
              onExpandedChange={() => toggleGroup(group.name)}
              slotProps={groupAccordionSlotProps}
              items={[
                {
                  title: DATE_GROUP_DISPLAY_NAMES[group.name] || group.name,
                  content: (
                    <FolderAccordionItem
                      folder={group}
                      renderConversationItem={renderConversationItem}
                      onLoadMore={() => onLoadMoreInGroup?.(group.name)}
                      isLoadingMore={loadingGroups?.has(group.name)}
                    />
                  ),
                },
              ]}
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
