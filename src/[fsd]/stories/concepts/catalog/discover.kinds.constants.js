// What differs between the agents and the skills on Discover; everything else is one code (ConceptDiscoverTab,
// ConceptDiscoverRow, ConceptDiscoverPanel). Skills, as the approved prototype: three sort orders with Top rated first;
// no «Works with»; in the row «added <date>» and, left of the rating, your agents that have the skill («In your
// agents») instead of the runs; the side card with Run and Add to Agent (ConceptSkillPanel).
import { AgentHubConstants } from '@/[fsd]/features/agent-hub/lib/constants';
import { SkillHubConstants } from '@/[fsd]/features/skill-hub/lib/constants';
import { ChatParticipantType } from '@/common/constants';

import ConceptAgentPanel from './ConceptAgentPanel';
import ConceptSkillPanel from './ConceptSkillPanel';
import { useAgentFavorite, useSkillFavorite } from './discover.favorites';
import { SKILL_SORT_OPTIONS, SORT_KEYS, SORT_OPTIONS, formatDate } from './discover.helpers';
import { agentRowNumbers, skillRowNumbers } from './discover.kinds';

export const AGENT_KIND = {
  noun: 'agent',
  entityType: ChatParticipantType.Applications,
  idParam: AgentHubConstants.AGENT_ID,
  newItemDaysSetting: 'agent_catalog_new_item_days',
  sortOptions: SORT_OPTIONS,
  defaultSort: SORT_KEYS.used,
  hasWorksWith: true,
  useFavorite: useAgentFavorite,
  Panel: ConceptAgentPanel,
  dateLine: (agent, sortKey) =>
    sortKey === SORT_KEYS.newest
      ? `added ${formatDate(agent.created_at)}`
      : `${agent.latest_version?.name || 'latest'} · updated ${formatDate(agent.latest_version?.published_at || agent.created_at)}`,
  rowNumbers: agentRowNumbers,
};

export const SKILL_KIND = {
  noun: 'skill',
  entityType: ChatParticipantType.Skills,
  idParam: SkillHubConstants.SKILL_ID,
  newItemDaysSetting: 'skill_catalog_new_item_days',
  sortOptions: SKILL_SORT_OPTIONS,
  defaultSort: SORT_KEYS.rated,
  hasWorksWith: false,
  useFavorite: useSkillFavorite,
  Panel: ConceptSkillPanel,
  // A skill's row has no version or update date: only the date it was added
  dateLine: skill => `added ${formatDate(skill.created_at)}`,
  // in_your_agents: the current project's agents that have the skill. Dev's agents_with_skill answers for one skill
  // only, so the list row needs it from the backend
  rowNumbers: skillRowNumbers,
};
