import { forwardRef, memo, useState } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import { Box, Link, Typography } from '@mui/material';

import { TOOLKIT_INDEX_TYPE, buildScheduleHistoryLink, isWebhookRow } from '@/[fsd]/entities/schedule';
import { BannerMessage } from '@/[fsd]/shared/ui/banner-message';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import { isRunActive, runDeniedHint } from '../lib/helpers';
import { useRunAsAdminHint } from '../lib/hooks/useRunAsAdminHint.hooks';
import ScheduleRunCard from './ScheduleRunCard';
import ScheduleRunsFilters, { ALL_RUNS } from './ScheduleRunsFilters';
import WebhookSampleRunDialog from './WebhookSampleRunDialog';

const RUN_NOW_NOTE = 'Runs the saved schedule and records it as Manual. Next run does not change.';
const SAMPLE_RUN_NOTE = 'Runs the saved webhook with a body you paste, as a delivery would.';
const INDEX_RUN_ACTIVE_HINT = 'A run of this index is active';
const TEST_RUN_NOTE = 'Runs the form as it is now, without saving. Last run and Next run do not change.';

/**
 * The "Runs (count)" card right of the schedule form. `view` is the result of `useScheduleRunsView`.
 * For a toolkit index `applicationId` is the toolkit id and `indexName` names the index.
 * Run Now needs a saved schedule; Test Run is for a new, unsaved one and gives way to Run Now after Save. `schedule` is empty on the Create page.
 */
