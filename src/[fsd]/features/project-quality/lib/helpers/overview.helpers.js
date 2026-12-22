import {
  COMPLEXITY_PARTS,
  MONITORING_COVERAGE_BELOW,
  MONITORING_FAIL_BELOW,
  NEED_ACTIONS,
} from '../constants/projectQuality.constants';
import { hasMissedTargets } from './monitoring.helpers';

const formatNumber = value => (value ?? 0).toLocaleString('en-US');
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const agents = count => plural(count, 'agent', 'agents');

// «Dec 21» for an ISO time; empty without one
export const formatDay = iso =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';

// «Dec 21» for a date without a time («2025-12-21», UTC), so the day does not shift with the viewer's zone
export const formatUtcDay = date =>
  date
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : '';

// The newest of a list of ISO times; ISO strings sort as text
export const latestTime = times => times.reduce((last, time) => (time && time > last ? time : last), '');

// How many entities each Complexity label holds; a run without a label (or still pending) is «Not enough runs»
export const countComplexityLabels = rows => {
  const counts = Object.fromEntries(COMPLEXITY_PARTS.map(part => [part.id, 0]));
  rows.forEach(row => {
    counts[row.label_pending || !(row.label in counts) ? 'pending' : row.label] += 1;
  });
  return counts;
};

export const sumCounts = counts =>
  counts ? Object.values(counts).reduce((sum, value) => sum + value, 0) : 0;

// The parts of a tile's bar with their numbers
export const withValues = (parts, counts) => parts.map(part => ({ ...part, value: counts?.[part.id] ?? 0 }));

// The agents of the monitoring view that need someone: scored low or covering few tests, and not evaluated by reason
export const groupMonitoringItems = (items = []) => {
  const unscored = items.filter(row => row.status === 'not_evaluated');
  return {
    failed: items.filter(row => row.status === 'failed'),
    warned: items.filter(row => row.status === 'warning'),
    unscored,
    oauth: unscored.filter(row => row.reason_code === 'OAUTH_REQUIRED'),
    fewChats: unscored.filter(row => row.reason_code === 'NO_TRAFFIC'),
  };
};

// A warning is either low coverage or a missed target; the two are told apart, since they are fixed differently
const weakAnswersDetail = ({ failed, warned }) => {
  const missed = warned.filter(hasMissedTargets).length;
  const uncovered = warned.length - missed;
  return [
    failed.length &&
      `${agents(failed.length)} score${failed.length === 1 ? 's' : ''} below ${MONITORING_FAIL_BELOW}`,
    uncovered &&
      (uncovered === 1
        ? `1 agent covers under ${MONITORING_COVERAGE_BELOW}% of its tests`
        : `${agents(uncovered)} cover under ${MONITORING_COVERAGE_BELOW}% of their tests`),
    missed && (missed === 1 ? '1 agent misses its targets' : `${agents(missed)} miss their targets`),
  ]
    .filter(Boolean)
    .join('; ');
};

const unscoredDetail = ({ unscored, oauth, fewChats }) => {
  const neverRun = unscored.filter(row => row.reason_code === 'NEVER_RUN').length;
  const other = unscored.length - oauth.length - fewChats.length - neverRun;
  return [
    oauth.length === 1
      ? `${oauth[0].agent_name} needs a sign-in`
      : oauth.length && `${agents(oauth.length)} need a sign-in`,
    fewChats.length === 1
      ? `${fewChats[0].agent_name} has too few chats`
      : fewChats.length && `${agents(fewChats.length)} have too few chats`,
    neverRun && `${agents(neverRun)} ${neverRun === 1 ? 'has' : 'have'} no result yet`,
    other > 0 && `${agents(other)} cannot be run`,
  ]
    .filter(Boolean)
    .join('; ');
};

// «What needs you»: what the project's people get, one row each, in this order. Each row carries the action it offers
// (Run again only to those who manage the project; Rework and Sign in to everyone who reads the tab).
export const buildNeeds = ({ monitoring, discoveryCounts, canManage }) => {
  const groups = groupMonitoringItems(monitoring?.items);
  const { failed, warned, unscored, oauth } = groups;
  const rework = discoveryCounts?.needs_rework ?? 0;

  return [
    failed.length + warned.length > 0 && {
      id: 'weak',
      color: 'error.main',
      title: 'Chats get weak answers',
      source: 'Monitoring',
      detail: weakAnswersDetail(groups),
      action: canManage && {
        type: NEED_ACTIONS.run,
        label: 'Run again',
        applicationIds: [...failed, ...warned].map(row => row.application_id),
      },
    },
    rework > 0 && {
      id: 'rework',
      color: 'warning.main',
      title: 'Chats cannot find what the project has',
      source: 'Discoverability',
      detail: `${formatNumber(rework)} of ${formatNumber(sumCounts(discoveryCounts))} descriptions do not say what they are for`,
      action: { type: NEED_ACTIONS.rework, label: 'Rework' },
    },
    unscored.length > 0 && {
      id: 'unscored',
      color: 'text.disabled',
      title: 'Nobody can tell if they work',
      source: 'Monitoring',
      detail: unscoredDetail(groups),
      action: oauth.length > 0 && {
        type: NEED_ACTIONS.signIn,
        label: 'Sign in',
        // one agent: open it; several: the Monitoring list filtered by the OAuth reason
        applicationId: oauth.length === 1 ? oauth[0].application_id : null,
      },
    },
  ].filter(Boolean);
};
