import { memo, useCallback } from 'react';

import { Box } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';

// A short button word with its full name on hover only: «Agents» says «Agents & Pipelines»
export const withHints = buttons =>
  buttons.map(button =>
    button.hint
      ? {
          ...button,
          label: (
            <Tooltip
              title={button.hint}
              placement="top"
            >
              <Box component="span">{button.label}</Box>
            </Tooltip>
          ),
        }
      : button,
  );

// The compact switch of cards and tables; the page's period switch keeps the standard size
const ConceptSwitch = memo(props => {
  const { buttons, value, onChange, label } = props;
  const handleChange = useCallback((_, next) => onChange(next), [onChange]);
  return (
    <TabGroupButton
      arrayBtn={withHints(buttons)}
      value={value}
      onChange={handleChange}
      size="xsmall"
      disableTooltip={!buttons.some(button => button.tooltip)}
      aria-label={label}
    />
  );
});
ConceptSwitch.displayName = 'ConceptSwitch';
export default ConceptSwitch;
