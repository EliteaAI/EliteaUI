// ⋯ of the side card: Export and Share, as the team's AgentHubModalMenu (src/[fsd]/features/agent-hub/ui/
// AgentHubModalMenu.jsx) without Fork, which became the card's «Copy to my project» button; its
// button is drawn as the card's other tertiary buttons.
import { memo, useCallback, useMemo } from 'react';

import { Box } from '@mui/material';

import { useAgentHubExport } from '@/[fsd]/features/agent-hub/lib/hooks';
import { Controls } from '@/[fsd]/shared/ui';
import { PUBLIC_PROJECT_ID } from '@/common/constants';
import { useCopyLinkMenu } from '@/components/CopyLinkToEntityButton.jsx';
import ExportIcon from '@/components/Icons/ExportIcon';

const ConceptAgentMenu = memo(props => {
  const { agentId, agentName, versionId, link } = props;
  const { doExport } = useAgentHubExport(PUBLIC_PROJECT_ID);
  const styles = conceptAgentMenuStyles();
  const { copyLinkMenuItem: shareMenuItem } = useCopyLinkMenu({ key: 'share-agent', label: 'Share', link });

  const onExport = useCallback(() => {
    doExport({ agentId, versionId, agentName });
  }, [doExport, agentId, versionId, agentName]);

  const menuItems = useMemo(
    () => [
      { key: 'export', label: 'Export', icon: <ExportIcon sx={{ fontSize: '1rem' }} />, onClick: onExport },
      shareMenuItem,
    ],
    [onExport, shareMenuItem],
  );

  return (
    <Box sx={styles.root}>
      <Controls.ControlsDropdown
        menuItems={menuItems}
        anchorButtonProps={{ 'data-testid': 'agent-hub-modal-menu-button' }}
      />
    </Box>
  );
});

ConceptAgentMenu.displayName = 'ConceptAgentMenu';

// ControlsDropdown fills its button at rest (interactive.active), so beside the rating, bookmark and close buttons it
// looked hovered all the time: here it is a tertiary button like them — no fill at rest, the
// tertiary fill on hover and while the menu is open
/** @type {MuiSx} */
const conceptAgentMenuStyles = () => ({
  root: ({ palette }) => ({
    '& button.MuiIconButton-root': {
      background: 'transparent',
    },
    '& button.MuiIconButton-root:hover, & button.MuiIconButton-root[aria-expanded="true"]': {
      backgroundColor: palette.components.button.background.tertiary.hover,
    },
  }),
});

export default ConceptAgentMenu;
