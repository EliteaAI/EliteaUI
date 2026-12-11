import { memo } from 'react';

import { Link, Typography } from '@mui/material';

import { formatRunTimestamp } from '@/[fsd]/entities/run-history';
import { AppLink } from '@/[fsd]/shared/ui';

import {
  formatPercent,
  runUrl,
  toModeLabel,
  toReasonLabel,
  toSampleLabel,
  toTriggerLabel,
  toVersionLabel,
  versionChangedHint,
} from '../lib/helpers/agentMonitoring.helpers';
import MonitoringCellText, { EMPTY_CELL } from './MonitoringCellText';
import MonitoringScoreCell from './MonitoringScoreCell';
import MonitoringStatusCell from './MonitoringStatusCell';

const FINISHED_FORMAT = 'MMM d, HH:mm';

// One renderer for every data column, keyed by the column's field
const MonitoringCell = memo(props => {
  const { field, row } = props;

  switch (field) {
    case 'version':
      return (
        <MonitoringCellText
          testId="monitoring-cell-version"
          title={versionChangedHint(row) || undefined}
        >
          {toVersionLabel(row)}
        </MonitoringCellText>
      );
    case 'owner':
      // The name when auth answered; else the id, so the column is never silently blank
      return (
        <MonitoringCellText testId="monitoring-cell-owner">
          {row.owner_name || (row.owner_id ? `User ${row.owner_id}` : '')}
        </MonitoringCellText>
      );
    case 'status':
      return (
        <MonitoringStatusCell
          status={row.status}
          state={row.state}
        />
      );
    case 'score':
      return (
        <MonitoringScoreCell
          score={row.headline_score}
          trend={row.trend}
        />
      );
    case 'coverage':
      return (
        <MonitoringCellText testId="monitoring-cell-coverage">
          {formatPercent(row.coverage)}
        </MonitoringCellText>
      );
    case 'sample':
      return <MonitoringCellText testId="monitoring-cell-sample">{toSampleLabel(row)}</MonitoringCellText>;
    case 'reason':
      return (
        <MonitoringCellText
          testId="monitoring-cell-reason"
          title={row.reason_detail || undefined}
        >
          {toReasonLabel(row.reason_code)}
        </MonitoringCellText>
      );
    case 'mode':
      return <MonitoringCellText testId="monitoring-cell-mode">{toModeLabel(row)}</MonitoringCellText>;
    case 'trigger':
      return (
        <MonitoringCellText testId="monitoring-cell-trigger">
          {toTriggerLabel(row.trigger)}
        </MonitoringCellText>
      );
    case 'finished':
      return (
        <Typography
          variant="bodySmall"
          component="span"
          noWrap
          data-testid="monitoring-cell-finished"
          data-finished-at={row.finished_at ?? ''}
        >
          {row.finished_at ? formatRunTimestamp(row.finished_at, FINISHED_FORMAT) : EMPTY_CELL}
        </Typography>
      );
    case 'run':
      return row.eval_run_id ? (
        <Link
          component={AppLink}
          to={runUrl(row.application_id, row.eval_run_id)}
          underline="hover"
          data-testid="monitoring-cell-run"
        >
          <Typography
            variant="bodySmall"
            component="span"
          >
            #{row.eval_run_id}
          </Typography>
        </Link>
      ) : (
        <MonitoringCellText testId="monitoring-cell-run" />
      );
    default:
      return <MonitoringCellText>{row[field] != null ? String(row[field]) : ''}</MonitoringCellText>;
  }
});

MonitoringCell.displayName = 'MonitoringCell';

export default MonitoringCell;
