import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';
import { PERMISSIONS } from '@/common/constants';

import { ANALYTICS_TOUR_TARGETS } from './analyticsTourTargets.constants';
import { ANALYTICS_TOUR_ID } from './tourIds.constants';

const { ANALYTICS_TAB_IDS } = AnalyticsTabConstants;

export { ANALYTICS_TOUR_ID };

export const ANALYTICS_TOUR_COMPLETION = {
  keepExploring: [],
};

export const analyticsTourSteps = [
  {
    id: 'what-is-analytics',
    target: ANALYTICS_TOUR_TARGETS.page,
    placement: 'center',
    title: 'What is ELITEA Analytics?',
    content: `Analytics provides real-time visibility into how your team uses the platform — from AI model calls and tool executions to agent runs and user activity. All data is scoped to the currently selected project and is available to all project members.

Every tab follows one pattern: **the number with its change**, then **one chart**, then **the five largest rows** and a **Show all** link. The **ⓘ** next to a title explains how that number is counted.`,
  },
  {
    id: 'date-range-controls',
    target: ANALYTICS_TOUR_TARGETS.dateFilter,
    placement: 'bottom',
    title: 'Date Range and Compare',
    content: `All tabs share a single date filter that controls the data shown across the entire page.

- **Quick presets** — pick a ready range such as **Today** or the last 7, 30 or 90 days
- **Custom range** — set a precise **From / To** window for targeted analysis
- **Compare** — on by default; every change compares the range with the same number of days right before it. It is off when there is nothing before to compare with

Data is cached for up to 5 minutes.`,
  },
  {
    id: 'overview-tab',
    tabId: ANALYTICS_TAB_IDS.overview,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Overview Tab',
    content: `The Overview tab gives a project-wide summary for the selected period. Three tiles show the key numbers, each with a switch beside its label:

- **Spent** — everything, people only, or automations
- **Users** — who used AI, or who was active
- **Runs** — agent and pipeline runs, or skill runs

Under them: the **failed model calls** strip, a daily chart (Spent, Model calls or Active users), **Who drives the work**, **Automations** and **Models**. Click a user to open their card.`,
  },
  {
    id: 'costs-tab',
    tabId: ANALYTICS_TAB_IDS.costs,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Costs Tab',
    content: `The **Costs** tab breaks down LLM spend for the selected period. The **Spent / Tokens** switch changes every number and list from money to tokens — there is no separate Tokens tab.

A split bar shows what the total is made of, a chart shows the daily trend, and the lists rank the top spenders by model, agent & pipeline, user and more. Click **Show all** to open a full table.`,
  },
  {
    id: 'agents-tab',
    tabId: ANALYTICS_TAB_IDS.agents,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Agents & Pipelines Tab',
    content: `The **Agents & Pipelines** tab shows usage and reliability for each agent and pipeline. Three tiles give **Uses**, **Failed runs** and **Spent**, followed by a runs-per-day chart and a table of every agent and pipeline.

Switch the table between **Usage**, **Spent** and **Tokens**. Click a row to open its card: daily trend, tokens and cost by part, a Breakdown (models, tools, skills, users, versions, how it was started) and its runs. A run unfolds in place and opens its own page.`,
  },
  {
    id: 'skills-tab',
    tabId: ANALYTICS_TAB_IDS.skills,
    requiredPermission: PERMISSIONS.skills.list,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Skills Tab',
    content: `The **Skills** tab shows how skills are used in the project, in the same layout as Agents & Pipelines.

- **Runs** — a skill run on its own or as a chat participant; runs carry their own tokens and cost
- **In agents & chats** — the skill was used inside an agent or chat; these have no tokens or cost of their own, because they are part of that agent's or chat's calls

Click a skill to open its card with a daily trend, versions, models, users, triggers, the agents using it and its recent runs.`,
  },
  {
    id: 'tools-tab',
    tabId: ANALYTICS_TAB_IDS.tools,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Tools Tab',
    content: `The **Tools** tab shows which tools are called and how reliably: **Calls**, **Failed calls** and **Average time**, a calls-per-day chart and a table of every tool. Tools slower than 20 seconds are marked.

Click a tool to see who called it and which agents or pipelines used it.`,
  },
  {
    id: 'chats-tab',
    tabId: ANALYTICS_TAB_IDS.chats,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Chats Tab',
    content: `The **Chats** tab shows responses, tokens and estimated cost for conversations on the Chats page.

- A split bar shows who answered: a direct model, agents, pipelines or skills
- The table lists every chat; private chats show a lock and keep their name hidden from people who are not members
- Click a chat to open its card, with its responses and who answered each`,
  },
  {
    id: 'users-tab',
    tabId: ANALYTICS_TAB_IDS.users,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Users Tab',
    content: `The **Users** tab shows each person's activity, and it also holds what used to be the Activity tab: a chart of **active users** by **Day**, **Week** or **Month**, which you can narrow to one project role. The gap between the series shows how much of the active team is not yet using AI.

Click a user to open a card with their model calls, tool calls and agent runs, and the models, tools and agents they worked with.`,
  },
  {
    id: 'health-tab',
    tabId: ANALYTICS_TAB_IDS.health,
    target: ANALYTICS_TOUR_TARGETS.tabSection,
    placement: 'right',
    title: 'Health Tab',
    content: `The **Health** tab shows reliability for the selected period. Three tiles count failed model calls, failed tool calls and failed API requests.

**Failure rate by type** lists each kind of call with its failed share (hover for the count), calls and average time. **What fails most** ranks agents and tools by failures — switch it between **All**, **Agents** and **Tools**, and click a row to open its card.`,
  },
];
