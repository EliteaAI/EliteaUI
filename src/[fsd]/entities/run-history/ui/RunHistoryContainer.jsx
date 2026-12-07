import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useSearchParams } from 'react-router-dom';

import { Box, Link, Typography } from '@mui/material';

import { RunHistoryApi } from '@/[fsd]/entities/run-history/api';
import { byNewestRunFirst } from '@/[fsd]/entities/run-history/lib/helpers';
import { RunHistoryList } from '@/[fsd]/entities/run-history/ui';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { BannerMessage } from '@/[fsd]/shared/ui/banner-message';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { SearchParams } from '@/common/constants';
import CloseIcon from '@/components/Icons/CloseIcon';

import { useOpenRun } from '../lib/hooks/useRunNavigation.hooks';

const NO_ADDITIONAL_ROWS = [];
const NO_QUERY_PARAMS = {};

const COMPLEXITY_UNAVAILABLE_TEXT =
  'Complexity labels are not available right now, so this filter cannot be applied.';
const COMPLEXITY_TRUNCATED_TEXT =
  'Too many runs match the Complexity filter. Showing the newest ones; narrow the filters to see the rest.';

// A 400 names the filter the server refused; a 503 from the Complexity filter says its labels cannot be read.
// Any other error shows a plain text, never the server's own.
const runListErrorText = error => {
  if (error?.status === 400 && error?.data?.error) return error.data.error;
  if (error?.status === 503 && error?.data?.code === 'complexity_unavailable')
    return COMPLEXITY_UNAVAILABLE_TEXT;
  return 'Failed to load the run history.';
};

// The run page reads the list's order from the navigation state. An index run's `entry` can be large and
// the page reads it again from the index query, so it stays out of the state.
const toStateRows = rows =>
  rows.map(row => JSON.parse(JSON.stringify(row, (key, value) => (key === 'entry' ? undefined : value))));

