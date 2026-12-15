import { memo, useCallback, useMemo } from 'react';

import { Box } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';

// The compact switch of tiles, cards and tables; the page's period switch keeps the standard size.
// A short button word can carry its full name, shown on hover only: «Agents» says «Agents & Pipelines».
const AnalyticsSwitch = memo(props => {
  const { buttons, value, onChange, label } = props;

  const items = useMemo(
    () =>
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
      ),
    [buttons],
  );

  const handleChange = useCallback((_, next) => onChange(next), [onChange]);

  return (
    <TabGroupButton
      arrayBtn={items}
      value={value}
      onChange={handleChange}
      size="xsmall"
      disableTooltip={!buttons.some(button => button.tooltip)}
      aria-label={label}
    />
  );
});

AnalyticsSwitch.displayName = 'AnalyticsSwitch';

export default AnalyticsSwitch;
