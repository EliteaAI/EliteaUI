export const DEV = 'https://dev.elitea.ai/app/406';

export const TYPE_LABELS = {
  agent: 'Agent',
  pipeline: 'Pipeline',
  model: 'Model',
  skill: 'Skill',
  tool: 'Tool',
};

export const LIST_TITLES = {
  agents: 'Agents & Pipelines',
  skills: 'Skills',
  tools: 'Tools',
  chats: 'Chats',
  people: 'Users',
};

export const EXPORT_NAMES = {
  agents: 'Agent or Pipeline',
  chats: 'Chat',
  skills: 'Skill',
  tools: 'Tool',
  people: 'User',
};

export const CHAT_MEASURES = [
  { value: 'resp', label: 'Responses' },
  { value: 'cost', label: 'Spent' },
  { value: 'tok', label: 'Tokens' },
];

export const USER_MEASURES = [
  { value: '0', label: 'Model calls' },
  { value: '1', label: 'Tool calls' },
  { value: '2', label: 'Agent runs' },
];
