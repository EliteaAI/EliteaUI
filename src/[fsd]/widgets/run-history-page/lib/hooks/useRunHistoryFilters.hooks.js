import { useCallback, useMemo } from 'react';

import { useSearchParams } from 'react-router-dom';

import {
  RUN_STATUS_STYLES,
  STATUS_FILTER_KEYS,
} from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import { toKindNoun, toRunStatusLabel } from '@/[fsd]/entities/schedule';

import {
  COMPLEXITY_OPTIONS,
  COMPLEXITY_VALUES,
  EXECUTION_TYPE_PARAM,
  FILTER_PARAMS,
  MAX_FILTER_VALUES,
  NOT_RECORDED_HINT,
  NOT_RECORDED_TITLE,
  NO_QUERY_PARAMS,
  TRIGGER_OPTIONS,
} from '../constants/runHistoryFilters.constants';

const WHOLE_NUMBER = /^[1-9]\d*$/;

const statusOptionsOf = statusKeys =>
  statusKeys.map(value => ({
    label: RUN_STATUS_STYLES[value]?.label ?? toRunStatusLabel(value),
    value,
    color: RUN_STATUS_STYLES[value]?.color,
  }));
const EVENT_OPTIONS = TRIGGER_OPTIONS.map(({ label, value }) => ({ label, value }));
// API and MCP stay selectable while recording is off: runs recorded earlier still match them
const EVENT_OPTIONS_NOT_RECORDED = TRIGGER_OPTIONS.map(({ label, value, apiRun }) =>
  apiRun ? { label, value, hint: NOT_RECORDED_HINT, hintTitle: NOT_RECORDED_TITLE } : { label, value },
);

const paramOf = trigger => TRIGGER_OPTIONS.find(option => option.value === trigger)?.param;

// Comma list in the URL; unknown and repeated items are dropped
const readList = (searchParams, name, isValid) =>
  (searchParams.get(name) ?? '')
    .split(',')
    .map(item => item.trim())
    .filter(item => item && isValid(item))
    .filter((item, index, all) => all.indexOf(item) === index);

