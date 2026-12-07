export const serializeRunHistory = conversation => {
  if (!conversation) return null;

  return {
    id: conversation.id,
    uuid: conversation.uuid ?? null,
    created_at: conversation.run_started_at ?? conversation.created_at,
    updated_at: conversation.updated_at,
    name: conversation.name,
    duration: conversation.duration,
    version_id:
      conversation.skill_version_id ??
      conversation.meta?.single_participant?.entity_settings?.version_id ??
      null,
    is_chat_run: conversation.is_chat_run === true,
    index_name: conversation.meta?.index_name ?? null,
    operation_type: conversation.meta?.operation_type ?? null,
    execution_type: conversation.execution_type ?? null,
    // The caller of an API or MCP run, who decides it while it waits
    author_id: conversation.author_id ?? null,
    schedule_run: conversation.schedule_run ?? null,
    run_status: conversation.run_status ?? null,
    run_stop_reason:
      (conversation.schedule_run?.status ?? conversation.run_status) === 'failed' &&
      conversation.message_groups_count === 0 &&
      conversation.meta?.run_history_status === 'failed'
        ? 'Stopped without a final answer'
        : null,
    tool_names: conversation.tool_names ?? [],
  };
};

const serializeRunHistoryList = history => {
  if (!Array.isArray(history)) return [];

  return history.map(serializeRunHistory).filter(Boolean);
};

export const serializeRunHistoryListResponse = (response, isLoadMore) => {
  if (!response) return { rows: [], total: 0, isLoadMore };

  if (Array.isArray(response)) {
    return {
      rows: serializeRunHistoryList(response),
      total: response.length,
      isLoadMore,
    };
  }

  return {
    rows: serializeRunHistoryList(response.rows || response.conversations || []),
    total: response.total || 0,
    hasMore: response.has_more ?? false,
    complexityTruncated: response.complexity_truncated === true,
    nextPage: response.next_page || null,
    isLoadMore,
  };
};
