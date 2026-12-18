import { format } from 'date-fns';

import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { PERMISSIONS, SearchParams, ViewMode } from '@/common/constants';
import RouteDefinitions from '@/routes';

import { ENTITY_DETAIL_TAB } from '../constants/analytics.constants.js';
import {
  ALL_FILTER_VALUE,
  CHECK_LABELS,
  DEFAULT_SORT,
  KIND_LABELS,
  KIND_WORDS,
  LIST_SEARCH_PARAMS,
  PENDING_REREAD_DELAYS_MS,
  PENDING_REREAD_WINDOW_MS,
  ROWS_PER_PAGE_OPTIONS,
  SORT_KEYS,
} from '../constants/discoverability.constants.js';

const EDITOR_ROUTES = {
  agent: { pattern: RouteDefinitions.ApplicationsDetail, idParam: 'agentId' },
  pipeline: { pattern: RouteDefinitions.PipelineDetail, idParam: 'agentId' },
  toolkit: { pattern: RouteDefinitions.ToolkitDetail, idParam: 'toolkitId' },
  mcp: { pattern: RouteDefinitions.MCPDetail, idParam: 'mcpId' },
  skill: { pattern: RouteDefinitions.SkillsDetail, idParam: 'skillId' },
};

export const buildEntityEditorPath = (kind, entityId, entityName) => {
  const route = EDITOR_ROUTES[kind];
  if (!route) return null;
  const path = NavigationHelpers.buildRoute(route.pattern, {
    tab: ENTITY_DETAIL_TAB,
    [route.idParam]: entityId,
  });
  const search = new URLSearchParams({ [SearchParams.ViewMode]: ViewMode.Owner });
  if (entityName) search.set(SearchParams.Name, entityName);
  return `${path}?${search.toString()}`;
};

const hasTools = kind => kind === 'toolkit' || kind === 'mcp';

const getKindWord = kind => KIND_WORDS[kind]?.one ?? 'entity';

const getRoutingText = kind =>
  hasTools(kind) ? 'its name, description and tools' : 'its name and description';

export const buildReworkLead = kind =>
  `Chats won't find and use this ${getKindWord(kind)} on their own. To be picked automatically, ${getRoutingText(kind)} must:`;

export const buildPendingCopy = kind =>
  `Chats will find and use this ${getKindWord(kind)} on their own once ${getRoutingText(kind)} pass the check, usually within a minute.`;

export const buildDuplicatesLead = (kind, duplicatesTotal) => {
  const words = KIND_WORDS[kind] ?? { one: 'entity', many: 'entities' };
  const sameText = hasTools(kind) ? 'the same name, description and tools' : 'the same name and description';
  const subject =
    duplicatesTotal === 1
      ? `1 other ${words.one} in this project has`
      : `${duplicatesTotal} other ${words.many} in this project have`;
  return `${subject} ${sameText}, so chats can't tell them apart:`;
};

export const buildDuplicateLabel = duplicate => {
  const author = `by ${duplicate.author || 'unknown'}`;
  return duplicate.changed_at
    ? `${author}, edited ${format(new Date(duplicate.changed_at), 'MMM d, yyyy')}`
    : author;
};

export const hasDiscoverySwitch = row => typeof row.discovery_off === 'boolean';

export const getDiscoverySwitchPermission = row =>
  row.entity_type === 'toolkit' ? PERMISSIONS.toolkits.update : PERMISSIONS.versions.update;

export const formatCheckedAt = iso => (iso ? format(new Date(iso), 'MMM d, yyyy HH:mm') : '—');

const toNonNegativeInt = (value, fallback) => {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const keepKnownOrAll = (value, labels) => (Object.hasOwn(labels, value ?? '') ? value : ALL_FILTER_VALUE);

export const readListState = searchParams => {
  const rows = toNonNegativeInt(searchParams.get(LIST_SEARCH_PARAMS.rowsPerPage), ROWS_PER_PAGE_OPTIONS[1]);
  const sortBy = searchParams.get(LIST_SEARCH_PARAMS.sortBy);
  const sortOrder = searchParams.get(LIST_SEARCH_PARAMS.sortOrder);
  return {
    kind: keepKnownOrAll(searchParams.get(LIST_SEARCH_PARAMS.kind), KIND_LABELS),
    check: keepKnownOrAll(searchParams.get(LIST_SEARCH_PARAMS.check), CHECK_LABELS),
    search: searchParams.get(LIST_SEARCH_PARAMS.search) ?? '',
    sortBy: SORT_KEYS.includes(sortBy) ? sortBy : DEFAULT_SORT.sortBy,
    sortOrder: sortOrder === 'asc' || sortOrder === 'desc' ? sortOrder : DEFAULT_SORT.sortOrder,
    page: toNonNegativeInt(searchParams.get(LIST_SEARCH_PARAMS.page), 0),
    rowsPerPage: ROWS_PER_PAGE_OPTIONS.includes(rows) ? rows : ROWS_PER_PAGE_OPTIONS[1],
  };
};

export const getPendingRereadDelay = rereadCount => {
  const delayAt = index => PENDING_REREAD_DELAYS_MS[Math.min(index, PENDING_REREAD_DELAYS_MS.length - 1)];
  let waitedMs = 0;
  for (let index = 0; index < rereadCount; index += 1) waitedMs += delayAt(index);
  return waitedMs < PENDING_REREAD_WINDOW_MS ? delayAt(rereadCount) : null;
};
