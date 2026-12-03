// The block under the text of a skill's delete dialog: which agents use the skill, since deleting it removes it from
// them. Put in the team's dialog through its extraContent slot (the table row's ⋯ › Delete and «Delete skill» on the
// skill page); the look is the team's note in the same slot of the folder's delete dialog (DeleteFolderDialog).
// Nothing when no agent uses the skill.
import { memo } from 'react';

import { Alert, Typography } from '@mui/material';

import { plural } from './discover.helpers';

// More names than this end in «and N more», as the authors and tags of a card end in «+N»
const MAX_NAMES = 5;

const usedByText = agents => {
  const names = agents.slice(0, MAX_NAMES).map(agent => agent.name);
  const rest = agents.length - names.length;
  const list = rest ? `${names.join(', ')} and ${rest} more` : names.join(', ');
  const from = agents.length === 1 ? 'that agent' : 'them';
  return `Used by ${plural(agents.length, 'agent')}: ${list}. Deleting the skill removes it from ${from}.`;
};

const ConceptUsedByNote = memo(props => {
  const { agents = [] } = props;
  const styles = conceptUsedByNoteStyles();

  if (!agents.length) return null;

  return (
    <Alert
      severity="info"
      sx={styles.alert}
      data-testid="concept-delete-used-by"
    >
      <Typography variant="bodyMedium">{usedByText(agents)}</Typography>
    </Alert>
  );
});

ConceptUsedByNote.displayName = 'ConceptUsedByNote';

/** @type {MuiSx} */
const conceptUsedByNoteStyles = () => ({
  // DeleteFolderDialog's alert
  alert: ({ palette }) => ({
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.alert.info.border}`,
    backgroundColor: palette.alert.info.background,
    padding: '0.75rem 1rem',
    gap: '0.75rem',
    alignItems: 'flex-start',
    '& .MuiAlert-icon': {
      padding: 0,
      marginRight: 0,
      minHeight: '1.25rem',
      display: 'flex',
      alignItems: 'center',
      '& .MuiSvgIcon-root': {
        width: '0.875rem',
        height: '0.875rem',
        color: palette.alert.info.icon,
      },
    },
    '& .MuiAlert-message': {
      padding: 0,
    },
  }),
});

export default ConceptUsedByNote;
