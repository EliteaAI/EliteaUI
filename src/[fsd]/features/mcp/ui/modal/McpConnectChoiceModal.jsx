import { memo, useCallback, useMemo, useState } from 'react';

import { Box, Typography } from '@mui/material';

import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { Checkbox, Modal } from '@/[fsd]/shared/ui';

const ONLY_ME = 'private';
const EVERYONE = 'project';

const McpConnectChoiceModal = memo(props => {
  const { open, canUseProjectLogin, onClose, onChoose } = props;
  const [choice, setChoice] = useState(ONLY_ME);
  const styles = mcpConnectChoiceModalStyles();

  const items = useMemo(
    () => [
      {
        value: ONLY_ME,
        label: 'Only me',
        description: 'You sign in with your own account. Colleagues connect their own.',
      },
      {
        value: EVERYONE,
        label: 'Everyone in this project',
        description: canUseProjectLogin
          ? 'The project acts as the account you sign in with. Use a shared or bot account.'
          : 'Only project editors and admins can sign in for the project.',
        disabled: !canUseProjectLogin,
      },
    ],
    [canUseProjectLogin],
  );

  const onConfirm = useCallback(() => onChoose({ isPrivate: choice === ONLY_ME }), [onChoose, choice]);

  return (
    <Modal.BaseModal
      open={open}
      variant={ModalConstants.MODAL_VARIANT.simple}
      title="Connect"
      onClose={onClose}
      onConfirm={onConfirm}
      confirmButtonText="Continue"
      data-testid="mcp-connect-choice"
      confirmButtonTestId="mcp-connect-choice-continue"
      content={
        <Box sx={styles.content}>
          <Typography variant="bodyMedium">Who will use this login?</Typography>
          <Checkbox.RadioButtonGroup
            value={choice}
            onChange={setChoice}
            items={items}
            direction="column"
            testId="mcp-connect-choice"
          />
        </Box>
      }
    />
  );
});

McpConnectChoiceModal.displayName = 'McpConnectChoiceModal';

/** @type {MuiSx} */
const mcpConnectChoiceModalStyles = () => ({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
});

export default McpConnectChoiceModal;
