import { getEveryoneUserIds } from '@/[fsd]/features/chat/participants/lib/helpers';
import { buildErrorMessage } from '@/common/utils';

export const resolveMessageMentions = ({
  override,
  isMentioningEveryone,
  selectedUsers,
  everyoneUserIds,
  participants,
  userId,
}) => {
  if (override !== undefined) return override;
  if (isMentioningEveryone) return getEveryoneUserIds({ everyoneUserIds, participants, userId });
  return selectedUsers.map(user => user.user.participant?.entity_meta?.id).filter(Boolean);
};

export const saveChatEdit = async ({ edit, retry, toastError }) => {
  const { data, error } = await edit();
  if (error?.status === 404 && error?.data?.error === 'Message group was not found') {
    return retry();
  }
  if (error) {
    toastError(buildErrorMessage(error) || 'Failed to edit message');
    return null;
  }
  return data;
};

export const getSavedEditContent = (savedMessage, textUpdate) => ({
  content:
    savedMessage?.message_items?.find(item => item.item_type === 'text_message')?.item_details?.content ??
    textUpdate?.content,
  inputGuardrail: savedMessage?.meta?.input_guardrail,
});
