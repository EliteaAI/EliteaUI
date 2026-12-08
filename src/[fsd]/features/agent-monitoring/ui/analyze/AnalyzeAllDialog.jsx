import { memo, useCallback, useEffect, useRef, useState } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Modal } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { parseEvalError } from '@/[fsd]/widgets/evaluation';

import { useAnalyzeMonitoredAgentMutation } from '../../api/agentMonitoringApi';

// Two calls at a time: each is a 30-90 s model call, and a project can monitor dozens of agents
const CONCURRENCY = 2;

// Analyze with AI over the agents the page shows (all, or those the filters leave): one call per
// agent, a few at a time, each row with the diagnosis and how many findings, and "Review" to open
// that agent's full analysis and apply flow.
const AnalyzeAllDialog = memo(props => {
  const { open, onClose, rows, onReview } = props;
  const projectId = useSelectedProjectId();
  const [analyze] = useAnalyzeMonitoredAgentMutation();
  const [results, setResults] = useState({});
  const cancelled = useRef(false);

  const styles = analyzeAllDialogStyles();

  useEffect(() => {
    if (!open) return undefined;
    cancelled.current = false;
    setResults({});
    const queue = rows.filter(row => row.item_id).map(row => row.application_id);
    const worker = async () => {
      while (queue.length && !cancelled.current) {
        const applicationId = queue.shift();
        setResults(prev => ({ ...prev, [applicationId]: { state: 'running' } }));
        try {
          const data = await analyze({ projectId, applicationId }).unwrap();
          if (!cancelled.current) setResults(prev => ({ ...prev, [applicationId]: { state: 'done', data } }));
        } catch (error) {
          if (!cancelled.current) {
            setResults(prev => ({
              ...prev,
              [applicationId]: { state: 'error', message: parseEvalError(error, 'The analysis failed.') },
            }));
          }
        }
      }
    };
    for (let slot = 0; slot < CONCURRENCY; slot += 1) worker();
    return () => {
      cancelled.current = true;
    };
  }, [open, rows, analyze, projectId]);

  const handleReview = useCallback(
    event => onReview(rows.find(row => String(row.application_id) === event.currentTarget.dataset.app)),
    [onReview, rows],
  );

  const analysable = rows.filter(row => row.item_id);
  const finished = analysable.filter(row =>
    ['done', 'error'].includes(results[row.application_id]?.state),
  ).length;

  const content = (
    <Box sx={styles.root}>
      <Typography
        variant="bodySmall"
        color="text.secondary"
        data-testid="analyze-all-progress"
      >
        {`${finished} of ${analysable.length} agents analysed. Nothing is changed here: open an agent's review to apply anything.`}
        {rows.length > analysable.length &&
          ` ${rows.length - analysable.length} agent(s) without a monitoring result are left out.`}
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
      content={content}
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
