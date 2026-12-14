import React, { memo, useCallback, useMemo, useRef, useState } from 'react';

import { Box, Typography } from '@mui/material';
import IconButton from '@mui/material/IconButton';
import ListItemAvatar from '@mui/material/ListItemAvatar';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { useParticipantName } from '@/[fsd]/features/chat/participants/lib/hooks';
import { ChatButton, InputGuardrailNotice } from '@/[fsd]/features/chat/ui';
import { InputGuardrailConstants, MessageCopyConstants } from '@/[fsd]/shared/lib/constants';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import Markdown from '@/[fsd]/shared/ui/markdown';
import CopyIcon from '@/assets/copy.svg?react';
import CopyMdIcon from '@/assets/copymd.svg?react';
import { ChatParticipantType } from '@/common/constants';
import CreatedTimeInfo from '@/components/Chat/CreatedTimeInfo';
import MessageAttachmentList from '@/components/Chat/MessageAttachmentList';
import {
  RelativeButtonsContainer as ButtonsContainer,
  ChatInputContainer,
  StyledTextField,
  UserMessageContainerWithMargin as UserMessageContainer,
} from '@/components/Chat/StyledComponents';
import CopyMoveIcon from '@/components/Icons/CopyMoveIcon';
import DeleteIcon from '@/components/Icons/DeleteIcon';
import EditIcon from '@/components/Icons/EditIcon';
import UserAvatar from '@/components/UserAvatar';
import useHighlightUserMessage from '@/hooks/chat/useHighlightUserMessage';

import MessageMentionInput from './MessageMentionInput';

const { COPY_FORMATS, COPY_LABELS } = MessageCopyConstants;

