// The Overview tab: a tile per tab in the order of the tabs (Monitoring, Complexity, Discoverability), each opening its
// tab, and «What needs you» by what the project's people get: three rows, one grey button each, standing in the middle of
// its row. Run again queues the agents that scored low (the team's Run now), Sign in opens the agent whose toolkit needs
// it (the sign-in itself lives in the agent's toolkit), Rework opens the list of descriptions to rework — one entity at a
// time, as in the prototype. A tile's «as of» line shows on hover or focus; a row's second line too, its place kept so
// the block does not move.
import { memo, useCallback, useMemo } from 'react';

import { useNavigate } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import {
  useAgentMonitoringViewQuery,
  useRunMonitoredAgentsNowMutation,
} from '@/[fsd]/features/agent-monitoring/api';
import {
  agentUrl,
  runNowErrorMessage,
  runNowMessage,
} from '@/[fsd]/features/agent-monitoring/lib/helpers/agentMonitoring.helpers';
import { analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { StatusDot } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import EditIcon from '@/components/Icons/EditIcon';
import LockSimple from '@/components/Icons/LockSimple';
import PlayIcon from '@/components/Icons/PlayIcon';

import QualityTile from './QualityTile';
import {
  COMPLEXITY_PARTS,
  DISCOVERY_PARTS,
  MONITORING_PARTS,
  OVERVIEW_COMPLEXITY_DAYS,
} from './projectQuality.constants';
import { useAllRows } from './useAllRows.hooks';

const fmt = value => (value ?? 0).toLocaleString('en-US');
const day = iso => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const agents = n => `${n} agent${n === 1 ? '' : 's'}`;
// the prototype's icons of the three buttons: play, pencil, the sign-in lock
const ACTION_ICONS = {
  run: (
    <PlayIcon
      fill="currentColor"
      sx={{ fontSize: '1rem' }}
    />
  ),
  edit: <EditIcon fontSize="small" />,
  key: (
    <LockSimple
      fill="currentColor"
      sx={{ fontSize: '1rem' }}
    />
  ),
};

const QualityOverview = memo(props => {
  const { onOpenTab, canManage } = props;
  const projectId = useSelectedProjectId();
  const styles = qualityOverviewStyles();
  const navigate = useNavigate();
  const { toastSuccess, toastInfo, toastError } = useToast();
  const [runNow, { isLoading: isRunning }] = useRunMonitoredAgentsNowMutation();

  const { currentData: monitoring } = useAgentMonitoringViewQuery(
    { projectId, search: '', status: '', reason: '', mode: '', limit: 500 },
    { skip: !projectId },
  );
  const { currentData: discovery } = useDiscoveryChecksQuery(
    { projectId, sortBy: 'check', sortOrder: 'asc', limit: 1, offset: 0 },
    { skip: !projectId },
  );
  const range = useMemo(() => ComplexityHelpers.periodRange(OVERVIEW_COMPLEXITY_DAYS), []);
  const complexity = useAllRows(
    analyticsApi.endpoints.analyticsComplexity,
    { projectId, ...range, sortBy: 'cu_median', sortOrder: 'desc', search: '' },
    !projectId,
  );

  const tiles = monitoring?.tiles;
  const items = monitoring?.items ?? [];
  const lastResult = items.reduce((last, row) => (row.finished_at > last ? row.finished_at : last), '');
  const counts = discovery?.counts;
  const entities = counts ? Object.values(counts).reduce((sum, value) => sum + value, 0) : 0;

  const labels = useMemo(() => {
    const result = { L: 0, M: 0, H: 0, X: 0, pending: 0 };
    (complexity?.rows ?? []).forEach(row => {
      result[row.label_pending || !(row.label in result) ? 'pending' : row.label] += 1;
    });
    return result;
  }, [complexity?.rows]);
  const complexityRange = complexity?.range
    ? `Last 30 days: ${day(complexity.range.date_from)} – ${day(complexity.range.date_to)}`
    : '';

  const failed = items.filter(row => row.status === 'failed');
  const warned = items.filter(row => row.status === 'warning');
  const unscored = items.filter(row => row.status === 'not_evaluated');
  const oauth = unscored.filter(row => row.reason_code === 'OAUTH_REQUIRED');
  const fewChats = unscored.filter(row => row.reason_code === 'NO_TRAFFIC');
  const rework = counts?.needs_rework ?? 0;

  const handleRun = useCallback(
    async applicationIds => {
      try {
        const result = await runNow({ projectId, applicationIds }).unwrap();
        if (result?.started || result?.joined) toastSuccess(runNowMessage(result));
        else toastInfo(runNowMessage(result));
      } catch (runError) {
        toastError(runNowErrorMessage(runError));
      }
    },
    [runNow, projectId, toastSuccess, toastInfo, toastError],
  );

  const rows = [
    failed.length + warned.length > 0 && {
      id: 'weak',
      color: 'error.main',
      title: 'Chats get weak answers',
      source: 'Monitoring',
      detail: [
        failed.length && `${agents(failed.length)} score${failed.length === 1 ? 's' : ''} below 50`,
        warned.length &&
          (warned.length === 1
            ? '1 agent covers under 80% of its tests'
            : `${agents(warned.length)} cover under 80% of their tests`),
      ]
        .filter(Boolean)
        .join('; '),
      action: canManage && {
        label: 'Run again',
        icon: 'run',
        onClick: () => handleRun([...failed, ...warned].map(row => row.application_id)),
      },
    },
    rework > 0 && {
      id: 'rework',
      color: 'warning.main',
      title: 'Chats cannot find what the project has',
      source: 'Discoverability',
      detail: `${fmt(rework)} of ${fmt(entities)} descriptions do not say what they are for`,
      action: {
        label: 'Rework',
        icon: 'edit',
        onClick: () => onOpenTab({ tab: 'discoverability', check: 'needs_rework' }),
      },
    },
    unscored.length > 0 && {
      id: 'unscored',
      color: 'text.disabled',
      title: 'Nobody can tell if they work',
      source: 'Monitoring',
      detail: [
        oauth.length === 1
          ? `${oauth[0].agent_name} needs a sign-in`
          : oauth.length && `${agents(oauth.length)} need a sign-in`,
        fewChats.length === 1
          ? `${fewChats[0].agent_name} has too few chats`
          : fewChats.length && `${agents(fewChats.length)} have too few chats`,
        unscored.length - oauth.length - fewChats.length > 0 &&
          `${agents(unscored.length - oauth.length - fewChats.length)} cannot be run`,
      ]
        .filter(Boolean)
        .join('; '),
      action: oauth.length > 0 && {
        label: 'Sign in',
        icon: 'key',
        onClick: () =>
          oauth.length === 1
            ? navigate(agentUrl(oauth[0].application_id))
            : onOpenTab({ tab: 'monitoring', need: 'oauth' }),
      },
    },
  ].filter(Boolean);

  return (
    <Box sx={styles.root}>
      <Box sx={styles.tiles}>
        <QualityTile
          label="Monitoring"
          asOf={lastResult ? `Last result ${day(lastResult)}` : ''}
          value={monitoring ? (tiles?.passed ?? 0) : '—'}
          suffix={monitoring ? `of ${tiles?.monitored ?? 0} pass` : ''}
          parts={MONITORING_PARTS.map(part => ({ ...part, value: tiles?.[part.id] ?? 0 }))}
          onOpen={() => onOpenTab({ tab: 'monitoring' })}
          testId="quality-overview-tile-monitoring"
        />
        <QualityTile
          label="Complexity"
          asOf={complexityRange}
          value={complexity ? labels.H + labels.X : '—'}
          suffix={complexity ? `of ${complexity.rows.length} high or extreme` : ''}
          parts={COMPLEXITY_PARTS.map(part => ({ ...part, value: labels[part.id] ?? 0 }))}
          onOpen={() => onOpenTab({ tab: 'complexity' })}
          testId="quality-overview-tile-complexity"
        />
        <QualityTile
          label="Discoverability"
          asOf={discovery?.meta?.last_checked ? `Last check ${day(discovery.meta.last_checked)}` : ''}
          value={counts ? fmt(counts.ok) : '—'}
          suffix={counts ? `of ${fmt(entities)} pass` : ''}
          parts={DISCOVERY_PARTS.map(part => ({ ...part, value: counts?.[part.id] ?? 0 }))}
          onOpen={() => onOpenTab({ tab: 'discoverability' })}
          testId="quality-overview-tile-discoverability"
        />
      </Box>
      {rows.length > 0 && (
        <Box
          component="section"
          sx={styles.section}
          data-testid="quality-overview-needs"
        >
          <Typography
            variant="labelMedium"
            component="h2"
            sx={styles.sectionTitle}
          >
            What needs you
          </Typography>
          <Box sx={styles.needs}>
            {rows.map(row => (
              <Box
                key={row.id}
                sx={styles.need}
                data-testid="quality-overview-need"
              >
                <Box sx={styles.needTitle}>
                  <StatusDot color={row.color} />
                  <Typography
                    variant="labelMedium"
                    sx={styles.needText}
                  >
                    {row.title}
                  </Typography>
                  <Typography
                    variant="bodySmall"
                    sx={styles.source}
                  >
                    {row.source}
                  </Typography>
                </Box>
                <Typography
                  variant="bodySmall"
                  sx={styles.detail}
                >
                  {row.detail}
                </Typography>
                {row.action && (
                  <BaseBtn
                    variant={BUTTON_VARIANTS.secondary}
                    color="secondary"
                    onClick={row.action.onClick}
                    disabled={row.action.icon === 'run' && isRunning}
                    startIcon={ACTION_ICONS[row.action.icon]}
                    sx={styles.needAction}
                  >
                    {row.action.label}
                  </BaseBtn>
                )}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
});

QualityOverview.displayName = 'QualityOverview';

/** @type {MuiSx} */
const qualityOverviewStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '1rem',
  },
  // the block's title stands above it as a section heading, not inside the card
  sectionTitle: ({ palette }) => ({ color: palette.text.secondary }),
  section: { display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' },
  needs: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '0.5rem',
    // the rows run to the card's edges; the card rounds the lit corners of the first and the last row
    overflow: 'hidden',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  need: ({ palette }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: '0.125rem 1rem',
    padding: '0.75rem 1rem',
    // the row itself does nothing, so it is not lit on hover; only its button is
    '& + &': { borderTop: `0.0625rem solid ${palette.border.default}` },
  }),
  needTitle: { display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 },
  // the trouble in white semibold, its tab small and grey next to it, so the two read apart
  needText: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 600, fontSize: '0.8125rem' }),
  source: ({ palette }) => ({ fontSize: '0.6875rem', color: palette.text.metrics || palette.text.disabled }),
  detail: ({ palette }) => ({
    gridColumn: 1,
    paddingLeft: '1.125rem',
    // always shown: the counts are why the row is here
    color: palette.text.metrics || palette.text.disabled,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  // the button stands in the middle of the row's plate, both lines high
  needAction: { gridColumn: 2, gridRow: '1 / span 2', alignSelf: 'center', minWidth: '6.75rem' },
});

export default QualityOverview;
