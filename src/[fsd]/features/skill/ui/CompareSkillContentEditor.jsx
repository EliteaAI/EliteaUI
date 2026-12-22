import { memo } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import { COMPARE_MESSAGES } from '@/[fsd]/entities/compare-versions';
import { buildSkillContentEdit, countSkillBodyLength } from '@/[fsd]/features/skill/lib/helpers';
import { useCompareSkillContent, useSkillInstructionsMaxLength } from '@/[fsd]/features/skill/lib/hooks';
import { Field } from '@/[fsd]/shared/ui';
import { markdown } from '@codemirror/lang-markdown';

import { SKILL_EDITOR_GUTTERS } from './skill-files/skillEditorGutters.styles';

const MARKDOWN_EXTENSIONS = [markdown()];

// Edits the instructions of the skill version an agent version links to. The edit is kept by the compare dialog;
// it is stored with Save skills. Include project context and the files are on the skill card.
const CompareSkillContentEditor = memo(props => {
  const { skill, edit, onChange } = props;
  const maxLength = useSkillInstructionsMaxLength();
  const styles = compareSkillContentEditorStyles();
  // The same details the diff reads for this side, so the two agree on whether the content is known
  const content = useCompareSkillContent(skill, edit);
  const saved = content.saved;
  const current = edit ?? { ...saved };
  const isLocked = content.isLocked;
  const isReadOnly = isLocked || content.isDetailsUnknown;

  const emit = patch => onChange?.(buildSkillContentEdit({ skill, ...current, ...patch, saved }));

  const handleInstructions = value => emit({ instructions: value });

  if (content.isLoading) {
    return (
      <Box sx={styles.root}>
        <CircularProgress size={20} />
      </Box>
    );
  }

  return (
    <Box
      sx={styles.root}
      data-testid={`compare-skill-content-${skill.skill_id}`}
    >
      {content.isDetailsUnknown && (
        <Typography
          variant="bodySmall"
          color="text.warning"
          data-testid={`compare-skill-instructions-unknown-${skill.skill_id}`}
        >
          {COMPARE_MESSAGES.skillDetailsUnknown}
        </Typography>
      )}
      {isLocked && (
        <Typography
          variant="bodySmall"
          color="text.primary"
        >
          This skill version is published and cannot be changed.
        </Typography>
      )}
      <Box
        sx={styles.editor}
        data-testid={`compare-skill-instructions-${skill.skill_id}`}
      >
        <Field.CodeMirrorEditor
          // The editor keeps its own text: it starts over when another skill version is shown
          key={`${skill.skill_id}-${skill.version_id}`}
          value={current.instructions}
          notifyChange={handleInstructions}
          extensions={MARKDOWN_EXTENSIONS}
          height="18rem"
          minHeight="0"
          maxLength={maxLength}
          countLength={countSkillBodyLength}
          readOnly={isReadOnly}
          contentTestId={`compare-skill-instructions-content-${skill.skill_id}`}
        />
      </Box>
    </Box>
  );
});

CompareSkillContentEditor.displayName = 'CompareSkillContentEditor';

/** @type {MuiSx} */
const compareSkillContentEditorStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    padding: '0.75rem 0.5rem 0.25rem',
  },
  editor: ({ palette }) => ({
    display: 'flex',
    borderRadius: '0.375rem',
    border: `0.0625rem solid ${palette.border.default}`,
    overflow: 'hidden',
    '&:focus-within': { borderColor: palette.primary.main },
    '& .cm-theme': { width: '100%', minWidth: 0 },
    '& .cm-content': { whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
    ...SKILL_EDITOR_GUTTERS(palette),
  }),
});

export default CompareSkillContentEditor;
