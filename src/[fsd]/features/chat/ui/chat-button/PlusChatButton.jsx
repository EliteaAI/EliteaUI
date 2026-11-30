import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSelector } from 'react-redux';

import {
  Box,
  ClickAwayListener,
  IconButton,
  MenuItem,
  MenuList,
  Paper,
  Popper,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';

import { useApplicationSubmenu } from '@/[fsd]/features/chat/lib/hooks';
import { groupParticipantsByKind } from '@/[fsd]/features/chat/participants/lib/helpers';
import { useAvailableInternalTools } from '@/[fsd]/features/toolkits';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { useIsMcpVisible, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Text } from '@/[fsd]/shared/ui';
import FlowIcon from '@/assets/flow-icon.svg?react';
import MCPIcon from '@/assets/mcp-icon.svg?react';
import SkillIcon from '@/assets/skill-icon.svg?react';
import ToolIcon from '@/assets/tool-icon.svg?react';
import ValueIcon from '@/assets/value-icon.svg?react';
import { ChatParticipantType, PERMISSIONS } from '@/common/constants';
import ApplicationsIcon from '@/components/Icons/ApplicationsIcon.jsx';
import ArrowRightIcon from '@/components/Icons/ArrowRightIcon';
import PlusIcon from '@/components/Icons/PlusIcon';
import UsersIcon from '@/components/Icons/UsersIcon';
import useCheckPermission from '@/hooks/useCheckPermission';

import AttachmentButton from './AttachmentButton';
import ModuleRow from './ModuleRow';
import PlusChatSubmenu from './PlusChatSubmenu';

const SUBMENU_KEYS = {
  INTERNAL_TOOLS: 'internalTools',
  AGENTS: 'agents',
  PIPELINES: 'pipelines',
  SKILLS: 'skills',
  TOOLKITS: 'toolkits',
  MCPS: 'mcps',
};

const EXPANDABLE_ITEMS = [
  { key: SUBMENU_KEYS.INTERNAL_TOOLS, label: 'Modules', Icon: ValueIcon, testId: 'internal-tools-menuitem' },
  { key: SUBMENU_KEYS.AGENTS, label: 'Agents', Icon: ApplicationsIcon, testId: 'agents-menuitem' },
  { key: SUBMENU_KEYS.PIPELINES, label: 'Pipelines', Icon: FlowIcon, testId: 'pipelines-menuitem' },
  { key: SUBMENU_KEYS.SKILLS, label: 'Skills', Icon: SkillIcon, testId: 'skills-menuitem' },
  { key: SUBMENU_KEYS.TOOLKITS, label: 'Toolkits', Icon: ToolIcon, testId: 'toolkits-menuitem' },
  { key: SUBMENU_KEYS.MCPS, label: 'MCPs', Icon: MCPIcon, testId: 'mcps-menuitem' },
];

// The Participants panel's section of each «+» row, for the row's count
const PARTICIPANT_KIND_BY_KEY = {
  [SUBMENU_KEYS.AGENTS]: ChatParticipantType.Applications,
  [SUBMENU_KEYS.PIPELINES]: ChatParticipantType.Pipelines,
  [SUBMENU_KEYS.SKILLS]: ChatParticipantType.Skills,
  [SUBMENU_KEYS.TOOLKITS]: ChatParticipantType.Toolkits,
  [SUBMENU_KEYS.MCPS]: 'mcp',
};

const SEARCHABLE_KEYS = [
  SUBMENU_KEYS.AGENTS,
  SUBMENU_KEYS.PIPELINES,
  SUBMENU_KEYS.SKILLS,
  SUBMENU_KEYS.TOOLKITS,
  SUBMENU_KEYS.MCPS,
];

const PlusChatButton = memo(props => {
  const {
    attachmentButtonRef,
    onAttachFiles,
    disableAttachments = false,
    participantDisablesAttachments = false,
    attachments = [],
    limits,
    onInviteUsers,
    onInternalToolsConfigChange,
    internal_tools = [],
    disableInternalTools = false,
    onSelectParticipant,
    onDeleteParticipant,
    // An invited Viewer keeps Attach and a read-only Modules list (#7757)
    canManageParticipants = true,
    onCreateAgent,
    onCreatePipeline,
    onCreateToolkit,
    onCreateSkill,
    participants = [],
  } = props;

  const theme = useTheme();
  const isMcpVisible = useIsMcpVisible();
  const availableTools = useAvailableInternalTools({ activeToolNames: internal_tools });
  const buttonRef = useRef(null);
  const subMenuRef = useRef(null);
  const mainPaperRef = useRef(null);

  const selectedProjectId = useSelectedProjectId();
  const personalProjectId = useSelector(state => state.user.personal_project_id);
  const isPrivateProject = selectedProjectId == personalProjectId;
  const { checkPermission } = useCheckPermission();
  const canCreateApplication = checkPermission(PERMISSIONS.applications.create);
  const canCreateSkill = checkPermission(PERMISSIONS.skills.create);
  const canCreateToolkit = checkPermission(PERMISSIONS.toolkits.create);
  const canInviteUsers = !isPrivateProject && !!onInviteUsers;

  const [isOpen, setIsOpen] = useState(false);
  const [openItem, setOpenItem] = useState(null);
  const [mainHeight, setMainHeight] = useState(0);

  const handleToggle = useCallback(() => {
    setIsOpen(prev => !prev);
    setOpenItem(null);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setOpenItem(null);
  }, []);

  const { agents, pipelines, skills, toolkits, mcps } = useApplicationSubmenu({
    participants,
    onSelectParticipant,
    onDeleteParticipant,
    onClose: handleClose,
    isOpen,
  });

  const submenuMap = useMemo(
    () => ({
      [SUBMENU_KEYS.AGENTS]: agents,
      [SUBMENU_KEYS.PIPELINES]: pipelines,
      [SUBMENU_KEYS.SKILLS]: skills,
      [SUBMENU_KEYS.TOOLKITS]: toolkits,
      ...(isMcpVisible && { [SUBMENU_KEYS.MCPS]: mcps }),
    }),
    [agents, pipelines, skills, toolkits, mcps, isMcpVisible],
  );

  const counts = useMemo(() => {
    const grouped = groupParticipantsByKind(participants, isMcpVisible);
    return Object.entries(PARTICIPANT_KIND_BY_KEY).reduce(
      (acc, [key, kind]) => ({ ...acc, [key]: grouped[kind]?.length || 0 }),
      {
        [SUBMENU_KEYS.INTERNAL_TOOLS]: availableTools.filter(
          tool => !tool.unavailable && internal_tools.includes(tool.name),
        ).length,
      },
    );
  }, [participants, isMcpVisible, availableTools, internal_tools]);

  const handleClickAway = useCallback(
    event => {
      if (subMenuRef.current?.contains(event.target)) return;
      handleClose();
    },
    [handleClose],
  );

  const handleItemClick = useCallback(
    key => {
      setOpenItem(prev => {
        if (prev && submenuMap[prev]?.resetSearch) submenuMap[prev].resetSearch();
        return prev === key ? null : key;
      });
    },
    [submenuMap],
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  // Callback ref: the main paper mounts only when the Popper opens
  const resizeObserverRef = useRef(null);
  const setMainPaper = useCallback(node => {
    mainPaperRef.current = node;
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    if (!node) return;
    setMainHeight(node.offsetHeight);
    if (typeof ResizeObserver === 'undefined') return;
    resizeObserverRef.current = new ResizeObserver(() => setMainHeight(node.offsetHeight));
    resizeObserverRef.current.observe(node);
  }, []);
  useEffect(() => () => resizeObserverRef.current?.disconnect(), []);

  const handleCloseAndCall = useCallback(
    (callback, ...args) => {
      handleClose();
      callback?.(...args);
    },
    [handleClose],
  );

  const handleCreateAgent = useCallback(
    () => handleCloseAndCall(onCreateAgent),
    [handleCloseAndCall, onCreateAgent],
  );

  const handleCreatePipeline = useCallback(
    () => handleCloseAndCall(onCreatePipeline),
    [handleCloseAndCall, onCreatePipeline],
  );

  const handleCreateSkill = useCallback(
    () => handleCloseAndCall(onCreateSkill),
    [handleCloseAndCall, onCreateSkill],
  );

  const handleCreateToolkit = useCallback(
    () => handleCloseAndCall(onCreateToolkit),
    [handleCloseAndCall, onCreateToolkit],
  );

  const handleCreateMCP = useCallback(
    () => handleCloseAndCall(onCreateToolkit, true),
    [handleCloseAndCall, onCreateToolkit],
  );

  const handleInviteUsers = useCallback(
    () => handleCloseAndCall(onInviteUsers),
    [handleCloseAndCall, onInviteUsers],
  );

  const submenuConfigs = useMemo(
    () => ({
      [SUBMENU_KEYS.AGENTS]: {
        searchPlaceholder: 'Search agents...',
        showCreateNew: !!onCreateAgent && canCreateApplication,
        createNewLabel: 'Create Agent',
        onCreateNew: handleCreateAgent,
        emptyMessage: 'No agents available',
        noResultsMessage: 'No agents found',
      },
      [SUBMENU_KEYS.PIPELINES]: {
        searchPlaceholder: 'Search pipelines...',
        showCreateNew: !!onCreatePipeline && canCreateApplication,
        createNewLabel: 'Create Pipeline',
        onCreateNew: handleCreatePipeline,
        emptyMessage: 'No pipelines available',
        noResultsMessage: 'No pipelines found',
      },
      [SUBMENU_KEYS.SKILLS]: {
        searchPlaceholder: 'Search skills...',
        showCreateNew: !!onCreateSkill && canCreateSkill,
        createNewLabel: 'Create Skill',
        onCreateNew: handleCreateSkill,
        emptyMessage: 'No skills available',
        noResultsMessage: 'No skills found',
        publicLabel: ParticipantEntityConstants.CATALOG_LABEL,
      },
      [SUBMENU_KEYS.TOOLKITS]: {
        searchPlaceholder: 'Search toolkits...',
        showCreateNew: !!onCreateToolkit && canCreateToolkit,
        createNewLabel: 'Create Toolkit',
        onCreateNew: handleCreateToolkit,
        emptyMessage: 'No toolkits available',
        noResultsMessage: 'No toolkits found',
        showToggle: true,
        showPublicLabel: false,
      },
      ...(isMcpVisible && {
        [SUBMENU_KEYS.MCPS]: {
          searchPlaceholder: 'Search MCPs...',
          showCreateNew: !!onCreateToolkit && canCreateToolkit,
          createNewLabel: 'Create MCP',
          onCreateNew: handleCreateMCP,
          emptyMessage: 'No MCPs available',
          noResultsMessage: 'No MCPs found',
          showToggle: true,
          showPublicLabel: false,
        },
      }),
    }),
    [
      canCreateApplication,
      canCreateSkill,
      canCreateToolkit,
      onCreateAgent,
      onCreatePipeline,
      onCreateToolkit,
      onCreateSkill,
      handleCreateAgent,
      handleCreatePipeline,
      handleCreateSkill,
      handleCreateToolkit,
      handleCreateMCP,
      isMcpVisible,
    ],
  );

  const styles = plusChatButtonStyles(theme);

  const renderSubmenuContent = useCallback(() => {
    if (openItem === SUBMENU_KEYS.INTERNAL_TOOLS && availableTools.length > 0) {
      return availableTools.map(tool => (
        <ModuleRow
          key={tool.name}
          tool={tool}
          title={tool.title}
          description={
            <Text.TextWithLink
              {...(tool.unavailable ? { text: tool.unavailableTooltip } : tool.infoTooltip)}
            />
          }
          checked={internal_tools.includes(tool.name) && !tool.unavailable}
          disabled={disableInternalTools || tool.unavailable}
          onToggle={value => onInternalToolsConfigChange?.({ key: tool.name, value })}
        />
      ));
    }

    if (SEARCHABLE_KEYS.includes(openItem)) {
      if (openItem === SUBMENU_KEYS.MCPS && !isMcpVisible) return null;
      const data = submenuMap[openItem];
      const config = submenuConfigs[openItem];
      if (!data || !config) return null;
      return (
        <PlusChatSubmenu
          // Remount per row so the search box regains focus
          key={openItem}
          items={data.items}
          searchValue={data.searchValue}
          onSearchChange={data.onSearchChange}
          onScroll={data.onScroll}
          isLoading={data.isLoading}
          sectionKey={openItem}
          {...config}
        />
      );
    }
  }, [
    openItem,
    isMcpVisible,
    availableTools,
    internal_tools,
    disableInternalTools,
    onInternalToolsConfigChange,
    submenuMap,
    submenuConfigs,
  ]);

  return (
    <>
      <Box sx={styles.hiddenAttachment}>
        <AttachmentButton
          ref={attachmentButtonRef}
          onAttachFiles={onAttachFiles}
          attachments={attachments}
          limits={limits}
        />
      </Box>

      <Tooltip
        title="Add files, agents, toolkits and more..."
        placement="top"
      >
        <IconButton
          ref={buttonRef}
          variant="elitea"
          color="secondary"
          aria-label="plus menu"
          data-testid="plus-menu-button"
          onClick={handleToggle}
        >
          <PlusIcon fill={theme.palette.icon.secondary} />
        </IconButton>
      </Tooltip>

      <Popper
        open={isOpen}
        anchorEl={buttonRef.current}
        placement="bottom-start"
        style={styles.popper}
        modifiers={popperModifiers}
      >
        <ClickAwayListener onClickAway={handleClickAway}>
          <Paper
            ref={setMainPaper}
            elevation={8}
            sx={styles.paper}
          >
            <MenuList sx={styles.menuList}>
              <AttachmentButton
                showLabel
                testId="chat-attach-menuitem-button"
                onAttachFiles={onAttachFiles}
                disableAttachments={disableAttachments}
                attachments={attachments}
                limits={limits}
                disabledTooltip={
                  participantDisablesAttachments
                    ? "Attachments aren't available for the selected agent or pipeline."
                    : undefined
                }
              />

              {EXPANDABLE_ITEMS.filter(
                item =>
                  (item.key !== SUBMENU_KEYS.MCPS || isMcpVisible) &&
                  (canManageParticipants || item.key === SUBMENU_KEYS.INTERNAL_TOOLS),
              ).map(({ key, label, Icon, testId }) => (
                <MenuItem
                  key={key}
                  sx={styles.menuItem}
                  data-testid={testId}
                  selected={openItem === key}
                  aria-haspopup="menu"
                  aria-expanded={openItem === key}
                  onClick={() => handleItemClick(key)}
                >
                  <Box
                    component={Icon}
                    sx={styles.menuIcon}
                  />
                  <Typography sx={styles.menuLabel}>{label}</Typography>
                  {counts[key] > 0 && (
                    <Typography
                      variant="bodyMedium"
                      sx={styles.count}
                      data-testid={`${testId}-count`}
                    >
                      {counts[key]}
                    </Typography>
                  )}
                  <ArrowRightIcon
                    sx={styles.chevron}
                    fill={theme.palette.icon.default}
                  />
                </MenuItem>
              ))}

              {canInviteUsers && (
                <MenuItem
                  sx={styles.menuItem}
                  onClick={handleInviteUsers}
                  data-testid="invite-users-menuitem"
                >
                  <UsersIcon sx={styles.menuIcon} />
                  <Typography sx={styles.menuLabel}>Invite Users</Typography>
                </MenuItem>
              )}
            </MenuList>
          </Paper>
        </ClickAwayListener>
      </Popper>

      {isOpen && openItem && (
        <Popper
          open
          anchorEl={mainPaperRef.current}
          placement="right-start"
          style={styles.subPopper}
          modifiers={subPopperModifiers}
        >
          <Paper
            ref={subMenuRef}
            elevation={8}
            sx={[
              styles.subPaper,
              openItem === SUBMENU_KEYS.INTERNAL_TOOLS
                ? styles.internalToolsPaper
                : { height: mainHeight ? `${mainHeight}px` : 'auto' },
            ]}
            data-testid={`${openItem}-submenu`}
          >
            {renderSubmenuContent()}
          </Paper>
        </Popper>
      )}
    </>
  );
});

PlusChatButton.displayName = 'PlusChatButton';

/** @type {MuiSx} */
const plusChatButtonStyles = theme => ({
  hiddenAttachment: {
    position: 'absolute',
    width: 0,
    height: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  popper: {
    zIndex: 9998,
  },
  paper: {
    minWidth: '15.125rem',
    borderRadius: '.75rem',
    border: `.0625rem solid ${theme.palette.border.lines}`,
    background: theme.palette.background.default.secondary,
    padding: 0,
    overflow: 'hidden',
  },
  menuList: {
    padding: 0,
    '& > .MuiIconButton-root': {
      width: '100%',
      height: '2.75rem',
      justifyContent: 'flex-start',
      padding: '.5rem 1rem',
      gap: '.75rem',
      color: theme.palette.text.secondary,
      background: 'transparent !important',
      borderRadius: 0,
      borderBottom: `.0625rem solid ${theme.palette.border.lines}`,
      '&:hover': {
        backgroundColor: `${theme.palette.action.hover} !important`,
      },
      '&.Mui-disabled': {
        background: 'transparent !important',
        color: theme.palette.text.disabled,
        opacity: 1,
      },
    },
    '& > .MuiIconButton-root svg': {
      width: '1rem',
      height: '1rem',
      flexShrink: 0,
      color: theme.palette.icon.default,
    },
    '& > .MuiIconButton-root .MuiTypography-root': {
      fontSize: '.875rem',
      lineHeight: '1.5rem',
      fontWeight: 400,
    },
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '.75rem',
    padding: '.5rem 1rem',
    height: '2.75rem',
    color: theme.palette.text.secondary,
    background: theme.palette.background.default.secondary,
    '&:hover, &.Mui-selected, &.Mui-selected:hover': {
      background: theme.palette.background.surface.interactive.active,
    },
  },
  menuIcon: {
    width: '1rem',
    height: '1rem',
    fontSize: '1rem',
    flexShrink: 0,
    color: theme.palette.icon.default,
  },
  menuLabel: {
    flex: 1,
    fontSize: '.875rem',
    lineHeight: '1.5rem',
    fontWeight: 400,
  },
  count: {
    color: theme.palette.text.primary,
    flexShrink: 0,
  },
  chevron: {
    fontSize: '1rem',
    flexShrink: 0,
    color: theme.palette.icon.default,
  },
  subPopper: {
    zIndex: 9999,
  },
  subPaper: {
    width: '18.75rem',
    // A saved chat's menu has no Invite Users; its kind lists keep room for the search and three rows
    minHeight: '17.5rem',
    boxSizing: 'border-box',
    borderRadius: '.75rem',
    border: `.0625rem solid ${theme.palette.border.lines}`,
    background: theme.palette.background.default.secondary,
    padding: 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  // Modules grow to the window, not to the main menu's height
  internalToolsPaper: {
    width: '26.25rem',
    minHeight: 'auto',
    maxHeight: 'calc(100vh - 1rem)',
    padding: '.5rem 0',
    overflowY: 'auto',
  },
  comingSoon: {
    color: theme.palette.text.disabled,
    textAlign: 'center',
    fontSize: '.875rem',
    lineHeight: '1.5rem',
    fontWeight: 400,
  },
});

const popperModifiers = [
  {
    name: 'offset',
    options: {
      offset: [0, 8],
    },
  },
  // Keeps the menu inside a short window (1440×630 cut MCPs)
  { name: 'preventOverflow', options: { boundary: 'viewport', altAxis: true, padding: 8 } },
];

const subPopperModifiers = [
  { name: 'offset', options: { offset: [0, 4] } },
  { name: 'preventOverflow', options: { boundary: 'viewport', altAxis: true, padding: 8 } },
  { name: 'flip', enabled: false },
];

export default PlusChatButton;
