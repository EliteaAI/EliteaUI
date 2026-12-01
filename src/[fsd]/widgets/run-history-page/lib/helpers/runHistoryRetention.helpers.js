import {
  EXECUTION_TYPE_PARAM,
  FILTER_PARAMS,
  TRIGGER_OPTIONS,
} from '../constants/runHistoryFilters.constants';

// The execution types retention applies to: the trigger options marked apiRun
const API_RUN_TYPES = TRIGGER_OPTIONS.filter(option => option.apiRun).map(option => option.value);

// Runs in progress, shared runs and runs a history evaluation reads are kept longer, so the line says "older than"
export const apiRunsRetentionHint = days =>
  `API and MCP runs older than ${days} ${days === 1 ? 'day' : 'days'} are deleted every night.`;

// The list can hold API or MCP runs: no run-record filter, and no execution type, or one that names api or mcp
export const showsApiRuns = queryParams =>
  !queryParams[FILTER_PARAMS.schedule] &&
  !queryParams[FILTER_PARAMS.trigger] &&
  (!queryParams[EXECUTION_TYPE_PARAM] ||
    queryParams[EXECUTION_TYPE_PARAM].split(',').some(type => API_RUN_TYPES.includes(type)));