const UserMessage = memo(
  React.forwardRef((props, ref) => {
    const {
      avatar,
      name,
      content,
      message_items,
      created_at,
      onCopy,
      onCopyToMessages,
      onDelete,
      verticalMode,
      onSubmit,
      shouldDisableEdit,
      messageId,
      sentTo,
      sentToName,
      onClickSentTo,
      markdown = false,
      onRemoveAttachment,
      onAddEditAttachment,
      inputGuardrail,
      mentionContext,
    } = props;
    const [value, setValue] = useState(content);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editAttachments, setEditAttachments] = useState([]);
    const mentionInputRef = useRef(null);
    const { highLightMe } = useHighlightUserMessage(messageId);
    const defaultParticipantName = useParticipantName(sentTo);
    const participantName = sentToName || defaultParticipantName;
    // A turn the user interjected into has more than one text item: the original
    // question plus each mid-turn injection, in order_index order.
    const textItems = useMemo(
      () => message_items?.filter(item => item.item_type === 'text_message') || [],
      [message_items],
    );
    const questionItem = textItems[0];
    const injectedItems = useMemo(() => textItems.slice(1), [textItems]);
    // Editing rebuilds the group from questionItem alone, which would drop the
    // injections. Disable it rather than silently losing them.
    const hasInjections = injectedItems.length > 0;
    const attachmentItems = useMemo(
      () => message_items?.filter(item => item.item_type === 'attachment_message'),
      [message_items],
    );

    const onEdit = useCallback(() => {
      setValue(content || questionItem?.item_details?.content || '');
      setEditAttachments([...attachmentItems]);
      setIsEditing(true);
    }, [content, questionItem, attachmentItems]);

    // The same two copy actions as an answer
    const onClickCopyMarkdown = useCallback(() => onCopy?.(COPY_FORMATS.markdown), [onCopy]);
    const onClickCopyText = useCallback(() => onCopy?.(COPY_FORMATS.text), [onCopy]);

    const onCancel = useCallback(() => {
      setIsEditing(false);
      setValue(content || questionItem?.item_details?.content || '');
      setEditAttachments([]);
    }, [content, questionItem]);

    const onChange = useCallback(event => {
      setValue(event.target.value);
    }, []);

    const onRemoveEditAttachment = useCallback(
      (fileName, needToRemoveFromStorage) => {
        setEditAttachments(prev =>
          prev.filter(item => {
            const itemFileName = item.item_details?.filepath || item.item_details?.name;
            return itemFileName !== fileName;
          }),
        );
        onRemoveAttachment?.(fileName, needToRemoveFromStorage);
      },
      [onRemoveAttachment],
    );

    const onHandleAddFiles = useCallback(
      async files => {
        if (!onAddEditAttachment) return;
        const uploaded = await onAddEditAttachment(files);
        if (uploaded?.length) {
          setEditAttachments(prev => [...prev, ...uploaded]);
        }
      },
      [onAddEditAttachment],
    );

    const onClickSubmit = useCallback(async () => {
      const mentionedUserIds = mentionInputRef.current?.getMentionedUserIds();
      if (mentionContext && mentionedUserIds === null) return;
      const updatedItems = questionItem
        ? [{ uuid: questionItem.uuid, content: value, item_type: 'text_message' }]
        : [];
      if (!mentionContext) {
        setIsEditing(false);
        setEditAttachments([]);
        onSubmit(messageId, updatedItems, editAttachments);
        return;
      }
      setIsSaving(true);
      try {
        const result = await onSubmit(messageId, updatedItems, editAttachments, mentionedUserIds);
        if (result !== false) {
          setIsEditing(false);
          setEditAttachments([]);
        }
      } finally {
        setIsSaving(false);
      }
    }, [editAttachments, mentionContext, messageId, onSubmit, questionItem, value]);

    const isSentToDummyParticipant =
      sentTo &&
      sentTo.entity_name &&
      sentTo.entity_name !== ChatParticipantType.Dummy &&
      participantName !== 'User No Longer Available';

    return (
      <UserMessageContainer
        data-testid="chat-message-item"
        sx={verticalMode ? styles.containerVertical : styles.containerHorizontal}
        ref={ref}
      >
        {verticalMode ? (
          <Box sx={styles.headerBox}>
            <ListItemAvatar sx={styles.avatarContainer}>
              <UserAvatar
                name={name}
                avatar={avatar}
                size={24}
              />
              <Typography
                variant="bodySmall"
                color={'text.secondary'}
                sx={styles.userName}
              >
                {name}
              </Typography>
              {sentTo && sentTo.entity_name && (
                <>
                  <Typography variant="bodySmall">to</Typography>
                  <StyledTooltip
                    title={isSentToDummyParticipant ? 'Chat now' : ''}
                    placement="top"
                  >
                    <Typography
                      onClick={isSentToDummyParticipant ? onClickSentTo : undefined}
                      variant="bodySmall"
                      sx={styles.sentToName(isSentToDummyParticipant)}
                    >
                      {participantName}
                    </Typography>
                  </StyledTooltip>
                </>
              )}
            </ListItemAvatar>
            <CreatedTimeInfo created_at={created_at} />
          </Box>
        ) : (
          <ListItemAvatar sx={styles.avatarMinimal}>
            <UserAvatar
              name={name}
              avatar={avatar}
              size={24}
            />
          </ListItemAvatar>
        )}
        {!isEditing ? (
          <Box sx={[styles.messageBase, verticalMode && styles.messageVertical(highLightMe)]}>
            {markdown ? (
              <Markdown>{content}</Markdown>
            ) : (
              (content || questionItem?.item_details?.content || '').split('\n').map((string, index) => (
                <Box key={index}>
                  <Typography
                    sx={styles.textContent}
                    variant="bodyMedium"
                  >
                    {string}
                  </Typography>
                </Box>
              ))
            )}
            {/* Also shown as a timeline pin in the answer below, which is where it reads
              chronologically. Kept here too because pins are trace-step rows on the
              assistant group and regenerate clears them — without this the text would
              keep influencing the model with no visible trace at all. */}
            {injectedItems.map(item => (
              <Box
                key={item.id}
                sx={styles.injectedChunk}
                data-testid="injected-message-chunk"
              >
                <Typography
                  variant="bodySmall"
                  color="text.secondary"
                  sx={styles.injectedLabel}
                >
                  sent while running
                </Typography>
                <Typography
                  sx={styles.textContent}
                  variant="bodyMedium"
                >
                  {item.item_details?.content || ''}
                </Typography>
                <InputGuardrailNotice guardrail={item.meta?.input_guardrail} />
              </Box>
            ))}
            {/* A block card renders on the answer; the stored question is already redacted */}
            {inputGuardrail?.action !== InputGuardrailConstants.INPUT_GUARDRAIL_ACTIONS.BLOCK && (
              <InputGuardrailNotice guardrail={inputGuardrail} />
            )}
            <MessageAttachmentList
              items={attachmentItems}
              onRemoveAttachment={onRemoveAttachment}
            />
            <ButtonsContainer
              className={'actionButtons'}
              sx={verticalMode ? styles.buttonsContainerVertical(highLightMe) : undefined}
            >
              {onCopy && (
                <>
                  <StyledTooltip
                    title={COPY_LABELS[COPY_FORMATS.markdown]}
                    placement="top"
                  >
                    <IconButton
                      data-testid="user-message-copy-markdown-button"
                      aria-label={COPY_LABELS[COPY_FORMATS.markdown]}
                      sx={styles.iconButton}
                      variant="elitea"
                      color="tertiary"
                      onClick={onClickCopyMarkdown}
                    >
                      <Box
                        component={CopyMdIcon}
                        sx={styles.copyIcon}
                      />
                    </IconButton>
                  </StyledTooltip>
                  <StyledTooltip
                    title={COPY_LABELS[COPY_FORMATS.text]}
                    placement="top"
                  >
                    <IconButton
                      data-testid="user-message-copy-text-button"
                      aria-label={COPY_LABELS[COPY_FORMATS.text]}
                      sx={styles.iconButton}
                      variant="elitea"
                      color="tertiary"
                      onClick={onClickCopyText}
                    >
                      <Box
                        component={CopyIcon}
                        sx={styles.copyIcon}
                      />
                    </IconButton>
                  </StyledTooltip>
                </>
              )}
              {onCopyToMessages && (
                <StyledTooltip
                  title={'Copy to Messages'}
                  placement="top"
                >
                  <IconButton
                    sx={styles.iconButton}
                    variant="elitea"
                    color="tertiary"
                    onClick={onCopyToMessages}
                  >
                    <CopyMoveIcon sx={styles.icon} />
                  </IconButton>
                </StyledTooltip>
              )}
              {verticalMode && onSubmit && (
                <StyledTooltip
                  title={
                    hasInjections
                      ? 'Editing is unavailable for messages you added to mid-run'
                      : 'Edit the message and regenerate answer'
                  }
                  placement="top"
                >
                  <IconButton
                    sx={styles.iconButton}
                    variant="elitea"
                    color="tertiary"
                    disabled={shouldDisableEdit || hasInjections}
                    onClick={onEdit}
                  >
                    <EditIcon sx={styles.icon} />
                  </IconButton>
                </StyledTooltip>
              )}
              {onDelete && (
                <StyledTooltip
                  title={'Delete'}
                  placement="top"
                >
                  <IconButton
                    data-testid="chat-message-delete-button"
                    sx={styles.iconButton}
                    variant="elitea"
                    color="tertiary"
                    onClick={onDelete}
                  >
                    <DeleteIcon sx={styles.icon} />
                  </IconButton>
                </StyledTooltip>
              )}
            </ButtonsContainer>
          </Box>
        ) : (
          <Box sx={styles.editContainer}>
            <ChatInputContainer sx={styles.editInputContainer}>
              {mentionContext ? (
                <MessageMentionInput
                  ref={mentionInputRef}
                  value={value}
                  onChange={setValue}
                  mentionContext={mentionContext}
                  disabled={isSaving}
                  sx={styles.editInputField}
                />
              ) : (
                <StyledTextField
                  value={value}
                  disabled={isSaving}
                  fullWidth
                  id="standard-multiline-static"
                  label=""
                  multiline
                  maxRows={15}
                  variant="standard"
                  onChange={onChange}
                  placeholder=""
                  slotProps={{
                    input: {
                      sx: styles.editInputField,
                      disableUnderline: true,
                      endAdornment: null,
                    },
                  }}
                />
              )}
              {onAddEditAttachment && (
                <ChatButton.AttachmentButton
                  attachments={editAttachments}
                  onAttachFiles={onHandleAddFiles}
                  disableAttachments={isSaving}
                />
              )}
            </ChatInputContainer>
            {editAttachments?.length > 0 && (
              <MessageAttachmentList
                items={editAttachments}
                onRemoveAttachment={isSaving ? undefined : onRemoveEditAttachment}
              />
            )}
            <Box sx={styles.editButtonsContainer}>
              <Button.BaseBtn
                variant={BUTTON_VARIANTS.contained}
                color={BUTTON_COLORS.primary}
                sx={styles.submitButton}
                disabled={isSaving || (!editAttachments.length && (value === content || !value.trim()))}
                onClick={onClickSubmit}
              >
                Save and apply
              </Button.BaseBtn>
              <Button.BaseBtn
                variant={BUTTON_VARIANTS.secondary}
                color={BUTTON_COLORS.secondary}
                disabled={isSaving}
                onClick={onCancel}
              >
                Cancel
              </Button.BaseBtn>
            </Box>
          </Box>
        )}
      </UserMessageContainer>
    );
  }),
);

