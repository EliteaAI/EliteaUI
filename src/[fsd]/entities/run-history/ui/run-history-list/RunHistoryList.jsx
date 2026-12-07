import { memo, useEffect, useMemo } from 'react';

import { Box } from '@mui/material';

import ListInfiniteMoreLoader from '@/ComponentsLib/ListInfiniteMoreLoader';
import {
  compareRunDuration,
  compareRunTimestamp,
  resolveRunHistoryColumns,
} from '@/[fsd]/entities/run-history/lib/helpers';
import { useRunHistorySorting } from '@/[fsd]/entities/run-history/lib/hooks';
import { RunHistoryListItem, RunHistorySortableHeader } from '@/[fsd]/entities/run-history/ui';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { useGetWindowWidth } from '@/[fsd]/shared/lib/hooks';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { ContentContainer } from '@/pages/Common';

const { ParticipantEntityTypes } = ParticipantEntityConstants;

const NO_EXTRA_COLUMNS = [];

const SORT_TYPES = {
  DATE: 'date',
  EVENT: 'event',
  VERSION: 'version',
  DURATION: 'duration',
  SCHEDULE: 'schedule',
  STATUS: 'status',
};

const RunHistoryList = memo(props => {
  const {
    conversations = [],
    versions = [],
    isLoading = false,
    isLoadingMore = false,
    listCurrentSize = 0,
    totalAvailableCount = 0,
    onLoadMore,
    manualLoadMore = false,
    resetPageDependencies,
    handleHistoryItemSelect,
    source,
    handleRestoreConversation,
    handleOpenAnalytics,
    hasEvent = false,
    eventColumnLabel = 'Event',
    shareOpensHistoryTab = false,
    extraColumns = NO_EXTRA_COLUMNS,
    onSortedRowsChange,
  } = props;
  const { windowWidth } = useGetWindowWidth();

  const styles = runHistoryListStyles();

  const { sortConfig, handleSortItems, getSortedData } = useRunHistorySorting(SORT_TYPES.DATE);

  const noVersions = useMemo(() => versions === null, [versions]);

  const sortFunctions = useMemo(
    () => ({
      [SORT_TYPES.DATE]: (a, b) => compareRunTimestamp(a.created_at, b.created_at),
      [SORT_TYPES.EVENT]: (a, b) =>
        (a.event_sort ?? a.event_label ?? '').localeCompare(b.event_sort ?? b.event_label ?? '') ||
        (a.event_label ?? '').localeCompare(b.event_label ?? ''),
      [SORT_TYPES.VERSION]: (a, b) => {
        if (noVersions) return 0;

        const versionA = versions?.find(v => v.id === a.version_id)?.name || '';
        const versionB = versions?.find(v => v.id === b.version_id)?.name || '';

        return versionA.localeCompare(versionB);
      },
      [SORT_TYPES.DURATION]: compareRunDuration,
      [SORT_TYPES.SCHEDULE]: (a, b) =>
        (a.schedule_run?.schedule_name ?? '').localeCompare(b.schedule_run?.schedule_name ?? ''),
      [SORT_TYPES.STATUS]: (a, b) =>
        (a.schedule_run?.status ?? a.run_status ?? '').localeCompare(
          b.schedule_run?.status ?? b.run_status ?? '',
        ),
      ...Object.fromEntries(
        extraColumns
          .filter(column => typeof column.sortValue === 'function')
          .map(column => [
            column.id,
            (a, b) => {
              const left = column.sortValue(a);
              const right = column.sortValue(b);
              return left < right ? -1 : left > right ? 1 : 0;
            },
          ]),
      ),
    }),
    [noVersions, versions, extraColumns],
  );

  const tableHeaderItems = useMemo(
    () => [
      { label: 'Date', type: SORT_TYPES.DATE },
      ...(hasEvent ? [{ label: eventColumnLabel, type: SORT_TYPES.EVENT }] : []),
      // A column without a sort function gets no arrows
      ...extraColumns.map(column => ({
        label: column.label,
        title: column.title,
        type: column.id,
        sortable: sortFunctions[column.id] !== undefined,
      })),
      ...(noVersions ? [] : [{ label: 'Version', type: SORT_TYPES.VERSION }]),
      { label: 'Duration', type: SORT_TYPES.DURATION },
    ],
    [noVersions, hasEvent, eventColumnLabel, extraColumns, sortFunctions],
  );

  const sortedConversations = useMemo(
    () => getSortedData(conversations, sortFunctions),
    [conversations, getSortedData, sortFunctions],
  );

  useEffect(() => {
    onSortedRowsChange?.(sortedConversations);
  }, [sortedConversations, onSortedRowsChange]);

  return (
    <ContentContainer sx={styles.wrapper}>
      <Box sx={styles.listContainer}>
        {!isLoading && (
          <RunHistorySortableHeader
            headerItems={tableHeaderItems}
            sortConfig={sortConfig}
            onSort={handleSortItems}
            gridTemplateColumns={resolveRunHistoryColumns(noVersions, hasEvent, extraColumns)}
          />
        )}
        <Box sx={styles.list}>
          {isLoading ? (
            Array.from({ length: 15 }).map((_, index) => (
              <RunHistoryListItem
                key={`skeleton-${index}`}
                useMock
                source={source}
                hasEvent={hasEvent}
                extraColumns={extraColumns}
                {...(source === ParticipantEntityTypes.Toolkit ? { versions: null } : {})}
              />
            ))
          ) : (
            <>
              {sortedConversations.map(conversationItem => (
                <RunHistoryListItem
                  key={conversationItem.id}
                  item={conversationItem}
                  onItemSelect={handleHistoryItemSelect}
                  versions={versions}
                  tooltipTrigger={windowWidth}
                  handleRestoreConversation={handleRestoreConversation}
                  handleOpenAnalytics={handleOpenAnalytics}
                  source={source}
                  hasEvent={hasEvent}
                  extraColumns={extraColumns}
                  shareOpensHistoryTab={shareOpensHistoryTab}
                />
              ))}
            </>
          )}
          {!isLoading &&
            onLoadMore &&
            listCurrentSize < totalAvailableCount &&
            (manualLoadMore ? (
              <BaseBtn
                variant={BUTTON_VARIANTS.secondary}
                onClick={onLoadMore}
                disabled={isLoadingMore}
              >
                Load more
              </BaseBtn>
            ) : (
              <ListInfiniteMoreLoader
                listCurrentSize={listCurrentSize}
                totalAvailableCount={totalAvailableCount}
                onLoadMore={onLoadMore}
                isLoading={isLoadingMore}
                resetPageDependencies={resetPageDependencies}
              />
            ))}
        </Box>
      </Box>
    </ContentContainer>
  );
});

RunHistoryList.displayName = 'RunHistoryList';

/** @type {MuiSx} */
// The list grows with its extra columns (48 rem with Schedule and Status); without them it keeps 32 rem
const runHistoryListStyles = () => {
  return {
    wrapper: {
      flex: 1,
      width: '100%',
      minWidth: 0,
      maxWidth: '100%',
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      gap: '1.5rem',
      height: '100%',
      overflow: 'hidden',
    },
    listContainer: {
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      height: '100%',
      overflow: 'hidden',
    },
    list: {
      overflowY: 'auto',
      flex: 1,
    },
  };
};

export default RunHistoryList;
