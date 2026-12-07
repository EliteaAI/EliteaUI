import { memo } from 'react';

import { Box, Divider, Typography } from '@mui/material';

import { getRunVersionName, hasRunAnalytics } from '@/[fsd]/entities/run-history/lib/helpers';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import AnalyticsIcon from '@/assets/analytics-icon.svg?react';
import ArrowLeftIcon from '@/assets/arrow-left-icon.svg?react';
import ArrowRightIcon from '@/assets/arrow-right-icon.svg?react';
import CloseIcon from '@/assets/close-icon.svg?react';

import RunMenu from './RunMenu';
import RunStatusCell from './run-history-list/RunStatusCell';

const RunHistoryRunView = memo(props => {
  const {
    runDate,
    selectedRow,
    openRunIndex,
    totalRuns,
    detail,
    source,
    onPrevious,
    onNext,
    onCloseRun,
    handleRestoreConversation,
    handleOpenAnalytics,
    versions,
  } = props;
  const styles = runHistoryRunViewStyles();
  // The list API gives only version_id, so the name comes from the versions list, as in the table
  const versionName = selectedRow ? getRunVersionName(versions, selectedRow.version_id) : null;
  // A direct link has no list order, so there is no previous or next run to walk to
  const hasRunNavigation = totalRuns > 0 && openRunIndex >= 0;

  return (
    <Box sx={styles.root}>
      <Box
        data-testid="run-history-run-view"
        role="region"
        aria-label={`Run ${runDate}`}
        sx={styles.runView}
      >
        <Box
          data-testid="run-history-run-header"
          sx={styles.runHeader}
        >
          <Box sx={styles.runNav}>
            <Typography
              variant="headingMedium"
              color="text.secondary"
            >
              {runDate}
            </Typography>
            {hasRunNavigation && (
              <>
                <BaseBtn
                  data-testid="run-history-run-prev-button"
                  variant={BUTTON_VARIANTS.secondary}
                  aria-label="previous run"
                  disabled={openRunIndex <= 0}
                  onClick={onPrevious}
                  startIcon={<ArrowLeftIcon sx={styles.iconClose} />}
                />
                <Typography variant="bodySmall">{`${openRunIndex + 1} of ${totalRuns}`}</Typography>
                <BaseBtn
                  data-testid="run-history-run-next-button"
                  variant={BUTTON_VARIANTS.secondary}
                  aria-label="next run"
                  disabled={openRunIndex >= totalRuns - 1}
                  onClick={onNext}
                  startIcon={<ArrowRightIcon sx={styles.iconClose} />}
                />
              </>
            )}
          </Box>
          <Box sx={styles.runActions}>
            {selectedRow && handleOpenAnalytics && hasRunAnalytics(selectedRow) && (
              <BaseBtn
                data-testid="run-history-run-analytics-button"
                variant={BUTTON_VARIANTS.secondary}
                startIcon={<AnalyticsIcon />}
                onClick={() => handleOpenAnalytics(selectedRow.id)}
              >
                Analytics
              </BaseBtn>
            )}
            {selectedRow && (
              <RunMenu
                item={selectedRow}
                source={source}
                onItemSelect={onCloseRun}
                handleRestoreConversation={handleRestoreConversation}
                shareCurrentUrl
              />
            )}
            <Divider
              orientation="vertical"
              flexItem
            />
            <BaseBtn
              data-testid="run-history-run-close-button"
              variant={BUTTON_VARIANTS.secondary}
              aria-label="back to run history"
              onClick={onCloseRun}
              startIcon={
                <Box
                  component={CloseIcon}
                  sx={styles.closeIcon}
                />
              }
            />
          </Box>
        </Box>
        <Box
          data-testid="run-history-run-meta"
          sx={styles.runMeta}
        >
          {selectedRow?.run_status || selectedRow?.schedule_run?.status ? (
            <RunStatusCell
              status={selectedRow.schedule_run?.status ?? selectedRow.run_status}
              reason={selectedRow.run_stop_reason}
            />
          ) : null}
          {selectedRow?.event_label ? (
            <Box sx={styles.metaItem}>
              <Typography
                variant="labelSmall"
                color="text.primary"
              >
                Event
              </Typography>
              <Typography
                variant="bodySmall"
                color="text.secondary"
              >
                {selectedRow.event_label}
              </Typography>
            </Box>
          ) : null}
          {versionName ? (
            <Box sx={styles.metaItem}>
              <Typography
                variant="labelSmall"
                color="text.primary"
              >
                Version
              </Typography>
              <Typography
                variant="bodySmall"
                color="text.secondary"
              >
                {versionName}
              </Typography>
            </Box>
          ) : null}
          {selectedRow?.duration != null ? (
            <Box sx={styles.metaItem}>
              <Typography
                variant="labelSmall"
                color="text.primary"
              >
                Duration
              </Typography>
              <Typography
                variant="bodySmall"
                color="text.secondary"
              >{`${selectedRow.duration} s`}</Typography>
            </Box>
          ) : null}
        </Box>
      </Box>
      <Box sx={styles.runBody}>{detail}</Box>
    </Box>
  );
});

RunHistoryRunView.displayName = 'RunHistoryRunView';

/** @type {MuiSx} */
const runHistoryRunViewStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    gap: '1.5rem',
  },
  runView: {
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  runHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    flexShrink: 0,
  },
  runNav: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  runActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  runMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.75rem',
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  runBody: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  iconClose: {
    fontSize: '1.25rem',
    width: '1.25rem',
    height: '1.25rem',
  },
  closeIcon: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

export default RunHistoryRunView;
