import { memo, useCallback, useEffect, useRef, useState } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Modal } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { useAnalyzeMonitoredAgentMutation } from '../../api/agentMonitoringApi';
import { analyzeErrorMessage } from '../../lib/helpers/agentMonitoring.helpers';

// Two calls at a time: each is a 30-90 s model call, and a project can monitor dozens of agents
const CONCURRENCY = 2;

// Analyze with AI over the agents the page shows (all, or those the filters leave): one call per
// agent, a few at a time, each row with the diagnosis and how many findings, and "Review" to open
// that agent's full analysis and apply flow. The list is taken when the dialog opens: the page
// refreshes its rows while agents run, and the batch must not start again on each refresh.
const AnalyzeAllDialog = memo(props => {
  const { open, onClose, rows, onReview } = props;
  const projectId = useSelectedProjectId();
  const [analyze] = useAnalyzeMonitoredAgentMutation();
  const [snapshot] = useState(() => rows);
  const [started, setStarted] = useState(false);
  const [results, setResults] = useState({});
  const cancelled = useRef(false);
  // The calls in flight, aborted when the dialog closes so the browser stops waiting for them
  const inFlight = useRef(new Set());

  const styles = analyzeAllDialogStyles();

  useEffect(() => {
    if (!open || !started) return undefined;
    cancelled.current = false;
    const queue = snapshot.filter(row => row.item_id).map(row => row.application_id);
    const pending = inFlight.current;
    const worker = async () => {
      while (queue.length && !cancelled.current) {
        const applicationId = queue.shift();
        setResults(prev => ({ ...prev, [applicationId]: { state: 'running' } }));
        const request = analyze({ projectId, applicationId });
        pending.add(request);
        try {
          const data = await request.unwrap();
          if (!cancelled.current) setResults(prev => ({ ...prev, [applicationId]: { state: 'done', data } }));
        } catch (error) {
          // A refusal (a rate limit included) is that agent's answer; the batch goes on with the rest
          if (!cancelled.current) {
            setResults(prev => ({
              ...prev,
              [applicationId]: { state: 'error', message: analyzeErrorMessage(error) },
            }));
          }
        } finally {
          pending.delete(request);
        }
      }
    };
    for (let slot = 0; slot < CONCURRENCY; slot += 1) worker();
    return () => {
      cancelled.current = true;
      pending.forEach(request => request.abort());
      pending.clear();
    };
  }, [open, started, snapshot, analyze, projectId]);

  const handleStart = useCallback(() => setStarted(true), []);
  const handleReview = useCallback(
    event => onReview(snapshot.find(row => String(row.application_id) === event.currentTarget.dataset.app)),
    [onReview, snapshot],
  );

  const analysable = snapshot.filter(row => row.item_id);
  const finished = analysable.filter(row =>
    ['done', 'error'].includes(results[row.application_id]?.state),
  ).length;

  const confirm = (
    <Box
      sx={styles.root}
      data-testid="analyze-all-confirm"
    >
      <Typography variant="bodyMedium">
        {`This runs ${analysable.length} AI ${analysable.length === 1 ? 'analysis' : 'analyses'} (one model call each, up to ~90 s, two at a time). Start?`}
      </Typography>
      <Box sx={styles.confirmActions}>
        <BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          color={BUTTON_COLORS.secondary}
          onClick={onClose}
          data-testid="analyze-all-cancel"
        >
          Cancel
        </BaseBtn>
        <BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          color={BUTTON_COLORS.primary}
          onClick={handleStart}
          disabled={!analysable.length}
          data-testid="analyze-all-start"
        >
          Start
        </BaseBtn>
      </Box>
    </Box>
  );

  const content = (
    <Box sx={styles.root}>
      <Typography
        variant="bodySmall"
        color="text.secondary"
        data-testid="analyze-all-progress"
      >
        {`${finished} of ${analysable.length} agents analysed. Nothing is changed here: open an agent's review to apply anything.`}
        {snapshot.length > analysable.length &&
          ` ${snapshot.length - analysable.length} agent(s) without a monitoring result are left out.`}
      </Typography>
      {analysable.map(row => {
        const result = results[row.application_id];
        const findings = result?.data?.findings?.length ?? 0;
        return (
          <Box
            key={row.application_id}
            sx={styles.row}
            data-testid={`analyze-all-row-${row.application_id}`}
            data-state={result?.state ?? 'queued'}
          >
            <Box sx={styles.rowHeader}>
              <Typography variant="labelMedium">{row.agent_name}</Typography>
              {result?.state === 'running' && <CircularProgress size="0.875rem" />}
              {result?.state === 'done' && (
                <>
                  <Typography
                    variant="bodySmall"
                    color="text.secondary"
                  >
                    {`${findings} finding(s)`}
                  </Typography>
                  <BaseBtn
                    variant={BUTTON_VARIANTS.tertiary}
                    onClick={handleReview}
                    data-app={row.application_id}
                    data-testid={`analyze-all-review-${row.application_id}`}
                  >
                    Review
                  </BaseBtn>
                </>
              )}
            </Box>
            <Typography
              variant="bodySmall"
              color={result?.state === 'error' ? 'error' : 'text.secondary'}
            >
              {result?.state === 'done' && result.data.diagnosis}
              {result?.state === 'error' && result.message}
              {!result && 'Waiting…'}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Modal.BaseModal
      open={open}
      title="Analyze with AI"
      onClose={onClose}
      content={started ? content : confirm}
      sx={styles.paper}
      data-testid="analyze-all-dialog"
    />
  );
});

AnalyzeAllDialog.displayName = 'AnalyzeAllDialog';

/** @type {MuiSx} */
const analyzeAllDialogStyles = () => ({
  paper: { width: '46rem', maxWidth: '95vw' },
  root: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  confirmActions: { display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' },
  row: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    padding: '0.75rem 1rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  rowHeader: { display: 'flex', alignItems: 'center', gap: '0.75rem', '& > :first-of-type': { flex: 1 } },
});

export default AnalyzeAllDialog;