const ScheduleRunsCard = memo(
  forwardRef((props, ref) => {
    const {
      schedule,
      entityType,
      applicationId,
      indexName,
      view,
      onRunNow,
      runNowPending = false,
      runNowError,
      onTestRun,
      testRunPending = false,
      testRunError,
    } = props;

    const { checkPermission } = useCheckPermission();
    const { runs, total, versionNames, expandedRunId, onExpand } = view;
    const isOwnTestRun = run => Boolean(schedule?.id && run.isDraftRun);
    const blocksNewRun = run => entityType === TOOLKIT_INDEX_TYPE || !isOwnTestRun(run);
    const hasActiveRun = runs.some(run => isRunActive(run.status) && blocksNewRun(run));
    const isWebhook = isWebhookRow(schedule);
    // Test Run stays off while a run is active; for an index the card says why
    const showIndexRunActive = entityType === TOOLKIT_INDEX_TYPE && !schedule?.id && hasActiveRun;
    const canRunNow = Boolean(schedule?.id) && Boolean(schedule?.allowed_actions?.includes('run'));
    const canTest = checkPermission(PERMISSIONS.schedules.run);
    const runHint = schedule?.id ? runDeniedHint(schedule) : null;
    const runAsAdmin = useRunAsAdminHint(schedule);
    const { expectRun, cancelExpectRun, draftSettled = true } = view;
    const busy = hasActiveRun || runNowPending || testRunPending;
    const startRun = start => async () => {
      expectRun?.();
      try {
        if ((await start?.()) === false) cancelExpectRun?.();
      } catch {
        // The click handler has no caller to catch; the save hook already shows the error
        cancelExpectRun?.();
      }
    };
    const newestId = runs.find(run => !isOwnTestRun(run))?.id;
    const [trigger, setTrigger] = useState(ALL_RUNS);
    const [status, setStatus] = useState(ALL_RUNS);
    const [sampleOpen, setSampleOpen] = useState(false);
    const shownRuns = runs.filter(
      run =>
        isOwnTestRun(run) ||
        ((trigger === ALL_RUNS || run.trigger === trigger) && (status === ALL_RUNS || run.status === status)),
    );
    // The list API sends the newest rows only; a filter works on those, so the card says so
    const savedLoaded = runs.filter(item => !item.isDraftRun).length;
    const savedTotal = Number.isFinite(total) ? total - (runs.length - savedLoaded) : savedLoaded;
    const hiddenRuns = schedule?.id ? Math.max(0, savedTotal - savedLoaded) : 0;
    const styles = scheduleRunsCardStyles();

    return (
      <Box
        ref={ref}
        id="runs"
        role="region"
        aria-label="Runs"
        tabIndex={-1}
        data-testid="schedule-runs-card"
        sx={styles.root}
      >
        <Box sx={styles.header}>
          <Typography
            component="h2"
            sx={styles.title}
          >
            Runs
            {Number.isFinite(total) && (
              <Box
                component="span"
                data-testid="schedule-runs-count"
                sx={styles.count}
              >{` (${total})`}</Box>
            )}
          </Typography>
          <Box sx={styles.actions}>
            {schedule?.id && !isWebhook && (
              <BaseBtn
                data-testid="schedule-run-now"
                title={runAsAdmin ? `${RUN_NOW_NOTE} ${runAsAdmin}` : RUN_NOW_NOTE}
                variant={BUTTON_VARIANTS.secondary}
                sx={styles.runNow}
                startIcon={<PlayArrowOutlinedIcon />}
                disabled={busy || !canRunNow || !!runHint}
                onClick={startRun(onRunNow)}
              >
                Run Now
              </BaseBtn>
            )}
            {schedule?.id && isWebhook && (
              <BaseBtn
                data-testid="webhook-run-sample"
                title={SAMPLE_RUN_NOTE}
                variant={BUTTON_VARIANTS.secondary}
                sx={styles.runNow}
                startIcon={<PlayArrowOutlinedIcon />}
                disabled={busy || !canRunNow}
                onClick={() => setSampleOpen(true)}
              >
                Run with sample
              </BaseBtn>
            )}
            {!schedule?.id && !isWebhook && (
              <BaseBtn
                data-testid="schedule-test-run"
                title={TEST_RUN_NOTE}
                variant={BUTTON_VARIANTS.special}
                startIcon={<ScienceOutlinedIcon />}
                disabled={busy || !canTest || !!runHint || !draftSettled}
                onClick={startRun(onTestRun)}
              >
                Test Run
              </BaseBtn>
            )}
          </Box>
        </Box>
        {runHint && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="schedule-test-run-hint"
          >
            {runHint}
          </Typography>
        )}
        {showIndexRunActive && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="schedule-test-run-active-hint"
          >
            {INDEX_RUN_ACTIVE_HINT}
          </Typography>
        )}
        {runAsAdmin && schedule?.id && !isWebhook && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="schedule-run-as-admin-hint"
          >
            {runAsAdmin}
          </Typography>
        )}
        {(runNowError || testRunError) && (
          <BannerMessage
            variant="error"
            message={runNowError || testRunError}
          />
        )}
        {runs.length > 1 && (
          <ScheduleRunsFilters
            runs={runs}
            trigger={trigger}
            status={status}
            isWebhook={isWebhook}
            onTriggerChange={setTrigger}
            onStatusChange={setStatus}
          />
        )}
        {hiddenRuns > 0 && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="schedule-runs-limit-note"
            sx={styles.limitNote}
          >
            {`Showing the latest ${savedLoaded} of ${savedTotal} runs. `}
            <Link
              component={RouterLink}
              to={buildScheduleHistoryLink({
                id: schedule.id,
                entity_type: entityType,
                application_id: applicationId,
                toolkit_id: applicationId,
                index_name: indexName,
              })}
              variant="bodySmall"
            >
              Open Run History
            </Link>
          </Typography>
        )}
        {runs.length === 0 ? (
          <Box sx={styles.empty}>
            <PendingActionsOutlinedIcon sx={styles.emptyIcon} />
            <Typography
              variant="bodyMedium"
              color="text.secondary"
            >
              No runs yet
            </Typography>
          </Box>
        ) : (
          <Box
            component="ul"
            sx={styles.list}
          >
            {shownRuns.map(run => (
              <ScheduleRunCard
                key={`${run.isDraftRun ? 'draft' : 'saved'}-${run.id}`}
                run={run}
                isLatest={run.id === newestId}
                expanded={run.id === expandedRunId}
                versionNames={versionNames}
                schedule={schedule}
                entityType={entityType}
                applicationId={applicationId}
                indexName={indexName}
                onToggle={onExpand}
                // A webhook has no Run Now: its Run again opens the sample dialog
                onRunAgain={
                  canRunNow && !busy && !isOwnTestRun(run)
                    ? isWebhook
                      ? () => setSampleOpen(true)
                      : startRun(onRunNow)
                    : undefined
                }
              />
            ))}
          </Box>
        )}
        {sampleOpen && (
          <WebhookSampleRunDialog
            open
            webhook={schedule}
            onStarted={expectRun}
            onClose={() => setSampleOpen(false)}
          />
        )}
      </Box>
    );
  }),
);

ScheduleRunsCard.displayName = 'ScheduleRunsCard';

/** @type {MuiSx} */
const scheduleRunsCardStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.625rem',
    padding: '0 0 1.5rem',
    scrollMarginTop: '4.5rem',
    outline: 'none',
  },
  header: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    minHeight: '3.3125rem',
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
  }),
  title: ({ palette }) => ({
    flex: '1 1 auto',
    fontSize: '0.875rem',
    fontWeight: 600,
    color: palette.text.primary,
  }),
  count: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 400 }),
  // The mockup draws Run Now as an outlined pill without a fill
  runNow: ({ palette }) => ({
    backgroundColor: 'transparent',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  limitNote: { padding: '0 1.5rem' },
  actions: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap' },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: '0 1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  empty: {
    padding: '2rem 0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
  },
  emptyIcon: ({ palette }) => ({ fontSize: '2.5rem', color: palette.icon.default }),
});

export default ScheduleRunsCard;
