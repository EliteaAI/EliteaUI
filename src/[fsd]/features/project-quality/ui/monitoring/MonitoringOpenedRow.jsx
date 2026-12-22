import { memo } from 'react';

import { Box, Link, Tooltip } from '@mui/material';

import {
  evaluateUrl,
  formatDelta,
  formatPercent,
  formatScore,
  runUrl,
  toModeLabel,
  toReasonLabel,
} from '@/[fsd]/features/agent-monitoring/lib';
import { AppLink } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import OpenInNewIcon from '@/assets/open-new-icon.svg?react';

import { hasMissedTargets, nextStep } from '../../lib/helpers/monitoring.helpers';

// A row that is not Passed opened below it, as Analytics' opened run: what happened, the next step, and its buttons
const MonitoringOpenedRow = memo(props => {
  const { row, actions } = props;
  const styles = monitoringOpenedRowStyles();

  // the change is told only when there is a previous score of the same mode to compare with
  const delta = formatDelta(row.trend?.delta);
  const change =
    delta && `, ${delta} since the previous ${toModeLabel(row).split(' · ')[0].toLowerCase()} run`;
  const scored = `${formatScore(row.headline_score)} in the last run${change} · coverage ${formatPercent(row.coverage)}.`;
  const happened =
    row.status === 'not_evaluated'
      ? row.reason_detail || toReasonLabel(row.reason_code)
      : [scored, hasMissedTargets(row) && row.reason_detail].filter(Boolean).join(' ');

  return (
    <Box
      sx={styles.box}
      data-testid="quality-monitoring-opened"
    >
      <Box sx={styles.line}>
        <Box sx={styles.fact}>
          <Box
            component="span"
            sx={styles.factName}
          >
            What happened
          </Box>
          <Box
            component="span"
            sx={styles.factValue}
          >
            {happened}
          </Box>
        </Box>
        <Box sx={styles.links}>
          {row.status === 'warning' && row.eval_run_id && (
            <Link
              component={AppLink}
              to={runUrl(row.application_id, row.eval_run_id)}
              target="_blank"
              rel="noopener noreferrer"
              sx={styles.link}
            >
              Open run
              <OpenInNewIcon />
            </Link>
          )}
          <Link
            component={AppLink}
            to={evaluateUrl(row.application_id)}
            target="_blank"
            rel="noopener noreferrer"
            sx={styles.link}
          >
            Open agent
            <OpenInNewIcon />
          </Link>
        </Box>
      </Box>
      <Box sx={styles.line}>
        <Box sx={styles.fact}>
          <Box
            component="span"
            sx={styles.factName}
          >
            Next step
          </Box>
          <Box
            component="span"
            sx={styles.factValue}
          >
            {nextStep(row)}
          </Box>
        </Box>
        <Box sx={styles.actions}>
          {actions.map(action => (
            <Tooltip
              key={action.label}
              title={action.reason || ''}
              placement="bottom"
            >
              <Box component="span">
                <BaseBtn
                  variant={action.main ? BUTTON_VARIANTS.elitea : BUTTON_VARIANTS.secondary}
                  color={action.main ? BUTTON_COLORS.primary : BUTTON_COLORS.secondary}
                  onClick={action.onClick}
                  disabled={Boolean(action.reason)}
                  startIcon={action.icon}
                  data-testid={`quality-monitoring-opened-${action.id}`}
                >
                  {action.label}
                </BaseBtn>
              </Box>
            </Tooltip>
          ))}
        </Box>
      </Box>
    </Box>
  );
});

MonitoringOpenedRow.displayName = 'MonitoringOpenedRow';

/** @type {MuiSx} */
const monitoringOpenedRowStyles = () => ({
  box: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    padding: '0.75rem',
    backgroundColor: palette.background.surface?.secondary || 'transparent',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    whiteSpace: 'normal',
  }),
  line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' },
  fact: { fontSize: '0.75rem', lineHeight: '1rem', minWidth: 0 },
  factName: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    marginRight: '0.375rem',
  }),
  factValue: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 500 }),
  links: { display: 'flex', gap: '1rem', flexShrink: 0 },
  link: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.75rem',
    textDecoration: 'none',
    color: palette.primary.main,
    '& svg': { width: '0.875rem', height: '0.875rem', color: palette.icon.default },
  }),
  actions: { display: 'flex', gap: '0.5rem', flexShrink: 0 },
});

export default MonitoringOpenedRow;
