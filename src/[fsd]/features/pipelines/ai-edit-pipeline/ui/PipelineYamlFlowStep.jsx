import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import {
  ApplyChangesToggle,
  EditEntityComparisonLayout,
  useEditEntityLayout,
} from '@/[fsd]/entities/edit-entity-with-ai';

import PipelineEditorIsland from './PipelineEditorIsland';

/**
 * The pipeline step of the AI windows: the real pipeline editor (Flow and Yaml) on each side. The suggested side
 * can be edited in Yaml, so the user fixes the suggestion here; the Flow view is only for looking at the graph on
 * both sides, and the current side is read only altogether, on compact cards.
 */
const PipelineYamlFlowStep = memo(props => {
  const { originalYaml = '', proposedYaml = '', apply = true, onToggleApply, onYamlChange } = props;

  const { isSingleLayout, isBuildMode } = useEditEntityLayout();

  const hasCurrentYaml = Boolean(originalYaml.trim());
  const styles = pipelineYamlFlowStepStyles(isSingleLayout);

  return (
    <EditEntityComparisonLayout
      currentContent={
        <Box sx={styles.column}>
          <Typography sx={styles.fieldLabel}>Pipeline</Typography>
          <Box sx={styles.editor}>
            {isBuildMode && !hasCurrentYaml ? (
              <Typography sx={styles.notFilled}>Not filled</Typography>
            ) : (
              <PipelineEditorIsland
                yamlCode={originalYaml}
                readOnly
                miniCardsOnly
                testId="ai-edit-pipeline-current-editor"
              />
            )}
          </Box>
        </Box>
      }
      suggestedContent={
        <Box sx={styles.column}>
          <Box sx={styles.fieldHeader}>
            <Typography sx={styles.fieldLabel}>Pipeline</Typography>
            <ApplyChangesToggle
              checked={apply}
              onChange={onToggleApply}
              hidden={isBuildMode && !hasCurrentYaml}
              testId="ai-edit-pipeline-yaml-apply"
            />
          </Box>
          <Box sx={styles.editor}>
            <PipelineEditorIsland
              yamlCode={proposedYaml}
              onYamlChange={onYamlChange}
              testId="ai-edit-pipeline-suggested-editor"
            />
          </Box>
        </Box>
      }
    />
  );
});

PipelineYamlFlowStep.displayName = 'PipelineYamlFlowStep';

/** @type {MuiSx} */
const pipelineYamlFlowStepStyles = isSingleLayout => ({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '1rem 1rem 0.5rem',
    boxSizing: 'border-box',
  },
  fieldHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingX: '1rem',
  },
  fieldLabel: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.5rem',
    color: 'text.primary',
    paddingX: '1rem',
  },
  // The editor needs a definite height: the window height minus its header, steps and buttons
  editor: {
    height: isSingleLayout ? 'calc(min(44rem, 100vh - 6rem) - 17rem)' : 'calc(100vh - 19rem)',
    minHeight: '20rem',
    borderRadius: '0.5rem',
    overflow: 'hidden',
  },
  notFilled: {
    padding: '1rem',
    fontSize: '0.875rem',
    fontStyle: 'italic',
    color: 'text.secondary',
  },
});

export default PipelineYamlFlowStep;
