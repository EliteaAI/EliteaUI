import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { useToast } from '@/[fsd]/shared/lib/hooks';
import { Banner, Checkbox } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { ADVISORY_KIND_LABELS } from '../../lib/helpers/analyzeMonitoring.helpers';
import AnalyzeCitations from './AnalyzeCitations';

// Proposed dataset cases (tick to add) or advice (read only), each with the turns behind it
const AnalyzeItemsStep = memo(props => {
  const { applicationId, items = [], accepted = [], onToggle, advisory = false, hasDataset } = props;

  const styles = analyzeItemsStepStyles();

  const { toastSuccess, toastError } = useToast();
  const handleToggle = useCallback(event => onToggle(Number(event.target.value)), [onToggle]);
  // Advice is applied by hand in another settings page, so it is copied rather than applied
  const handleCopy = useCallback(
    async event => {
      const item = items[Number(event.currentTarget.dataset.index)];
      try {
        await navigator.clipboard.writeText(item?.text ?? '');
        toastSuccess('Copied.');
      } catch {
        toastError('Could not copy to the clipboard.');
      }
    },
    [items, toastSuccess, toastError],
  );

  return (
    <Box
      sx={styles.root}
      data-testid={advisory ? 'analyze-advisory-step' : 'analyze-dataset-cases-step'}
    >
      <Typography
        variant="bodySmall"
        color="text.secondary"
      >
        {advisory
          ? 'Changes outside the instructions. The platform does not apply them: make them in the toolkit, guardrail or approval settings.'
          : hasDataset
            ? "Cases built from failing real turns, for the agent's default evaluation dataset. Ticked ones are added on Save."
            : 'Cases built from failing real turns. Ticked ones go into a new "Monitoring cases" dataset, set as the agent\'s default.'}
      </Typography>
      {!advisory && (
        <Banner.BannerMessage
          variant="info"
          message="Dataset changes are saved immediately and are not versioned."
        />
      )}
      {items.map((item, index) => (
        <Box
          key={index}
          sx={styles.card}
          data-testid={advisory ? 'analyze-advisory' : 'analyze-dataset-case'}
        >
          <Box sx={styles.header}>
            {!advisory && (
              <Checkbox.BaseCheckbox
                checked={Boolean(accepted[index])}
                value={index}
                onChange={handleToggle}
                inputProps={{
                  'aria-label': `Add case ${index + 1}`,
                  'data-testid': `analyze-dataset-case-checkbox-${index}`,
                }}
              />
            )}
            <Typography
              variant="labelMedium"
              sx={styles.title}
            >
              {advisory ? (ADVISORY_KIND_LABELS[item.kind] ?? item.kind) : item.input}
            </Typography>
            {advisory && (
              <BaseBtn
                variant={BUTTON_VARIANTS.tertiary}
                onClick={handleCopy}
                data-index={index}
                data-testid={`analyze-advisory-copy-${index}`}
              >
                Copy
              </BaseBtn>
            )}
          </Box>
          {advisory ? (
            <Typography variant="bodySmall">{item.text}</Typography>
          ) : (
            <>
              {item.expected_output && (
                <Typography
                  variant="bodySmall"
                  color="text.secondary"
                >
                  {`Expected: ${item.expected_output}`}
                </Typography>
              )}
              <Typography
                variant="bodySmall"
                color="text.secondary"
              >
                {item.rationale}
              </Typography>
            </>
          )}
          <AnalyzeCitations
            applicationId={applicationId}
            refs={item.cited_turns}
          />
        </Box>
      ))}
    </Box>
  );
});

AnalyzeItemsStep.displayName = 'AnalyzeItemsStep';

/** @type {MuiSx} */
const analyzeItemsStepStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  card: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '0.75rem 1rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  header: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  title: { flex: 1 },
});

export default AnalyzeItemsStep;