UserMessage.displayName = 'UserMessage';

export default UserMessage;

/** @type {MuiSx} */
const styles = {
  messageBase: ({ palette }) => ({
    flex: '1 0 0',
    color: palette.text.secondary,
    boxShadow: palette.boxShadow.aiAnswer,
  }),
  injectedChunk: ({ palette }) => ({
    marginTop: '0.5rem',
    paddingLeft: '0.75rem',
    borderLeft: `0.125rem solid ${palette.border.default || palette.text.secondary}`,
  }),
  injectedLabel: {
    display: 'block',
    fontStyle: 'italic',
    opacity: 0.7,
    marginBottom: '0.125rem',
  },
  messageVertical:
    highLightMe =>
    ({ palette }) => ({
      border: highLightMe ? `0.0625rem solid ${palette.components.userMessage.highlightBorder}` : undefined,
      background: highLightMe
        ? palette.components.userMessage.highlightBackground
        : palette.background.aiAnswer,
      width: '100%',
      borderRadius: '0.5rem',
      padding: '0.75rem 1rem 0.75rem 1rem',
      position: 'relative',
    }),
  containerVertical: {
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '0.75rem 0rem 0.75rem 0rem',
    '&:hover .actionButtons': {
      visibility: 'visible',
    },
  },
  containerHorizontal: {
    '&:hover .actionButtons': {
      visibility: 'visible',
    },
  },
  headerBox: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    padding: '0rem 0.25rem 0rem 0.25rem',
    flexWrap: 'nowrap',
    overflow: 'hidden',
  },
  avatarContainer: {
    minWidth: '1.5rem',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '0.5rem',
    flex: 1,
  },
  avatarMinimal: {
    minWidth: '1.5rem',
  },
  userName: {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  sentToName: isSentToDummyParticipant => ({
    textDecoration: isSentToDummyParticipant ? 'underline' : 'none',
    cursor: isSentToDummyParticipant ? 'pointer' : 'default',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    flexShrink: 1,
  }),
  textContent: {
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
    wordWrap: 'break-word',
    wordBreak: 'break-word',
  },
  buttonsContainerVertical:
    highLightMe =>
    ({ palette }) => ({
      background: highLightMe ? undefined : palette.components.aiAnswer.actionsGradient,
    }),
  iconButton: {
    marginLeft: '0rem',
  },
  icon: {
    fontSize: '1rem',
  },
  // The svg copy icons, sized and coloured as on an answer
  copyIcon: {
    width: '1rem',
    height: '1rem',
  },
  editContainer: {
    width: '100%',
  },
  editInputContainer: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.components.userMessageEditor.border}`,
    background: palette.background.surface.interactive.default,
  }),
  editInputField: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  editButtonsContainer: {
    display: 'flex',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '0.5rem',
  },
  submitButton: {
    marginRight: '0rem',
  },
};
