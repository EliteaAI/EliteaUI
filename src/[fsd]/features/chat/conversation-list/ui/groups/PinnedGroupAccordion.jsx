import { memo, useMemo } from 'react';

import { PINNED_GROUP } from '@/[fsd]/features/chat/conversation-list/lib/constants';
import { FolderAccordion } from '@/[fsd]/features/chat/conversation-list/ui/folders';

import { groupAccordionSlotProps } from './groupAccordion.styles';

// Pinned folders and pinned chats under one header that folds like a date group. `children` should keep its identity
// between renders (memoize it in the parent), or the memo here has nothing to skip
const PinnedGroupAccordion = memo(props => {
  const { expanded, onToggle, children } = props;

  const items = useMemo(() => [{ title: PINNED_GROUP.displayName, content: children }], [children]);

  return (
    <FolderAccordion
      testId={`chat-conversation-group-header-${PINNED_GROUP.name}`}
      showFolderIcon={false}
      showArrow
      expanded={expanded}
      onExpandedChange={onToggle}
      slotProps={groupAccordionSlotProps}
      items={items}
    />
  );
});

PinnedGroupAccordion.displayName = 'PinnedGroupAccordion';

export default PinnedGroupAccordion;
