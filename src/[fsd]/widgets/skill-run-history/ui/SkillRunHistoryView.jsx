import { memo, useMemo } from 'react';

import {
  RUN_HISTORY_LAYOUTS,
  STATUS_FILTER_KEYS,
} from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import { useRunAnalyticsLink } from '@/[fsd]/entities/run-history/lib/hooks';
import { RunHistoryContainer, RunStatusCell } from '@/[fsd]/entities/run-history/ui';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import {
  RunHistoryFilters,
  RunHistoryPageLayout,
  useRunHistoryFilters,
} from '@/[fsd]/widgets/run-history-page';
import { useSkillHistoryEntity, useSkillRunActions } from '@/[fsd]/widgets/skill-run-history/lib/hooks';
import RouteDefinitions from '@/routes';

const { ParticipantEntityTypes } = ParticipantEntityConstants;
const NO_SCHEDULES = [];
const NO_TOOL_NAMES = [];

const SkillRunHistoryView = memo(props => {
  const { isCatalogSkill = false } = props;

  const { skillId, skill, versions, entityProjectId } = useSkillHistoryEntity({ isCatalogSkill });
  const filters = useRunHistoryFilters({
    schedules: NO_SCHEDULES,
    versions,
    toolNames: NO_TOOL_NAMES,
    statusKeys: STATUS_FILTER_KEYS.skill,
  });
  const filterKeys = RUN_HISTORY_LAYOUTS.skill.filters;
  const { decorateRow, restoreConversation } = useSkillRunActions({ skillId, isCatalogSkill });
  const handleOpenAnalytics = useRunAnalyticsLink({
    analyticsRoute: isCatalogSkill
      ? RouteDefinitions.CatalogSkillRunAnalytics
      : RouteDefinitions.SkillsRunAnalytics,
  });
  const extraColumns = useMemo(
    () => [
      {
        id: 'status',
        label: 'Status',
        width: '9.5rem',
        render: row => <RunStatusCell status={row.run_status} />,
      },
    ],
    [],
  );

  return (
    <RunHistoryPageLayout entityName={skill?.name}>
      <RunHistoryFilters
        filterKeys={filterKeys}
        values={filters.values}
        options={filters.options}
        handlers={filters.handlers}
        hasFilters={filters.hasFilters}
        onClear={filters.onClear}
      />
      <RunHistoryContainer
        // A new filter restarts paging at page 1
        key={JSON.stringify(filters.queryParams)}
        entityId={skillId}
        entityProjectId={entityProjectId}
        source={ParticipantEntityTypes.Skill}
        versions={versions}
        handleRestoreConversation={restoreConversation}
        handleOpenAnalytics={handleOpenAnalytics}
        decorateRow={decorateRow}
        eventColumnLabel="Event"
        extraColumns={extraColumns}
        queryParams={filters.queryParams}
        shareOpensHistoryTab
      />
    </RunHistoryPageLayout>
  );
});

SkillRunHistoryView.displayName = 'SkillRunHistoryView';

export default SkillRunHistoryView;
