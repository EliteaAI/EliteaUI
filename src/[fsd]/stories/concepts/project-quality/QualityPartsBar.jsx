// What a count is made of: one bar of coloured parts and, under it, each part in one line as the reference writes it
// (prototype A's `leg`): a dot, the number, the words — «● 393 passed» — in the bar's order; a part that does not fit
// moves to the next line whole, never split between its number and words. A part
// can be clicked when the tab filters by it (the statistics card of Monitoring and Discoverability): a second click drops it.
import { memo } from 'react';

import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';

import { StatusDot } from '@/[fsd]/shared/ui';

const QualityPartsBar = memo(props => {
  const { parts, selected, onSelect, testId } = props;
  const styles = qualityPartsBarStyles();
  const shown = parts.filter(part => part.value > 0);

  return (
    <Box
      sx={styles.root}
      data-testid={testId}
    >
      <Box sx={styles.bar}>
        {shown.map(part => (
          <Box
            key={part.id}
            sx={[styles.piece(part.color), { flexGrow: part.value }]}
          />
        ))}
      </Box>
      <Box sx={styles.legend}>
        {shown.map(part => {
          const content = (
            <>
              <StatusDot color={part.color} />
              <Typography
                variant="bodySmall"
                component="span"
                sx={styles.words}
              >
                <Box
                  component="span"
                  sx={styles.value}
                >
                  {part.value.toLocaleString('en-US')}
                </Box>{' '}
                {part.label.toLowerCase()}
              </Typography>
            </>
          );
          const isOn = selected === part.id;
          return (
            <Tooltip
              key={part.id}
              title={part.hint ?? ''}
              placement="top"
            >
              {onSelect ? (
                <ButtonBase
                  onClick={() => onSelect(isOn ? null : part.id)}
                  sx={[styles.item, styles.clickable, isOn && styles.selected]}
                  aria-pressed={isOn}
                  aria-label={`${part.label} ${part.value}`}
                  data-testid={testId ? `${testId}-${part.id}` : undefined}
                >
                  {content}
                </ButtonBase>
              ) : (
                <Box
                  component="span"
                  tabIndex={0}
                  aria-label={`${part.label} ${part.value}`}
                  sx={styles.item}
                  data-testid={testId ? `${testId}-${part.id}` : undefined}
                >
                  {content}
                </Box>
              )}
            </Tooltip>
          );
        })}
      </Box>
    </Box>
  );
});

QualityPartsBar.displayName = 'QualityPartsBar';

/** @type {MuiSx} */
const qualityPartsBarStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0 },
  // as ComplexityBreakdownBar: 0.5rem high, round ends, the parts side by side
  bar: ({ palette }) => ({
    display: 'flex',
    gap: '0.125rem',
    height: '0.5rem',
    borderRadius: '0.25rem',
    overflow: 'hidden',
    backgroundColor: palette.background.badge,
  }),
  piece:
    color =>
    ({ palette }) => ({
      flexBasis: 0,
      minWidth: '0.25rem',
      backgroundColor: color.split('.').reduce((value, key) => value[key], palette),
    }),
  // one line of parts; a part that does not fit wraps whole, never split between its number and words
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.5rem 0.75rem',
    margin: '0 -0.375rem',
  },
  item: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    whiteSpace: 'nowrap',
    borderRadius: '0.5rem',
    padding: '0.125rem 0.375rem',
    // a button does not take the page's font by itself
    fontFamily: 'inherit',
    textAlign: 'left',
  },
  clickable: ({ palette }) => ({
    '&:hover, &:focus-visible': { backgroundColor: palette.background.interactiveItem.hover },
  }),
  selected: ({ palette }) => ({
    backgroundColor: palette.background.interactiveItem.active,
    '&:hover, &:focus-visible': { backgroundColor: palette.background.interactiveItem.active },
  }),
  words: ({ palette }) => ({
    whiteSpace: 'nowrap',
    // the reference's legend grey (tx2), a step under the tile's white number
    color: palette.text.primary,
  }),
  value: {
    fontVariantNumeric: 'tabular-nums',
  },
});

export default QualityPartsBar;
