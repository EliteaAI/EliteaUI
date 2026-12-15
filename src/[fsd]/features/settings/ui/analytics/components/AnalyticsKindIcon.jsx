import { memo } from 'react';

import { Box, Tooltip } from '@mui/material';

import EntityTypeIcon from '@/[fsd]/shared/ui/icon/EntityTypeIcon';
import ToolIcon from '@/assets/tool-icon.svg?react';

// EntityTypeIcon calls a direct model «llm»
const ICON_TYPES = { model: 'llm' };

// The icon of what a row names: an agent, a pipeline, a skill, a direct model or a tool. With a label it is an image
// for a screen reader and the label shows as a tooltip.
const AnalyticsKindIcon = memo(props => {
  const { kind, label } = props;

  const styles = analyticsKindIconStyles();

  const icon = (
    <Box
      component="span"
      role={label ? 'img' : undefined}
      aria-label={label}
      sx={styles.root}
    >
      {kind === 'tool' ? (
        <ToolIcon />
      ) : (
        <EntityTypeIcon
          type={ICON_TYPES[kind] ?? kind}
          specifiedFontSize={16}
        />
      )}
    </Box>
  );

  return label ? <Tooltip title={label}>{icon}</Tooltip> : icon;
});

AnalyticsKindIcon.displayName = 'AnalyticsKindIcon';

/** @type {MuiSx} */
const analyticsKindIconStyles = () => ({
  root: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '&& svg': { width: '1rem', height: '1rem', color: 'inherit', fill: 'currentColor' },
    '&& svg path': { fill: 'currentColor' },
  }),
});

export default AnalyticsKindIcon;
