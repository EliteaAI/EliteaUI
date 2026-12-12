// The short list of a card: the five largest rows, each with a bar, its number and the change against the previous period
import { memo, useMemo } from 'react';

import { Box, Tooltip, Typography, alpha } from '@mui/material';

import { DeletedChip } from '@/[fsd]/features/settings/ui/analytics';
import EntityTypeIcon from '@/[fsd]/shared/ui/icon/EntityTypeIcon';

import ConceptDelta from './ConceptDelta';
import { delta } from './analytics.helpers';

const MAX_ROWS = 5;
// The type icon of the tables (ConceptEntityName), not Usage's AG/PL letters: one mark for a type on every tab
const BADGE_KINDS = ['agent', 'pipeline'];
const TYPE_LABELS = { agent: 'Agent', pipeline: 'Pipeline' };

const ConceptTopList = memo(props => {
  const {
    rows,
    previousRows,
    getValue,
    formatValue,
    color,
    deltaKind = 'cost',
    onRowClick,
    emptyText,
  } = props;

  const styles = conceptTopListStyles(color, Boolean(previousRows));

  const top = useMemo(
    () =>
      rows
        .filter(row => getValue(row) > 0)
        .sort((a, b) => getValue(b) - getValue(a))
        .slice(0, MAX_ROWS),
    [rows, getValue],
  );
  const previous = useMemo(
    () => new Map((previousRows ?? []).map(row => [row.key, getValue(row)])),
    [previousRows, getValue],
  );

  if (!top.length)
    return (
      <Typography
        variant="bodySmall"
        sx={styles.empty}
      >
        {emptyText}
      </Typography>
    );

  return (
    <Box sx={styles.list}>
      {top.map((row, index) => (
        <Tooltip
          key={`${row.key}-${index}`}
          title={row.hint ?? ''}
          placement="bottom-start"
        >
          <Box
            sx={[styles.row, onRowClick && styles.clickable]}
            {...(onRowClick && {
              role: 'button',
              tabIndex: 0,
              onClick: () => onRowClick(row),
              onKeyDown: event => event.key === 'Enter' && onRowClick(row),
            })}
          >
            <Box sx={styles.name}>
              {BADGE_KINDS.includes(row.kind) && (
                <Box
                  component="span"
                  role="img"
                  aria-label={TYPE_LABELS[row.kind]}
                  title={TYPE_LABELS[row.kind]}
                  sx={styles.icon}
                >
                  <EntityTypeIcon
                    type={row.kind}
                    specifiedFontSize={16}
                  />
                </Box>
              )}
              <Typography
                variant="bodySmall"
                sx={styles.nameText}
                title={row.name}
              >
                {row.name}
              </Typography>
              {row.tag && !row.name.toLowerCase().includes(row.tag.toLowerCase()) && (
                <Typography
                  variant="bodySmall"
                  sx={styles.tag}
                >
                  {row.tag}
                </Typography>
              )}
              {row.deleted && <DeletedChip testId="concept-top-list-deleted" />}
            </Box>
            <Typography
              variant="bodySmall"
              sx={styles.value}
            >
              {formatValue(getValue(row))}
            </Typography>
            {previousRows && (
              <Typography
                component="div"
                variant="bodySmall"
                sx={styles.change}
              >
                <ConceptDelta
                  delta={delta(getValue(row), previous.get(row.key) ?? 0, deltaKind)}
                  arrow={false}
                />
              </Typography>
            )}
            <Box sx={styles.track}>
              <Box
                sx={styles.bar}
                style={{ width: `${Math.max(2, (getValue(row) / getValue(top[0])) * 100)}%` }}
              />
            </Box>
          </Box>
        </Tooltip>
      ))}
    </Box>
  );
});

ConceptTopList.displayName = 'ConceptTopList';

/** @type {MuiSx} */
const conceptTopListStyles = (color, withChange) => ({
  list: { display: 'flex', flexDirection: 'column', marginTop: '0.375rem' },
  row: ({ palette }) => ({
    display: 'grid',
    gridTemplateColumns: `minmax(0, 1fr) 4.5rem${withChange ? ' 4.25rem' : ''}`,
    alignItems: 'center',
    gap: '0.25rem 0.75rem',
    padding: '0.4375rem 0',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    '&:last-of-type': { borderBottom: 'none' },
  }),
  clickable: ({ palette }) => ({
    cursor: 'pointer',
    '&:hover, &:focus-visible': { backgroundColor: palette.background.interactiveItem.rowHover },
  }),
  name: { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 },
  icon: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
  nameText: ({ palette }) => ({
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: palette.text.secondary,
  }),
  tag: ({ palette }) => ({ flexShrink: 0, color: palette.text.metrics || palette.text.disabled }),
  value: ({ palette }) => ({
    textAlign: 'right',
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  change: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  track: ({ palette }) => ({
    gridColumn: '1 / 2',
    height: '0.3125rem',
    borderRadius: '0.1875rem',
    overflow: 'hidden',
    backgroundColor: alpha(palette.text.secondary, 0.08),
  }),
  bar: { height: '100%', borderRadius: '0.1875rem', backgroundColor: color },
  empty: ({ palette }) => ({
    marginTop: '0.375rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
});

export default ConceptTopList;
