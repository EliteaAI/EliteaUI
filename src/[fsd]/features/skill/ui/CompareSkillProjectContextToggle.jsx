import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { Checkbox, Label } from '@/[fsd]/shared/ui';

const TOOLTIP =
  "When disabled, the project context is left out of the skill's system prompt when it runs on its own.";

// "Include project context" of a skill version, as on the skill page. `ignoreProjectContext` is undefined when it
// cannot be known; `note` says how the other side differs.
const CompareSkillProjectContextToggle = memo(props => {
  const { ignoreProjectContext, disabled = false, note, testId, onChange } = props;
  const styles = compareSkillProjectContextToggleStyles();

  return (
    <Box
      sx={styles.root}
      data-testid={testId}
    >
      <Box sx={styles.row}>
        <Checkbox.BaseCheckbox
          checked={ignoreProjectContext === undefined ? false : !ignoreProjectContext}
          onChange={onChange}
          disabled={disabled || ignoreProjectContext === undefined}
          inputProps={{ 'data-testid': `${testId}-input` }}
        />
        <Label.InfoLabelWithTooltip
          label="Include project context"
          tooltip={TOOLTIP}
          variant="bodyMedium"
          labelSx={styles.label}
        />
      </Box>
      {note && (
        <Typography
          variant="bodySmall"
          color="text.warning"
          data-testid={`${testId}-note`}
        >
          {note}
        </Typography>
      )}
    </Box>
  );
});

CompareSkillProjectContextToggle.displayName = 'CompareSkillProjectContextToggle';

/** @type {MuiSx} */
const compareSkillProjectContextToggleStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.125rem',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
  },
  label: ({ palette }) => ({
    color: palette.text.secondary,
  }),
});

export default CompareSkillProjectContextToggle;
