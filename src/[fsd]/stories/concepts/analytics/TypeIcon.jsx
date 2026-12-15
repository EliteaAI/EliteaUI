import { memo } from 'react';

import { Box, Tooltip } from '@mui/material';

import EntityTypeIcon from '@/[fsd]/shared/ui/icon/EntityTypeIcon';
import ToolIcon from '@/assets/tool-icon.svg?react';
import { ChatParticipantType } from '@/common/constants';

import { typeIconColor } from './ConceptEntityName';
import { TYPE_LABELS } from './analyticsCards.constants';

const TypeIcon = memo(props => {
  const { kind, linked } = props;
  const styles = typeIconStyles();
  // a direct model answer gets the team's model icon (a model as a chat participant), so every name stands on one line
  const model = kind === 'model';
  if (!kind || (!model && !TYPE_LABELS[kind])) return null;
  const label = model ? 'Model' : TYPE_LABELS[kind];
  return (
    <Tooltip title={label}>
      <Box
        component="span"
        role="img"
        aria-label={label}
        sx={linked ? styles.linkedIcon : styles.icon}
      >
        {kind === 'tool' ? (
          <ToolIcon />
        ) : (
          <EntityTypeIcon
            type={model ? ChatParticipantType.Models : kind}
            specifiedFontSize={16}
          />
        )}
      </Box>
    </Tooltip>
  );
});
TypeIcon.displayName = 'TypeIcon';

/** @type {MuiSx} */
const typeIconStyles = () => ({
  icon: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
  linkedIcon: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    '& svg': { width: '1rem', height: '1rem' },
    ...typeIconColor(palette),
  }),
});

export default TypeIcon;
