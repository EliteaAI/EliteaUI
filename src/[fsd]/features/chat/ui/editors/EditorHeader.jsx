import { memo } from 'react';

import { useFormikContext } from 'formik';

import { Box, IconButton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { Button } from '@/[fsd]/shared/ui';
import CloseIcon from '@/components/Icons/CloseIcon';
import useDiscardApplicationChanges from '@/pages/Applications/useDiscardApplicationChanges';
import { TabBarItems } from '@/pages/Common/Components/StyledComponents.jsx';
import useIsPipelineYamlCodeDirty from '@/pages/Pipelines/useIsPipelineYamlCodeDirty';

/**
 * Shared header component for editor interfaces (Agent, Toolkit, etc.)
 * @param {string} title - Primary title text
 * @param {string} subtitle - Optional subtitle text
 * @param {function} onCancel - Cancel button handler
 * @param {function} onDiscard - Discard button handler
 * @param {React.ReactNode} saveButton - Save button component to render
 * @param {React.ReactNode} [headerAction] - Optional action rendered before Discard (e.g. Edit with AI).
 *   Hidden with the other actions for public entities.
 * @param {string} [titleTestId] - Optional data-testid for the title Typography. Caller-supplied
 *   (never hardcoded here) since this component is shared across Agent/Pipeline/Toolkit editors.
 * @param {string} [subtitleTestId] - Optional data-testid for the subtitle Typography.
 * @param {string} [closeButtonTestId] - Optional data-testid for the close (X) IconButton.
 * @param {string} [publicLabelTestId] - Optional data-testid for the "Public" label Typography
 *   shown instead of Discard/Save when `isPublic` is true (ELITEA-2075).
 */
const EditorHeader = memo(props => {
  const {
    title,
    titleField,
    subtitle,
    onCancel,
    onDiscard,
    saveButton,
    headerAction,
    isPublic,
    isDirty,
    titleTestId,
    subtitleTestId,
    closeButtonTestId,
    publicLabelTestId,
  } = props;

  const theme = useTheme();
  const { discardApplicationChanges } = useDiscardApplicationChanges(onDiscard);
  const { dirty: isFormDirty, values } = useFormikContext();
  const isYamlCodeDirty = useIsPipelineYamlCodeDirty();

  return (
    <Box sx={styles.container}>
      <Box sx={styles.titleSection}>
        <IconButton
          sx={styles.closeButton}
          variant="elitea"
          color="tertiary"
          onClick={onCancel}
          data-testid={closeButtonTestId}
        >
          <CloseIcon
            fill={theme.palette.icon.default}
            sx={styles.closeIcon}
          />
        </IconButton>
        <Box>
          <Typography
            variant="subtitle1"
            color="text.secondary"
            noWrap
            sx={styles.title}
            data-testid={titleTestId}
          >
            {titleField ? values[titleField] : title}
          </Typography>
          {subtitle && (
            <Typography
              variant="body2"
              color="text.primary"
              noWrap
              sx={styles.subtitle}
              data-testid={subtitleTestId}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
      </Box>

      <Box sx={styles.actionsSection}>
        <TabBarItems>
          {!isPublic && headerAction}
          {!isPublic && (
            <Button.DiscardButton
              disabled={!isFormDirty && !isYamlCodeDirty && !isDirty}
              onDiscard={discardApplicationChanges}
              size="small"
              sx={styles.discardButton}
            />
          )}
          {!isPublic && saveButton}
          {isPublic && (
            <Box sx={styles.publicLabelContainer}>
              <Typography
                variant="bodySmall"
                sx={styles.publicLabel}
                data-testid={publicLabelTestId}
              >
                Public
              </Typography>
            </Box>
          )}
        </TabBarItems>
      </Box>
    </Box>
  );
});

EditorHeader.displayName = 'EditorHeader';

const styles = {
  container: ({ palette }) => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.5rem 1rem',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    borderRadius: '1rem',
    background: palette.background.surface.interactive.default,
    minHeight: '2.625rem',
    flexShrink: 0,
  }),
  titleSection: {
    display: 'flex',
    alignItems: 'center',
    gap: 1.4,
  },
  closeButton: {
    marginLeft: 0,
  },
  closeIcon: {
    fontSize: '1.125rem',
    cursor: 'pointer',
  },
  title: {
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
  },
  subtitle: {
    fontSize: '0.75rem',
    lineHeight: '1rem',
  },
  actionsSection: {
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    marginY: '0.5rem',
  },
  discardButton: {
    minWidth: 'auto',
    px: 2,
  },
  publicLabelContainer: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    padding: '0.125rem 0.375rem',
    height: '1.25rem',
    borderRadius: '0.875rem',
    border: ({ palette }) => `0.0625rem solid ${palette.border.lines}`,
  },
  publicLabel: {
    textTransform: 'none',
    color: ({ palette }) => palette.text.metrics,
  },
};

export default EditorHeader;
