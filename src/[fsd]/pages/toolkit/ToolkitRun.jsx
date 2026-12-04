import { memo } from 'react';

import { useParams } from 'react-router-dom';

import { RunHistoryChat, RunHistoryRunView, useRunPage } from '@/[fsd]/entities/run-history';
import { ChatMessageList } from '@/[fsd]/features/chat';
import { useRunHistoryDecision } from '@/[fsd]/features/schedule';
import { ToolkitsHelpers } from '@/[fsd]/features/toolkits';
import { useToolkitIndexRuns, useToolkitRunDecorator } from '@/[fsd]/features/toolkits/indexes/lib/hooks';
import { IndexRunDetail } from '@/[fsd]/features/toolkits/indexes/ui';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { UntrustedMarkdownBoundary } from '@/[fsd]/shared/ui/markdown';
import { RunHistoryPageLayout } from '@/[fsd]/widgets/run-history-page';

const { ParticipantEntityTypes } = ParticipantEntityConstants;

const ToolkitRun = memo(() => {
  const { toolkitId, mcpId } = useParams();
  const entityId = mcpId ?? toolkitId;
  const isMCP = !!mcpId;
  const projectId = useSelectedProjectId();
  const source = isMCP ? ParticipantEntityTypes.MCP : ParticipantEntityTypes.Toolkit;

  // Scheduler-started runs create no conversation, so only the index query holds them
  const { indexRunRows, indexRunLookup, isIndexRunsLoading } = useToolkitIndexRuns({
    projectId,
    toolkitId: entityId,
    skip: isMCP,
  });
  const decorateRow = useToolkitRunDecorator({ isMCP, indexRunLookup, isIndexRunsLoading });

  const { conversationId, row, isConversation, currentLabel, runViewProps } = useRunPage({
    entity: { source, entityId },
    decorateRow,
    additionalRows: indexRunRows,
    additionalRowsLoading: isIndexRunsLoading,
  });
  const { onHitlResume, hitlNote } = useRunHistoryDecision({ row });

  const detail = row?.entry ? (
    <IndexRunDetail row={row} />
  ) : isConversation ? (
    <RunHistoryChat
      selectedHistoryItem={conversationId}
      prettifyChat
      ChatMessageListComponent={ChatMessageList}
      prettifyConversation={ToolkitsHelpers.prettifyToolkitConversation}
      onHitlResume={onHitlResume}
      hitlNote={hitlNote}
    />
  ) : null;

  return (
    <RunHistoryPageLayout currentLabel={currentLabel}>
      <UntrustedMarkdownBoundary>
        <RunHistoryRunView
          {...runViewProps}
          source={source}
          detail={detail}
        />
      </UntrustedMarkdownBoundary>
    </RunHistoryPageLayout>
  );
});

ToolkitRun.displayName = 'ToolkitRun';

export default ToolkitRun;