const RunHistoryContainer = memo(props => {
  const {
    entityId,
    entityProjectId,
    versions,
    source,
    handleRestoreConversation,
    handleOpenAnalytics,
    onClose,
    additionalRows = NO_ADDITIONAL_ROWS,
    decorateRow = null,
    filterRow = null,
    manualLoadMore = false,
    eventColumnLabel,
    shareOpensHistoryTab = false,
    queryParams = NO_QUERY_PARAMS,
    extraColumns,
    // Reports the loaded rows, so a parent can fetch per-row data such as complexity labels
    onRowsChange,
    // true: only the additional rows show and no conversation is fetched
    skipConversations = false,
  } = props;

  const projectId = useSelectedProjectId();
  const [searchParams] = useSearchParams();

  const openRun = useOpenRun();

  const [allConversations, setAllConversations] = useState([]);
  // Rows in the list's sort order; the run page walks this order with previous and next
  const [sortedRows, setSortedRows] = useState([]);
  const [page, setPage] = useState(0);

  const [fetchRunList, { data, isLoading, isFetching, isError, error }] =
    RunHistoryApi.useLazyGetRunHistoryListQuery();

  // Not part of server-side pagination, so they are merged into every page.
  const historyRows = useMemo(() => {
    const conversationRows = skipConversations
      ? []
      : decorateRow
        ? allConversations.map(decorateRow)
        : allConversations;
    const rows = [...conversationRows, ...additionalRows];
    return (filterRow ? rows.filter(filterRow) : rows).sort(byNewestRunFirst);
  }, [allConversations, additionalRows, decorateRow, filterRow, skipConversations]);

  // A link made before runs had their own page names the run in the list's address
  const sharedRunId = searchParams.get(SearchParams.HistoryRunId);

  useEffect(() => {
    if (sharedRunId) openRun(sharedRunId, { replace: true, fromList: false });
  }, [sharedRunId, openRun]);

  const loadRunList = useCallback(() => {
    if (projectId && entityId && !skipConversations) {
      fetchRunList({
        source,
        projectId,
        entityId,
        entityProjectId,
        page,
        ...queryParams,
      });
    }
  }, [projectId, entityId, entityProjectId, page, fetchRunList, source, queryParams, skipConversations]);

  useEffect(() => {
    loadRunList();
  }, [loadRunList]);

  useEffect(() => {
    if (!data?.isLoadMore) {
      setAllConversations(data?.rows || []);
    } else {
      setAllConversations(prev => {
        const existingIds = new Set(prev.map(conv => conv.id));
        const newItems = (data?.rows || []).filter(conv => !existingIds.has(conv.id));

        return [...prev, ...newItems];
      });
    }
  }, [data]);

  useEffect(() => {
    onRowsChange?.(allConversations);
  }, [allConversations, onRowsChange]);

  const handleLoadMore = useCallback(() => {
    setPage(prev => prev + 1);
  }, []);

  const handleHistoryItemSelect = useCallback(
    item => {
      // The list reports null after a row is deleted; there is no run to open then
      if (item === null) return;

      const navigableRows = sortedRows.length ? sortedRows : historyRows;
      openRun(item, { runs: toStateRows(navigableRows) });
    },
    [openRun, sortedRows, historyRows],
  );

  const styles = runHistoryContainerStyles();

  return (
    <Box sx={onClose ? styles.outerWrapper : styles.root}>
      {onClose && (
        <Box sx={styles.header}>
          <BaseBtn
            data-testid="run-history-close-button"
            variant={BUTTON_VARIANTS.tertiary}
            aria-label="close run history"
            onClick={onClose}
          >
            <CloseIcon sx={styles.iconClose} />
          </BaseBtn>
          <Typography
            variant="headingSmall"
            color="text.secondary"
          >
            Run History
          </Typography>
        </Box>
      )}
      <Box
        data-testid="run-history-layout"
        sx={onClose ? styles.wrapperFlex : styles.wrapper}
      >
        <Box
          data-testid="run-history-list-column"
          sx={styles.historyList}
        >
          {isError && (
            // A 400 names the filter the server refused, so the user can change it
            <BannerMessage variant="error">
              <Typography
                variant="bodySmall"
                data-testid="run-history-error"
              >
                {runListErrorText(error)}{' '}
                <Link
                  component="button"
                  type="button"
                  variant="bodySmall"
                  onClick={loadRunList}
                >
                  Retry
                </Link>
              </Typography>
            </BannerMessage>
          )}
          {data?.complexityTruncated && (
            <BannerMessage variant="info">
              <Typography
                variant="bodySmall"
                data-testid="run-history-complexity-truncated"
              >
                {COMPLEXITY_TRUNCATED_TEXT}
              </Typography>
            </BannerMessage>
          )}
          <RunHistoryList
            conversations={historyRows}
            versions={versions}
            isLoading={isLoading && page === 0}
            isLoadingMore={isFetching && page > 0}
            listCurrentSize={allConversations.length}
            totalAvailableCount={data?.total || 0}
            onLoadMore={skipConversations ? undefined : handleLoadMore}
            manualLoadMore={manualLoadMore}
            resetPageDependencies={[projectId, entityId, entityProjectId]}
            handleHistoryItemSelect={handleHistoryItemSelect}
            source={source}
            handleRestoreConversation={handleRestoreConversation}
            handleOpenAnalytics={handleOpenAnalytics}
            hasEvent={Boolean(decorateRow)}
            eventColumnLabel={eventColumnLabel}
            shareOpensHistoryTab={shareOpensHistoryTab}
            extraColumns={extraColumns}
            onSortedRowsChange={setSortedRows}
          />
        </Box>
      </Box>
    </Box>
  );
});

RunHistoryContainer.displayName = 'RunHistoryContainer';

/** @type {MuiSx} */
const runHistoryContainerStyles = () => ({
  // Fills the caller's flex box, so the layout below can take exactly the height left for it
  root: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  },
  outerWrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    width: '100%',
    flexShrink: 0,
    alignItems: 'center',
    padding: '0.75rem 1.5rem',
    boxSizing: 'border-box',
    gap: '0.75rem',
  },
  iconClose: {
    fontSize: '1.25rem',
    width: '1.25rem',
    height: '1.25rem',
  },
  wrapper: {
    // The space above varies (header, filters), so a viewport-based height cut off the list bottom
    // and its load-more trigger (EL-7422)
    flex: 1,
    minHeight: 0,
    paddingTop: '0rem',
    display: 'flex',
    boxSizing: 'border-box',
  },
  wrapperFlex: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    boxSizing: 'border-box',
    padding: '0.75rem 1.5rem 0.75rem 1.5rem',
  },
  historyList: {
    flex: 2,
    maxWidth: '100%',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    gap: '1.5rem',
  },
});

export default RunHistoryContainer;
