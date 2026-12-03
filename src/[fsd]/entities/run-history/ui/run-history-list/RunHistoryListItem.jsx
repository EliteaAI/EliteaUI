import { memo, useMemo } from 'react';

import { Box, ButtonBase, Skeleton } from '@mui/material';

import { NO_VALUE } from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import {
  formatRunTimestamp,
  getRunVersionName,
  resolveRunHistoryColumns,
} from '@/[fsd]/entities/run-history/lib/helpers';
import { RunHistoryTooltipCell } from '@/[fsd]/entities/run-history/ui';
import { SharedHelpers } from '@/[fsd]/shared/lib/helpers';

import RunHistoryNodeCell from './RunHistoryNodeCell';
import RunHistoryRowActions from './RunHistoryRowActions';

const NO_EXTRA_COLUMNS = [];

const RunHistoryListItem = memo(props => {
  const {
    item,
    versions = [],
    onItemSelect,
    selectedItem,
    useMock,
    tooltipTrigger,
    handleRestoreConversation,
    handleOpenAnalytics,
    source,
    hasEvent = false,
    shareOpensHistoryTab = false,
    extraColumns = NO_EXTRA_COLUMNS,
  } = props;

  const noVersions = useMemo(() => versions === null, [versions]);

  const styles = runHistoryListItemStyles(noVersions, hasEvent, extraColumns);

  const { date, version, duration } = useMemo(
    () =>
      useMock
        ? { date: NO_VALUE, version: NO_VALUE, duration: NO_VALUE }
        : {
            date: formatRunTimestamp(item.created_at),
            version: getRunVersionName(versions, item.version_id) ?? NO_VALUE,
            duration: SharedHelpers.secondsInHumanFormat(item.duration),
          },
    [versions, item, useMock],
  );

  if (useMock)
    return (
      <Box sx={styles.listItem}>
        <Skeleton
          variant="text"
          width={noVersions ? '50%' : '70%'}
          height={20}
        />
        {hasEvent && (
          <Skeleton
            variant="text"
            width="50%"
            height="1.25rem"
          />
        )}
        {extraColumns.map(column => (
          <Skeleton
            key={column.id}
            variant="text"
            width="50%"
            height="1.25rem"
          />
        ))}
        {!noVersions && (
          <Skeleton
            variant="text"
            width="50%"
            height={20}
          />
        )}
        <Skeleton
          variant="text"
          width={noVersions ? '50%' : '30%'}
          height={20}
          sx={{ minWidth: '5rem' }}
        />
      </Box>
    );

  return (
    <Box
      data-testid="run-history-list-item"
      data-selected={selectedItem === item.id}
      sx={[styles.listItem, selectedItem === item.id && styles.selected]}
      onClick={() => onItemSelect(item.id)}
    >
      {/* The row stays a plain container, so its link and actions are not nested in a button. The native
          button is the keyboard and screen reader way in; its click bubbles to the row's onClick. */}
      <ButtonBase
        disableRipple
        data-run-id={item.id}
        aria-label={`Open run ${date}`}
        sx={styles.openButton}
      >
        <RunHistoryTooltipCell
          text={date}
          trigger={tooltipTrigger}
        />
      </ButtonBase>
      {hasEvent && (
        <RunHistoryTooltipCell
          text={item.event_label ?? NO_VALUE}
          tooltipText={item.event_tooltip ?? ''}
          trigger={tooltipTrigger}
        />
      )}
      {extraColumns.map(column => {
        const cell = column.render(item);
        // A text cell gets the overflow tooltip; a node (for example a link) renders as it is
        return typeof cell === 'string' ? (
          <RunHistoryTooltipCell
            key={column.id}
            text={cell}
            // The narrow schedule cells always give their full text, so a cut "Awaiting approval" can be read
            tooltipText={cell === NO_VALUE ? '' : cell}
            trigger={tooltipTrigger}
          />
        ) : (
          <RunHistoryNodeCell
            key={column.id}
            // A column names the full text of its node, so a cut value can be read
            tooltipText={column.tooltip?.(item) ?? ''}
          >
            {cell}
          </RunHistoryNodeCell>
        );
      })}
      {!noVersions && (
        <RunHistoryTooltipCell
          text={version}
          trigger={tooltipTrigger}
        />
      )}
      <RunHistoryTooltipCell
        text={duration}
        trigger={tooltipTrigger}
      />
      <RunHistoryRowActions
        item={item}
        source={source}
        onItemSelect={onItemSelect}
        handleRestoreConversation={handleRestoreConversation}
        handleOpenAnalytics={handleOpenAnalytics}
        shareOpensHistoryTab={shareOpensHistoryTab}
      />
    </Box>
  );
});

RunHistoryListItem.displayName = 'RunHistoryListItem';

/** @type {MuiSx} */
const runHistoryListItemStyles = (noVersions, hasEvent, extraColumns) => ({
  listItem: ({ palette }) => ({
    display: 'grid',
    gridTemplateColumns: resolveRunHistoryColumns(noVersions, hasEvent, extraColumns),
    alignItems: 'center',
    padding: '.5rem 1rem',
    width: '100%',
    color: palette.text.secondary,
    position: 'relative',
    borderRadius: '0.5rem',

    span: {
      padding: '0rem 1rem',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      overflow: 'hidden',

      // Only the date cell, which is the first child. first-of-type also hit the second column once the date
      // moved into the open button, and cut its left padding.
      '&:first-child': {
        padding: 0,
      },
    },

    '&:after': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '0.0625rem',
      backgroundColor: palette.divider,
    },

    '&:nth-of-type(1)': {
      '&:after': { display: 'none' },
    },

    '&:hover': {
      cursor: 'pointer',
      backgroundColor: palette.background.surface.interactive.default,

      '&:after': {
        display: 'none',
      },

      '#actions-block': {
        opacity: 1,
        pointerEvents: 'auto',
      },
    },

    '&:hover + &:after': {
      display: 'none',
    },

    '&:has([data-run-id]:focus-visible)': {
      outline: `0.125rem solid ${palette.primary.main}`,
      outlineOffset: '-0.125rem',
    },

    // The actions are hidden until hover, so keyboard focus inside the row shows them and Tab can reach the
    // menu button. :focus-visible, not :focus-within, so a mouse click does not pin them open.
    '&:has(:focus-visible)': {
      '#actions-block': {
        opacity: 1,
        pointerEvents: 'auto',
      },
    },
  }),
  openButton: {
    display: 'block',
    // The button makes its text inline, which turns off the ellipsis and the overflow tooltip's measuring
    '& .MuiTypography-root': { display: 'block' },
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    textAlign: 'left',
    font: 'inherit',
    color: 'inherit',
    // The row draws the focus ring, around the whole row
    '&.Mui-focusVisible': { outline: 'none' },
  },
  selected: ({ palette }) => ({
    background: palette.components.split.background.pressed,

    '&:after': {
      display: 'none',
    },

    '&:hover': {
      cursor: 'pointer',
      background: palette.components.split.background.pressed,
    },

    '+ *:after': {
      display: 'none',
    },
  }),
});

export default RunHistoryListItem;