// "Schedule" or "Webhook"; every row that is not a webhook is a cron schedule
const toKindTag = kind => {
  const noun = toKindNoun(kind);

  return `${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
};

const isEvent = value => TRIGGER_OPTIONS.some(option => option.value === value);
const isWholeNumber = value => WHOLE_NUMBER.test(value);

export const useRunHistoryFilters = ({
  schedules = [],
  versions = [],
  toolNames = [],
  statusKeys = STATUS_FILTER_KEYS.agent,
  // Off by default: a ?complexity= link only filters where the caller may see complexity (#7784)
  complexityEnabled = false,
  // Admin > Features > Run History; off marks the API and MCP options as not recorded
  apiRunsRecorded = true,
} = {}) => {
  const statusOptions = useMemo(() => statusOptionsOf(statusKeys), [statusKeys]);
  const [searchParams, setSearchParams] = useSearchParams();

  const eventValues = readList(searchParams, FILTER_PARAMS.trigger, isEvent);
  // The list API takes a comma list of schedule_id, so schedules and webhooks can be combined; it refuses more than
  // MAX_FILTER_VALUES, so a longer link keeps its first ones
  const scheduleIds = readList(searchParams, FILTER_PARAMS.schedule, isWholeNumber).slice(
    0,
    MAX_FILTER_VALUES,
  );
  const versionIds = readList(searchParams, FILTER_PARAMS.version, isWholeNumber);
  const outcomes = readList(searchParams, FILTER_PARAMS.run_outcome, value => statusKeys.includes(value));
  // A linked tool is kept before its runs load
  const tools = readList(searchParams, FILTER_PARAMS.tool, value => value.length > 0);
  const complexityValues = complexityEnabled
    ? readList(searchParams, FILTER_PARAMS.complexity, value => COMPLEXITY_VALUES.includes(value))
    : [];

  // Keyed on joined strings so the object stays stable until a filter changes
  const eventKey = eventValues.join(',');
  const scheduleKey = scheduleIds.join(',');
  const versionKey = versionIds.join(',');
  const outcomeKey = outcomes.join(',');
  const toolKey = tools.join(',');
  const complexityKey = complexityValues.join(',');

  const queryParams = useMemo(() => {
    const params = {};
    const runTriggers = eventKey
      .split(',')
      .filter(value => value && paramOf(value) === FILTER_PARAMS.trigger);
    const executionTypes = eventKey
      .split(',')
      .filter(value => value && paramOf(value) === EXECUTION_TYPE_PARAM);

    if (scheduleKey) params[FILTER_PARAMS.schedule] = scheduleKey;
    if (versionKey) params[FILTER_PARAMS.version] = versionKey;
    if (outcomeKey) params[FILTER_PARAMS.run_outcome] = outcomeKey;
    if (toolKey) params[FILTER_PARAMS.tool] = toolKey;
    if (complexityKey) params[FILTER_PARAMS.complexity] = complexityKey;
    if (runTriggers.length) params[FILTER_PARAMS.trigger] = runTriggers.join(',');
    if (executionTypes.length) params[EXECUTION_TYPE_PARAM] = executionTypes.join(',');

    return Object.keys(params).length ? params : NO_QUERY_PARAMS;
  }, [eventKey, scheduleKey, versionKey, outcomeKey, toolKey, complexityKey]);

  const scheduleOptions = useMemo(
    () => [
      ...schedules.map(schedule => ({
        label: schedule.name,
        value: String(schedule.id),
        // "Schedule" or "Webhook", so two entries with alike names can be told apart
        tag: toKindTag(schedule.trigger_kind),
      })),
      // A linked id the caller's list does not hold still shows, so the filter never hides a value in use
      ...scheduleIds
        .filter(id => !schedules.some(schedule => String(schedule.id) === id))
        .map(id => ({ label: `Schedule ${id}`, value: id })),
    ],
    [schedules, scheduleIds],
  );

  const versionOptions = useMemo(
    () => [
      ...versions.map(version => ({ label: version.name, value: String(version.id) })),
      ...versionIds
        .filter(id => !versions.some(version => String(version.id) === id))
        .map(id => ({ label: `Version ${id}`, value: id })),
    ],
    [versions, versionIds],
  );

  const toolOptions = useMemo(() => toolNames.map(name => ({ label: name, value: name })), [toolNames]);

  const setList = useCallback(
    (name, values) => {
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev);
          if (values.length) next.set(name, values.join(','));
          else next.delete(name);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const onScheduleChange = useCallback(
    values => setList(FILTER_PARAMS.schedule, values.slice(0, MAX_FILTER_VALUES)),
    [setList],
  );
  const onOutcomeChange = useCallback(values => setList(FILTER_PARAMS.run_outcome, values), [setList]);
  const onVersionChange = useCallback(values => setList(FILTER_PARAMS.version, values), [setList]);
  const onToolChange = useCallback(values => setList(FILTER_PARAMS.tool, values), [setList]);
  const onComplexityChange = useCallback(values => setList(FILTER_PARAMS.complexity, values), [setList]);
  const onEventChange = useCallback(values => setList(FILTER_PARAMS.trigger, values), [setList]);

  const onClear = useCallback(() => {
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        Object.values(FILTER_PARAMS).forEach(name => next.delete(name));
        next.delete(EXECUTION_TYPE_PARAM);
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const hasFilters = queryParams !== NO_QUERY_PARAMS;

  return {
    values: {
      event: eventValues,
      schedule: scheduleIds,
      status: outcomes,
      version: versionIds,
      tool: tools,
      complexity: complexityValues,
    },
    options: {
      event: apiRunsRecorded ? EVENT_OPTIONS : EVENT_OPTIONS_NOT_RECORDED,
      schedule: scheduleOptions,
      status: statusOptions,
      version: versionOptions,
      tool: toolOptions,
      complexity: COMPLEXITY_OPTIONS,
    },
    handlers: {
      event: onEventChange,
      schedule: onScheduleChange,
      status: onOutcomeChange,
      version: onVersionChange,
      tool: onToolChange,
      complexity: onComplexityChange,
    },
    queryParams,
    hasFilters,
    onClear,
  };
};
