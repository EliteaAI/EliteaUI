import { PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants';

/**
 * View mode for opening an entity linked from another entity (agent, pipeline, toolkit, MCP or skill).
 *
 * View mode says where the linked entity lives, not what the user may do with it. Public mode loads an agent
 * or pipeline from the public project, where a linked entity of the user's own project does not exist (page
 * not found). So only the public project, or a parent page that was itself opened in public mode, is public.
 * A viewer without the update permission still gets a read-only page in owner mode, because editing is gated
 * on that permission.
 *
 * @param {Object} params
 * @param {number | string} [params.projectId] - project the linked entity lives in
 * @param {string} [params.parentViewMode] - `viewMode` the parent page was opened with (raw URL param)
 * @returns {string} `ViewMode.Public` or `ViewMode.Owner`
 */
export const getLinkedEntityViewMode = ({ projectId, parentViewMode } = {}) =>
  parentViewMode === ViewMode.Public || Number(projectId) === PUBLIC_PROJECT_ID
    ? ViewMode.Public
    : ViewMode.Owner;
