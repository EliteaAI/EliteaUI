import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { useMentionDetection } from '@/ComponentsLib/Chat/useMentionDetection';
import { useEveryoneMentionIds } from '@/[fsd]/features/chat/lib/hooks/useEveryoneMentionIds.hooks';
import {
  MENTION_EVERYONE_USER,
  buildMentionableUsers,
  getEveryoneUserIds,
} from '@/[fsd]/features/chat/participants/lib/helpers';
import { useWholeTeamMentionMembers } from '@/[fsd]/features/chat/participants/lib/hooks';
import { UserMentionList } from '@/[fsd]/features/chat/ui/user-mention-list';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { StyledTextField } from '@/components/Chat/StyledComponents';

const EMPTY_PARTICIPANTS = [];

const MessageMentionInput = forwardRef(({ value, onChange, mentionContext, disabled, sx }, ref) => {
  const { projectId, isWholeTeamChat, participants = EMPTY_PARTICIPANTS, userId } = mentionContext;
  const [query, setQuery] = useState(null);
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const inputRef = useRef(null);
  const { toastError } = useToast();
  const members = useWholeTeamMentionMembers({
    isWholeTeamChat,
    isOpen: query !== null,
    atQuery: query?.text || '',
  });
  const users = useMemo(
    () =>
      buildMentionableUsers({
        participants,
        extraUsers: [...selectedParticipants, ...members],
        userId,
        isWholeTeamChat,
      }),
    [participants, selectedParticipants, members, userId, isWholeTeamChat],
  );
  const { mentions } = useMentionDetection(value, users);
  const isMentioningEveryone = mentions.some(mention => mention.user?.id === MENTION_EVERYONE_USER.id);
  const { everyoneMemberIds, isFetchingEveryoneIds, canSendToEveryone } = useEveryoneMentionIds({
    projectId,
    isMentioningEveryone,
    isWholeTeamChat,
    toastError,
  });

  useImperativeHandle(
    ref,
    () => ({
      getMentionedUserIds: () => {
        if (isFetchingEveryoneIds) {
          toastError('Project members are still loading. Please try again.');
          return null;
        }
        if (!canSendToEveryone()) return null;
        if (isMentioningEveryone && isWholeTeamChat && !everyoneMemberIds) {
          toastError('Project members are still loading. Please try again.');
          return null;
        }
        if (isMentioningEveryone)
          return getEveryoneUserIds({ everyoneUserIds: everyoneMemberIds, participants, userId });
        return [
          ...new Set(
            mentions
              .filter(mention => mention.isValid)
              .map(mention => mention.user?.participant?.entity_meta?.id)
              .filter(id => id != null),
          ),
        ];
      },
    }),
    [
      isFetchingEveryoneIds,
      canSendToEveryone,
      isMentioningEveryone,
      isWholeTeamChat,
      everyoneMemberIds,
      participants,
      userId,
      mentions,
      toastError,
    ],
  );

  const onInputChange = useCallback(
    event => {
      const { value: nextValue, selectionStart } = event.target;
      onChange(nextValue);
      const match = nextValue.slice(0, selectionStart).match(/(?:^|\s)(@[^\s]*)$/);
      setQuery(match ? { text: match[1], start: selectionStart - match[1].length } : null);
    },
    [onChange],
  );

  const onSelectUser = useCallback(
    user => {
      if (!query) return;
      const insertion = `@${user.name} `;
      onChange(value.slice(0, query.start) + insertion + value.slice(query.start + query.text.length));
      if (user.id !== MENTION_EVERYONE_USER.id) {
        setSelectedParticipants(current => [...current, user.participant]);
      }
      setQuery(null);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.setSelectionRange(query.start + insertion.length, query.start + insertion.length);
      });
    },
    [onChange, query, value],
  );

  return (
    <>
      <StyledTextField
        value={value}
        disabled={disabled}
        inputRef={inputRef}
        fullWidth
        multiline
        maxRows={15}
        variant="standard"
        onChange={onInputChange}
        slotProps={{ input: { sx, disableUnderline: true, endAdornment: null } }}
      />
      {query && (
        <UserMentionList
          users={users}
          query={query.text}
          onSelectUser={onSelectUser}
          onClose={() => setQuery(null)}
        />
      )}
    </>
  );
});

MessageMentionInput.displayName = 'MessageMentionInput';

export default MessageMentionInput;
