export const HINT = {
  aRuns:
    'Agent and Pipeline runs. Each initial run and every continuation after an interrupt is counted as a separate run.',
  aUses:
    'Runs: the agent or pipeline ran by itself, from its page, as a chat participant, through the API or MCP, by a schedule or webhook; each continuation after an interrupt counts as one more. In agents & chats: another agent or pipeline called it as a tool; calls from a chat where it is not a participant will be counted here too.',
  aHow: 'How each use began: its own runs by where they were started, then the agents and pipelines that called it as a tool. The rows add up to All on the Uses tile. Tokens and spent of a call by another agent are counted in that agent.',
  aFail: 'Runs that ended with a detected error, out of all runs.',
  aSpend:
    'Estimated USD cost, or tokens, of the model calls made by agents and pipelines. Agents used inside chats are counted here and in Chats: do not add the two.',
  cChats:
    'Chats with at least one AI response. Responses: AI replies in chats; regenerating or continuing a reply counts as one more.',
  cFail: 'Responses in which at least one model or tool call failed.',
  sUses:
    'Runs: the skill answered by itself, from its Run panel, as a chat participant or through the API or MCP. In agents & chats: it was loaded or mentioned inside an agent or chat.',
  sFail:
    'Runs that ended with an error. Uses in agents and chats are part of that agent’s or chat’s run and are not counted here.',
  sSpend:
    'Estimated USD cost, or tokens, of runs. Uses in agents and chats add no cost here: it is on the agent or chat.',
  tCalls: 'Tool executions, including sub-agents and sub-pipelines called by agents or pipelines.',
  tFail: 'Tool calls that ended with an error.',
  tTime: 'Average time of one call. Tools slower than 20 seconds are marked in the table.',
  tAg: 'Most tools cost nothing. Rows with the agent or pipeline icon are agents and pipelines that another agent called as a tool: unlike other tools, they use tokens and cost money. Their details are in Agents & Pipelines.',
  pCalls:
    'Model calls users started by hand (Chat, API, MCP). Scheduled, webhook and index runs are in Overview and Costs.',
  pFail: 'Failed model and tool calls, out of all model and tool calls users started by hand.',
  pSpend:
    'Estimated USD cost, or tokens, of the calls this user started by hand. Their scheduled and webhook runs are in Costs.',
  parts:
    'Tokens and estimated USD cost by part of the model calls. Token parts are counted as the provider reports them and may not add up to the total.',
  hLlm: "Share of model calls that ended with an error, counted over calls made from users' accounts, their scheduled runs included. Calls under the system account (index runs) are not in this number.",
  hTool: 'Tool calls that ended with an error.',
  hApi: 'Requests of the interface and of outside systems to the platform that ended with an error.',
};

export const USE_BUTTONS = [
  { value: 'all', label: 'All' },
  { value: 'own', label: 'Runs' },
  { value: 'ins', label: 'In agents', hint: 'In agents & chats' },
];
export const SPENT_BUTTONS = [
  { value: 'cost', label: 'Spent' },
  { value: 'tok', label: 'Tokens' },
];
// What the table of a tab shows, said on hover of each button
export const SET_BUTTONS = [
  { value: 'usage', label: 'Usage', tooltip: 'Runs, failures, time and users' },
  { value: 'cost', label: 'Spent', tooltip: 'Spent, split into input, output, cache read and cache write' },
  { value: 'tok', label: 'Tokens', tooltip: 'Tokens, split into input, output, cache read and cache write' },
];
export const FAILURE_COLOR = '#e5675f';
export const NO_AI_COLOR = '#7d6a52';
