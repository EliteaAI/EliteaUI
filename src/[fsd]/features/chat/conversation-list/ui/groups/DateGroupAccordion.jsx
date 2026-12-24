import { memo, useCallback, useMemo } from 'react';

import { DATE_GROUP_DISPLAY_NAMES } from '@/[fsd]/features/chat/conversation-list/lib/constants';
import { FolderAccordion, FolderAccordionItem } from '@/[fsd]/features/chat/conversation-list/ui/folders';

import { groupAccordionSlotProps } from './groupAccordion.styles';

// One date group (Today, This Week...) as a folding header over its chats. Its props are stable between renders of
// the list, so an unchanged group does not render again
const DateGroupAccordion = memo(props => {
  const { group, expanded, onToggle, renderConversationItem, onLoadMore, isLoadingMore = false } = props;

  const handleExpandedChange = useCallback(() => onToggle(group.name), [onToggle, group.name]);

  const handleLoadMore = useCallback(() => onLoadMore?.(group.name), [onLoadMore, group.name]);

  const items = useMemo(
    () => [
      {
        title: DATE_GROUP_DISPLAY_NAMES[group.name] || group.name,
        content: (
          <FolderAccordionItem
            folder={group}
            keepOrder
            renderConversationItem={renderConversationItem}
            onLoadMore={handleLoadMore}
            isLoadingMore={isLoadingMore}
          />
        ),
      },
    ],
    [group, renderConversationItem, handleLoadMore, isLoadingMore],
  );

  return (
    <FolderAccordion
      // Scopes the group's header row AND its conversations, so automation can assert
      // "conversation X is under Today specifically" (ELITEA-2095)
      testId={`chat-conversation-group-header-${group.name}`}
      showFolderIcon={false}
      showArrow
      expanded={expanded}
      onExpandedChange={handleExpandedChange}
      slotProps={groupAccordionSlotProps}
      items={items}
    />
  );
});

DateGroupAccordion.displayName = 'DateGroupAccordion';

export default DateGroupAccordion;
