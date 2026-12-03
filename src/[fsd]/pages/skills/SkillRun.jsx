import { memo } from 'react';

import {
  RunHistoryChat,
  RunHistoryRunView,
  useRunAnalyticsLink,
  useRunPage,
} from '@/[fsd]/entities/run-history';
import { ChatMessageList } from '@/[fsd]/features/chat';
import { useRunHistoryDecision } from '@/[fsd]/features/schedule';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { RunHistoryPageLayout } from '@/[fsd]/widgets/run-history-page';
import { useSkillHistoryEntity, useSkillRunActions } from '@/[fsd]/widgets/skill-run-history';
import RouteDefinitions from '@/routes';

const { ParticipantEntityTypes } = ParticipantEntityConstants;

const SkillRun = memo(props => {
  const { isCatalogSkill = false } = props;

  const { skillId, skill, entityProjectId } = useSkillHistoryEntity({ isCatalogSkill });
  const { decorateRow, restoreConversation } = useSkillRunActions({ skillId, isCatalogSkill });
  const handleOpenAnalytics = useRunAnalyticsLink({
    analyticsRoute: isCatalogSkill
      ? RouteDefinitions.CatalogSkillRunAnalytics
      : RouteDefinitions.SkillsRunAnalytics,
  });

  const { conversationId, row, currentLabel, runViewProps } = useRunPage({
    entity: { source: ParticipantEntityTypes.Skill, entityId: skillId, entityProjectId },
    decorateRow,
  });
  const { onHitlResume, hitlNote } = useRunHistoryDecision({ row });

  return (
    <RunHistoryPageLayout
      entityName={skill?.name}
      currentLabel={currentLabel}
    >
      <RunHistoryRunView
        {...runViewProps}
        source={ParticipantEntityTypes.Skill}
        handleRestoreConversation={restoreConversation}
        handleOpenAnalytics={handleOpenAnalytics}
        detail={
          <RunHistoryChat
            selectedHistoryItem={conversationId}
            ChatMessageListComponent={ChatMessageList}
            onHitlResume={onHitlResume}
            hitlNote={hitlNote}
          />
        }
      />
    </RunHistoryPageLayout>
  );
});

SkillRun.displayName = 'SkillRun';

export default SkillRun;
