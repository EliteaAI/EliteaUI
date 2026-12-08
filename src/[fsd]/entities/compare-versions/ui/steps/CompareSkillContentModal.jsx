import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { Modal } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';

// The form that edits the content of an attached skill version. The edit is kept by the compare dialog as it is
// typed, so closing the modal keeps it; it is stored with Save skills.
const CompareSkillContentModal = memo(props => {
  const { open, skill, agentVersionName, side, rowKey, children, onClose } = props;
  const styles = compareSkillContentModalStyles();

  return (
    <Modal.BaseModal
      open={open}
      title={`${COMPARE_MESSAGES.skillEditTitle}: ${skill.name}`}
      onClose={onClose}
      data-testid={`compare-skill-content-modal-${side}-${rowKey}`}
      sx={styles.paper}
      content={
        <Box sx={styles.content}>
          <Box sx={styles.versions}>
            <Typography
              variant="bodySmall"
              color="text.primary"
            >
              {`${COMPARE_MESSAGES.skillAgentVersion}: `}
              <Typography
                variant="bodySmall"
                color="text.secondary"
                data-testid={`compare-skill-content-agent-version-${side}-${rowKey}`}
              >
                {`${agentVersionName ?? 'unknown'}`}
              </Typography>
            </Typography>
            <Typography
              variant="bodySmall"
              color="text.primary"
            >
              {`${COMPARE_MESSAGES.skillVersion}: `}
              <Typography
                variant="bodySmall"
                color="text.secondary"
                data-testid={`compare-skill-content-skill-version-${side}-${rowKey}`}
              >
                {`${skill.version_name ?? 'unknown'}`}
              </Typography>
            </Typography>
          </Box>
          {children}
        </Box>
      }
      actions={
        <BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          color={BUTTON_COLORS.primary}
          onClick={onClose}
          data-testid={`compare-skill-content-done-${side}-${rowKey}`}
        >
          {COMPARE_MESSAGES.skillEditDone}
        </BaseBtn>
      }
    />
  );
});

CompareSkillContentModal.displayName = 'CompareSkillContentModal';

/** @type {MuiSx} */
const compareSkillContentModalStyles = () => ({
  paper: {
    width: '50rem',
    maxWidth: '90vw',
  },
  content: {
    width: '100%',
  },
  versions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.25rem 1.5rem',
    padding: '0 0.5rem',
  },
});

export default CompareSkillContentModal;
