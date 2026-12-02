import { memo } from 'react';

import { useParams } from 'react-router-dom';

import {
  RunHistoryChat,
  RunHistoryRunView,
  toExecutionTypeRow,
  useRunAnalyticsLink,
  useRunPage,
} from '@/[fsd]/entities/run-history';
import { ChatMessageList } from '@/[fsd]/features/chat';
import { useRunHistoryDecision } from '@/[fsd]/features/schedule';
import { ToolkitsHelpers } from '@/[fsd]/features/toolkits';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { RunHistoryPageLayout, useRunRestore } from '@/[fsd]/widgets/run-history-page';
import RouteDefinitions from '@/routes';

const { ParticipantEntityTypes } = ParticipantEntityConstants;

const AgentRun = memo(props => {
  const { isPipeline = false } = props;
  const { agentId } = useParams();
  const source = isPipeline ? ParticipantEntityTypes.Pipeline : ParticipantEntityTypes.Agent;

  const handleRestoreConversation = useRunRestore({
    detailRoute: isPipeline ? RouteDefinitions.PipelineDetail : RouteDefinitions.ApplicationsDetail,
  });
  const handleOpenAnalytics = useRunAnalyticsLink({
    analyticsRoute: isPipeline
      ? RouteDefinitions.PipelineRunAnalytics
      : RouteDefinitions.ApplicationsRunAnalytics,
  });

  const { conversationId, row, currentLabel, runViewProps } = useRunPage({
    entity: { source, entityId: agentId },
    decorateRow: toExecutionTypeRow,
  });
  // The open row decides who may approve its waiting run
  const { onHitlResume, hitlNote } = useRunHistoryDecision({ row });

  return (
    <RunHistoryPageLayout currentLabel={currentLabel}>
      <RunHistoryRunView
        {...runViewProps}
        source={source}
        handleRestoreConversation={handleRestoreConversation}
        handleOpenAnalytics={handleOpenAnalytics}
        detail={
          <RunHistoryChat
            selectedHistoryItem={conversationId}
            ChatMessageListComponent={ChatMessageList}
            prettifyConversation={ToolkitsHelpers.prettifyToolkitConversation}
            onHitlResume={onHitlResume}
            hitlNote={hitlNote}
          />
        }
      />
    </RunHistoryPageLayout>
  );
});

AgentRun.displayName = 'AgentRun';

export default AgentRun;
