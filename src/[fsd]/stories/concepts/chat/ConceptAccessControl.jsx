// Chat concept — the access control in the chat's header (Figma «Simplified UI», 31849:20541; the chat frames 31851:28727
// and 31851:28611). One button says who can open the chat: «Private» with a lock, the faces of the people it is shared
// with (+N past four), or «Whole team (N)»; « · 🔗 N» when the chat has working external links. The share circle on
// its right only looks like a button: a click anywhere opens dev's Share Chat window, renamed «Chat Access» with the tabs
// «Teammates» and «External links» (ConceptShareChatModal). No list of people under the control.
// Who can open, the faces and the links: dev's useUsersAccessActions, the data of the Participants panel. A new chat
// (not saved yet) keeps the choice of the window's Done here, as dev's new chat does in NewConversationView.
import { memo, useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { Avatar, Box, Typography } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { hasWholeTeam } from '@/[fsd]/features/chat/conversation-list/lib/helpers/shareChat.helpers';
import { USERS_ACCESS_KIND } from '@/[fsd]/features/chat/participants/lib/constants';
import { useUsersAccessActions } from '@/[fsd]/features/chat/participants/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import CopyLinkIcon from '@/assets/copy-link-icon.svg?react';
import ShareIcon from '@/assets/share-icon.svg?react';
import { ChatParticipantType } from '@/common/constants';
import LockSimple from '@/components/Icons/LockSimple';
import UsersIcon from '@/components/Icons/UsersIcon';
import UserAvatar from '@/components/UserAvatar';

import ConceptShareChatModal from './ConceptShareChatModal';

const MAX_FACES = 4;

// the window's list of a new chat (Done) as the conversation dev's hooks read: is_private and its user participants
const toDraftConversation = (list, user) => ({
  isNew: true,
  is_private: !hasWholeTeam(list),
  author_id: user?.id,
  participants: [
    {
      id: `draft-${user?.id}`,
      entity_name: ChatParticipantType.Users,
      entity_meta: { id: user?.id },
      meta: { user_name: user?.name },
    },
    ...(hasWholeTeam(list) ? [] : list).map(person => ({
      id: `draft-${person.id}`,
      entity_name: ChatParticipantType.Users,
      entity_meta: { id: person.id },
      meta: { user_name: person.name, user_avatar: person.avatar },
    })),
  ],
});

const ConceptAccessControl = memo(props => {
  const { conversation: savedConversation, isDraft = false, onAccessSaved } = props;

  const user = useSelector(state => state.user);
  const [draftList, setDraftList] = useState([]);
  const draftConversation = useMemo(() => toDraftConversation(draftList, user), [draftList, user]);
  const conversation = isDraft ? draftConversation : savedConversation;

  const { access, userId, isShareOpen, canShare, handleShare, handleCloseShare } = useUsersAccessActions({
    conversation,
  });

  const { kind, label, linksCount = 0 } = access;
  // a new chat counts its people itself: dev's hook asks the server only for a saved chat
  const resolvedKind = isDraft
    ? hasWholeTeam(draftList)
      ? USERS_ACCESS_KIND.team
      : draftList.length
        ? USERS_ACCESS_KIND.people
        : USERS_ACCESS_KIND.onlyYou
    : kind;
  const others = useMemo(
    () =>
      (conversation?.participants || []).filter(
        item => item.entity_name === ChatParticipantType.Users && item.entity_meta?.id != userId,
      ),
    [conversation?.participants, userId],
  );
  const faces = others.slice(0, MAX_FACES);
  const more = others.length - faces.length;
  const teamLabel = isDraft ? 'Whole team' : label.replace('Whole Team', 'Whole team');

  const tooltip = useMemo(() => {
    const who = {
      [USERS_ACCESS_KIND.onlyYou]: 'Private: only you can open this chat',
      [USERS_ACCESS_KIND.team]: `${teamLabel}: everyone in the project can open this chat`,
      [USERS_ACCESS_KIND.people]: `${others.length + 1} people can open this chat`,
    }[resolvedKind];
    const withLinks = linksCount
      ? `${who} · ${linksCount} external ${linksCount === 1 ? 'link' : 'links'}`
      : who;
    return isDraft && resolvedKind !== USERS_ACCESS_KIND.onlyYou
      ? `${withLinks} · access starts with the first message`
      : withLinks;
  }, [isDraft, linksCount, others.length, resolvedKind, teamLabel]);

  const handleDone = useCallback(list => setDraftList(list || []), []);

  const styles = conceptAccessControlStyles(
    resolvedKind === USERS_ACCESS_KIND.people || resolvedKind === USERS_ACCESS_KIND.team,
  );

  if (!canShare) return null;

  return (
    <>
      <Tooltip
        title={isShareOpen ? '' : tooltip}
        placement="bottom-end"
      >
        <Box
          component="button"
          type="button"
          sx={styles.root}
          onClick={handleShare}
          aria-haspopup="dialog"
          aria-label={`Chat access: ${tooltip}`}
          data-testid="concept-chat-access-control"
        >
          {resolvedKind === USERS_ACCESS_KIND.onlyYou && (
            <>
              <LockSimple sx={styles.icon} />
              <Typography
                variant="labelSmall"
                sx={styles.label}
              >
                Private
              </Typography>
            </>
          )}
          {resolvedKind === USERS_ACCESS_KIND.team && (
            <>
              {/* the same icon as «Whole team» in the window's Teammates list (ShareAccessRow): a 20 px circle */}
              <Avatar sx={styles.teamAvatar}>
                <UsersIcon sx={styles.teamIcon} />
              </Avatar>
              <Typography
                variant="labelSmall"
                sx={styles.label}
              >
                {teamLabel}
              </Typography>
            </>
          )}
          {resolvedKind === USERS_ACCESS_KIND.people && (
            <Box sx={styles.faces}>
              {faces.map((person, index) => (
                <Box
                  key={person.id}
                  sx={styles.face}
                  style={{ zIndex: MAX_FACES - index }}
                >
                  <UserAvatar
                    name={person.meta?.user_name}
                    avatar={person.meta?.user_avatar}
                    size={24}
                  />
                </Box>
              ))}
              {more > 0 && (
                <Typography
                  variant="labelSmall"
                  sx={styles.more}
                >
                  +{more}
                </Typography>
              )}
            </Box>
          )}
          {!!linksCount && (
            <>
              <Typography
                variant="labelSmall"
                sx={styles.label}
              >
                ·
              </Typography>
              <Box sx={styles.linkIcon}>
                <CopyLinkIcon />
              </Box>
              <Typography
                variant="labelSmall"
                sx={styles.linksCount}
              >
                {linksCount}
              </Typography>
            </>
          )}
          {/* drawn as dev's tertiary icon button; the whole control is the one button */}
          <Box
            component="span"
            sx={styles.share}
            aria-hidden="true"
          >
            <Button.BaseBtn
              component="span"
              tabIndex={-1}
              variant={BUTTON_VARIANTS.tertiary}
              startIcon={<ShareIcon />}
              sx={styles.shareButton}
            />
          </Box>
        </Box>
      </Tooltip>
      {isShareOpen && (
        <ConceptShareChatModal
          conversation={conversation}
          isDraft={isDraft}
          onClose={handleCloseShare}
          onAccessSaved={onAccessSaved}
          onDone={handleDone}
        />
      )}
    </>
  );
});

ConceptAccessControl.displayName = 'ConceptAccessControl';

// Figma 31851:28727 «Frame 2659»: 36 high, radius 25, padding 4, stroke border.lines; the label 12/500 in the grey of
// the lock; the share circle 28, its fill the tertiary button's
/** @type {MuiSx} */
const conceptAccessControlStyles = hasFaces => ({
  root: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    height: '2.25rem',
    padding: hasFaces ? '0.25rem 0.25rem 0.25rem 0.375rem' : '0.25rem 0.25rem 0.25rem 0.75rem',
    margin: 0,
    // Figma: rgba(61, 68, 86, 0.1) = border.subtle
    border: `0.0625rem solid ${palette.border.subtle}`,
    borderRadius: '1.5625rem',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    font: 'inherit',
    flexShrink: 0,
    // the hover fill stops inside the border: both are white 10% (light: dark 10%), so they read as one colour,
    // with no brighter 20% ring where the two would overlap
    backgroundClip: 'padding-box',
    '&:hover': { backgroundColor: palette.background.interactiveItem.hover },
    '&:focus-visible': { outline: `0.125rem solid ${palette.border.lines}`, outlineOffset: '0.125rem' },
  }),
  // Figma 31880:2441: the lock in the grey of the label (#A9B7C1 = icon.default)
  icon: ({ palette }) => ({
    fontSize: '1rem',
    color: palette.icon.default,
    '& path': { fill: palette.icon.default },
  }),
  label: ({ palette }) => ({
    color: palette.text.primary,
    whiteSpace: 'nowrap',
  }),
  // as ShareAccessRow's teamAvatar and teamIcon
  teamAvatar: ({ palette }) => ({
    width: '1.25rem',
    height: '1.25rem',
    fontSize: '0.625rem',
    backgroundColor: palette.primary.main,
    color: palette.primary.contrastText,
  }),
  teamIcon: {
    fontSize: '0.75rem',
  },
  linkIcon: ({ palette }) => ({
    display: 'flex',
    width: '1rem',
    height: '1rem',
    '& svg': { width: '1rem', height: '1rem' },
    // grey, as the lock; the count next to it is the value, white as «+1»
    '& path': { fill: palette.icon.default },
  }),
  linksCount: ({ palette }) => ({
    color: palette.text.secondary,
    whiteSpace: 'nowrap',
  }),
  faces: {
    display: 'flex',
    alignItems: 'center',
  },
  // a ring of the page's colour keeps the stacked faces apart
  face: ({ palette }) => ({
    display: 'flex',
    padding: '0.125rem',
    borderRadius: '50%',
    // default.primary is a gradient in the light theme; secondary is a solid colour in both
    backgroundColor: palette.background.default.secondary,
    marginLeft: '-0.5rem',
    '&:first-of-type': { marginLeft: 0 },
  }),
  more: ({ palette }) => ({ color: palette.text.secondary, marginLeft: '0.375rem' }),
  share: {
    display: 'flex',
    marginLeft: '0.25rem',
  },
  // Figma 31880:2441: the circle always filled (white 10 % = the tertiary button's hover), the share icon white
  shareButton: ({ palette }) => ({
    width: '1.75rem',
    height: '1.75rem',
    minWidth: '1.75rem',
    borderRadius: '50%',
    pointerEvents: 'none',
    backgroundColor: palette.components.button.background.tertiary.hover,
    // BaseBtn fills its icon from this variable
    '--btn-icon-fill': palette.icon.secondary,
  }),
});

export default ConceptAccessControl;
