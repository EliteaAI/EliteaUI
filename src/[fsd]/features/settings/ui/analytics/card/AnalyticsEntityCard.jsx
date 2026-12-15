import { memo, useCallback, useMemo, useRef, useState } from 'react';

import { useSearchParams } from 'react-router-dom';

import { Alert, Box, CircularProgress, Snackbar, Tooltip, Typography } from '@mui/material';

import { AnalyticsCommonConstants, AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AgentAnalyticsHelpers,
  AnalyticsEntityCardHelpers,
  AnalyticsFormatHelpers,
  AnalyticsPeriodHelpers,
  SkillAnalyticsHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsEntityCard } from '@/[fsd]/features/settings/lib/hooks';
import { useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import DownloadIcon from '@/assets/download.svg?react';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsEntityHeader from '../components/AnalyticsEntityHeader';
import AnalyticsNewTabLink from '../components/AnalyticsNewTabLink';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import DeletedChip from '../components/DeletedChip';
import EntityKindChip from '../components/EntityKindChip';
import AnalyticsListChart from '../lists/AnalyticsListChart';
import AnalyticsListState from '../lists/AnalyticsListState';
import { analyticsListStyles } from '../lists/analyticsLists.styles';
import AnalyticsCardTable from './AnalyticsCardTable';
import AnalyticsEntityTiles from './AnalyticsEntityTiles';
import AnalyticsPartsTable from './AnalyticsPartsTable';
import AnalyticsRunBox from './AnalyticsRunBox';

const { CARD_LABELS, USER_MEASURES } = AnalyticsV2Constants;
const { ANALYTICS_SEARCH_PARAMS: KEYS } = AnalyticsCommonConstants;
const { entityChart, entityCuts, entityExportFileName, entityRunColumns, entitySheet } =
  AnalyticsEntityCardHelpers;
const { int } = AnalyticsFormatHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const FALLBACK_NAMES = { agents: 'Agent', skills: 'Skill', tools: 'Tool', users: 'User' };

// The card behind a row of Agents & Pipelines, Skills, Tools or Users: three tiles, a chart per day, the Breakdown,
// tokens and cost by part (not for a tool), and the runs
const AnalyticsEntityCard = memo(props => {
  const { tab, id, projectId, range, compare, days, backHref, getHref } = props;

  const listStyles = analyticsListStyles();
  const projectName = useSelectedProjectName();
  const labels = CARD_LABELS[tab];

  const [measure, setMeasure] = useState(USER_MEASURES[0].value);
  const [cut, setCut] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const openRunId = searchParams.get(KEYS.run);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const { card, before, runs, runsTruncated, runsTotal, callers, inside, insideBefore, isNotFound, isError } =
    useAnalyticsEntityCard({ projectId, range, tab, id, withPrevious: compare });

  // The name stays on screen while another range loads, and on a range where the row has no activity
  const lastName = useRef('');
  if (card) lastName.current = card.name;
  const name = card?.name || lastName.current || (tab === 'tools' ? id : FALLBACK_NAMES[tab]);

  const cuts = useMemo(
    () => (card ? entityCuts(tab, { card, callers, inside }) : []),
    [tab, card, callers, inside],
  );
  const columns = useMemo(() => entityRunColumns(), []);
  const chart = useMemo(
    () => card && entityChart({ tab, card, before: compare ? before : null, range, measure }),
    [tab, card, before, compare, range, measure],
  );

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(false);
    try {
      await exportToExcel(entityExportFileName({ tab, projectName, card, range }), [
        entitySheet({ tab, card, cuts, runs: runs ?? [], projectName, range }),
      ]);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }, [tab, card, cuts, runs, projectName, range]);
  const handleCloseExportError = useCallback(() => setExportError(false), []);

  // A run opens under its row; its id is in the address, so a link opens it and a reload keeps it
  const handleToggleRun = useCallback(
    run =>
      setSearchParams(
        previous => {
          const next = new URLSearchParams(previous);
          if (next.get(KEYS.run) === run.id) next.delete(KEYS.run);
          else next.set(KEYS.run, run.id);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const isRunOpen = useCallback(run => Boolean(openRunId) && run.id === openRunId, [openRunId]);
  const canOpenRun = useCallback(run => Boolean(run.id), []);
  const renderRun = useCallback(
    run => {
      const isSkill = tab === 'skills';
      const { skillProjectId, skillId } = AnalyticsEntityCardHelpers.parseSkillId(id);
      const openHref = isSkill
        ? SkillAnalyticsHelpers.skillRunAnalyticsPath(
            { skill_id: skillId, skill_project_id: skillProjectId, deleted: card?.deleted },
            { conversation_id: run.conversationId },
            projectId,
          )
        : AgentAnalyticsHelpers.buildAgentRunAnalyticsPath(
            { kind: card?.kind, agentId: id, projectId },
            { run_id: run.id, conversation_id: run.conversationId, root_project_id: run.rootProjectId },
          );
      return (
        <AnalyticsRunBox
          runId={run.id}
          projectId={projectId}
          version={run.version}
          openHref={openHref}
          rootEntity={
            isSkill
              ? { rootEntityType: 'skill', rootEntityId: skillId, rootEntityProjectId: skillProjectId }
              : undefined
          }
        />
      );
    },
    [tab, id, card?.deleted, card?.kind, projectId],
  );
  const openRun = useMemo(
    () => ({
      id: openRunId,
      isOpen: isRunOpen,
      canOpen: canOpenRun,
      onToggle: handleToggleRun,
      render: renderRun,
    }),
    [openRunId, isRunOpen, canOpenRun, handleToggleRun, renderRun],
  );

  const header = (chips, actions) => (
    <AnalyticsEntityHeader
      backLabel={labels.back}
      backHref={backHref}
      name={name}
      chips={chips}
      actions={actions}
      testId={`analytics-card-${tab}-header`}
    />
  );

  if (isError) return <AnalyticsListState isError />;
  if (!card && isNotFound)
    return (
      <Box sx={listStyles.root}>
        {header()}
        <AnalyticsCard testId={`analytics-card-${tab}-empty`}>
          <Typography variant="bodySmall">{`No activity of ${name} ${emptyPeriod(range)}.`}</Typography>
        </AnalyticsCard>
      </Box>
    );
  if (!card || (tab === 'agents' && !runs)) return <AnalyticsListState />;

  const withBefore = compare && Boolean(before);
  const cutKey = cuts.some(([key]) => key === cut) ? cut : cuts[0]?.[0];
  const [, cutLabel, cutRows, cutColumns, cutHint] = cuts.find(([key]) => key === cutKey) ?? [];
  const isDeleted = card.deleted;
  const kindHref =
    tab === 'agents' && card.kind
      ? `/${card.kind === 'pipeline' ? 'pipelines' : 'agents'}/all/${id}?viewMode=owner`
      : null;
  const openLabel = card.kind === 'pipeline' ? 'Open pipeline' : 'Open agent';

  const chips = (
    <>
      {tab === 'agents' && <EntityKindChip kind={card.kind} />}
      {isDeleted && <DeletedChip testId="analytics-card-deleted" />}
      {kindHref && (
        <AnalyticsNewTabLink
          to={kindHref}
          label={`${openLabel} in a new tab`}
        />
      )}
    </>
  );

  const chartSwitch =
    tab === 'users' ? (
      <AnalyticsSwitch
        buttons={USER_MEASURES}
        value={measure}
        onChange={setMeasure}
        label="Chart measure"
      />
    ) : undefined;

  return (
    <Box
      sx={listStyles.root}
      data-testid={`analytics-card-${tab}`}
    >
      {header(
        chips,
        <Tooltip
          title={exporting ? 'Preparing export…' : `Export ${labels.exportName} to Excel`}
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleExport}
              disabled={exporting}
              aria-label={`Export ${labels.exportName} to Excel`}
              data-testid="analytics-card-export-button"
              startIcon={exporting ? <CircularProgress size="1rem" /> : <DownloadIcon />}
            />
          </Box>
        </Tooltip>,
      )}
      <AnalyticsEntityTiles
        tab={tab}
        card={card}
        before={before}
        inside={inside}
        insideBefore={insideBefore}
        compare={withBefore}
        days={days}
      />
      {chart?.isEmpty
        ? days > 1 && (
            <AnalyticsCard
              title={chart.title}
              controls={chartSwitch}
            >
              <Typography variant="bodySmall">{`None ${emptyPeriod(range)}.`}</Typography>
            </AnalyticsCard>
          )
        : chart && (
            <AnalyticsListChart
              title={chart.title}
              dates={chart.dates}
              values={chart.values}
              previous={chart.previous}
              names={chart.names}
              colors={chart.colors}
              compare={withBefore && Boolean(chart.previous)}
              days={days}
              range={range}
              controls={chartSwitch}
            />
          )}
      {cutKey && (
        <AnalyticsCard
          title={cuts.length > 1 ? 'Breakdown' : cutLabel}
          tooltip={cutHint}
          testId="analytics-card-breakdown"
          controls={
            cuts.length > 1 && (
              <AnalyticsSwitch
                buttons={cuts.map(([value, label]) => ({ value, label }))}
                value={cutKey}
                onChange={setCut}
                label="Breakdown"
              />
            )
          }
        >
          <AnalyticsCardTable
            key={`${id}:${cutKey}`}
            rows={cutRows}
            columns={cutColumns}
            label={cutLabel}
            getHref={getHref}
          />
        </AnalyticsCard>
      )}
      {tab !== 'tools' && tab !== 'users' && <AnalyticsPartsTable row={card} />}
      {runs.length > 0 && (
        <AnalyticsCard
          title="Runs"
          subtitle={runsTruncated ? `The newest ${int(runs.length)} of ${int(runsTotal)} runs.` : undefined}
          testId="analytics-card-runs"
        >
          <AnalyticsCardTable
            key={id}
            rows={runs}
            columns={columns}
            label="Runs"
            defaultSort="started"
            isPaged
            open={openRun}
            testId="analytics-card-runs-table"
          />
        </AnalyticsCard>
      )}
      <Snackbar
        open={exportError}
        autoHideDuration={8000}
        onClose={handleCloseExportError}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={handleCloseExportError}
          severity="error"
          variant="filled"
        >
          {`Unable to export the ${labels.exportName.toLowerCase()}. Please try again.`}
        </Alert>
      </Snackbar>
    </Box>
  );
});

AnalyticsEntityCard.displayName = 'AnalyticsEntityCard';

export default AnalyticsEntityCard;
