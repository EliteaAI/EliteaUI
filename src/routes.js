import { DEV, VITE_BASE_URI } from '@/common/constants';

// The one value the Schedules pages hang from: a move of the list moves the create and edit pages too
const SCHEDULES = '/settings/schedules';
const WEBHOOKS = '/settings/webhooks';

const RouteDefinitions = {
  // ExampleShowcase: '/examples/showcase',

  Chat: '/chat',
  ChatConversation: '/chat/:conversationId',

  Applications: '/agents',
  ApplicationsWithTab: '/agents/:tab',
  AgentsDiscover: '/agents/discover',
  CreateApplication: '/agents/create',
  ApplicationsDetail: '/agents/:tab/:agentId',
  ApplicationsRunHistory: '/agents/:tab/:agentId/history',
  ApplicationsRun: '/agents/:tab/:agentId/history/:runId',
  ApplicationsRunAnalytics: '/agents/:tab/:agentId/history/analytics',
  ApplicationsEvaluate: '/agents/:tab/:agentId/evaluate',
  ApplicationsEvaluateSuite: '/agents/:tab/:agentId/evaluate/:suiteId',
  ApplicationsEvaluateDatasets: '/agents/:tab/:agentId/evaluate/datasets',
  ApplicationsEvaluateDimensions: '/agents/:tab/:agentId/evaluate/dimensions',
  ApplicationsEvaluateHistory: '/agents/:tab/:agentId/evaluate/history',
  ApplicationsEvaluateHistoryAnalytics: '/agents/:tab/:agentId/evaluate/history/analytics',
  ApplicationsCreateSchedule: '/agents/:tab/:agentId/schedules/create',
  ApplicationsScheduleDetail: '/agents/:tab/:agentId/schedules/:scheduleId',
  ApplicationsCreateWebhook: '/agents/:tab/:agentId/webhooks/create',
  ApplicationsWebhookDetail: '/agents/:tab/:agentId/webhooks/:scheduleId',

  Skills: '/skills',
  SkillsWithTab: '/skills/:tab',
  SkillsDiscover: '/skills/discover',
  CreateSkill: '/skills/create',
  SkillsDetail: '/skills/:tab/:skillId',
  SkillRunHistory: '/skills/:tab/:skillId/history',
  SkillRun: '/skills/:tab/:skillId/history/:runId',
  SkillsRunAnalytics: '/skills/:tab/:skillId/history/analytics',
  CatalogSkill: '/skills/catalog/:skillId',
  CatalogSkillRunHistory: '/skills/catalog/:skillId/history',
  CatalogSkillRun: '/skills/catalog/:skillId/history/:runId',
  CatalogSkillRunAnalytics: '/skills/catalog/:skillId/history/analytics',

  Pipelines: '/pipelines',
  PipelinesWithTab: '/pipelines/:tab',
  CreatePipeline: '/pipelines/create',
  PipelineDetail: '/pipelines/:tab/:agentId',
  PipelineRunHistory: '/pipelines/:tab/:agentId/history',
  PipelineRun: '/pipelines/:tab/:agentId/history/:runId',
  PipelineRunAnalytics: '/pipelines/:tab/:agentId/history/analytics',
  PipelineEvaluate: '/pipelines/:tab/:agentId/evaluate',
  PipelineEvaluateSuite: '/pipelines/:tab/:agentId/evaluate/:suiteId',
  PipelineEvaluateDatasets: '/pipelines/:tab/:agentId/evaluate/datasets',
  PipelineEvaluateDimensions: '/pipelines/:tab/:agentId/evaluate/dimensions',
  PipelineEvaluateHistory: '/pipelines/:tab/:agentId/evaluate/history',
  PipelineEvaluateHistoryAnalytics: '/pipelines/:tab/:agentId/evaluate/history/analytics',
  PipelineCreateSchedule: '/pipelines/:tab/:agentId/schedules/create',
  PipelineScheduleDetail: '/pipelines/:tab/:agentId/schedules/:scheduleId',
  PipelineCreateWebhook: '/pipelines/:tab/:agentId/webhooks/create',
  PipelineWebhookDetail: '/pipelines/:tab/:agentId/webhooks/:scheduleId',
  Schedules: SCHEDULES,
  CreateSchedule: `${SCHEDULES}/create`,
  ScheduleDetail: `${SCHEDULES}/:scheduleId`,
  Webhooks: WEBHOOKS,
  CreateWebhook: `${WEBHOOKS}/create`,
  WebhookDetail: `${WEBHOOKS}/:scheduleId`,

  Credentials: '/credentials',
  CredentialsWithTab: '/credentials/:tab',
  CreateCredentialFromMain: '/credentials/create-credential',
  CreateCredentialTypeFromMain: '/credentials/create-credential/:credentialType',
  EditCredentialFromMain: '/credentials/:tab/:credential_uid',

  Toolkits: '/toolkits',
  ToolkitsWithTab: '/toolkits/:tab',
  CreateToolkit: '/toolkits/create',
  CreateToolkitType: '/toolkits/create/:toolkitType',
  ToolkitDetail: '/toolkits/:tab/:toolkitId',
  ToolkitRunHistory: '/toolkits/:tab/:toolkitId/history',
  ToolkitRun: '/toolkits/:tab/:toolkitId/history/:runId',
  ToolkitTest: '/toolkits/:tab/:toolkitId/test',
  ToolkitIndexNew: '/toolkits/:tab/:toolkitId/create-index',
  ToolkitIndex: '/toolkits/:tab/:toolkitId/index/:indexName',
  ToolkitIndexHistory: '/toolkits/:tab/:toolkitId/index/:indexName/history',
  ToolkitIndexSearch: '/toolkits/:tab/:toolkitId/index/:indexName/search',
  ToolkitIndexCreateSchedule: '/toolkits/:tab/:toolkitId/index/:indexName/schedules/create',
  ToolkitIndexScheduleDetail: '/toolkits/:tab/:toolkitId/index/:indexName/schedules/:scheduleId',

  Apps: '/apps',
  AppsApplications: '/apps/all',
  AppsCatalog: '/apps/discover',
  AppsWithTab: '/apps/:tab',
  CreateApp: '/apps/create',
  CreateAppType: '/apps/create/:appType',
  AppDetail: '/apps/:tab/:appId',

  MCPs: '/mcps',
  MCPsWithTab: '/mcps/:tab',
  CreateMCP: '/mcps/create',
  CreateMCPType: '/mcps/create/:mcpType',
  MCPDetail: '/mcps/:tab/:mcpId',
  MCPRunHistory: '/mcps/:tab/:mcpId/history',
  MCPRun: '/mcps/:tab/:mcpId/history/:runId',
  MCPTest: '/mcps/:tab/:mcpId/test',

  UserPublic: '/user-public',
  UserPublicWithTab: '/user-public/:tab',
  UserPublicApplicationDetail: '/user-public/agents/:agentId',
  UserPublicPipelineDetail: '/user-public/pipelines/:agentId',
  UserPublicToolkitDetail: '/user-public/toolkits/:toolkitId',
  UserPublicMCPDetail: '/user-public/mcps/:mcpId',
  UserPublicAppDetail: '/user-public/apps/:appId',

  Settings: '/settings',
  SettingsWithTab: '/settings/:tab',
  SettingsProjectGeneral: '/settings/project-general',
  SettingsComplexity: '/settings/complexity',
  SettingsComplexityDetail: '/settings/complexity/:entityProjectId/:entityId',
  Monitoring: '/settings/monitoring',
  SettingsDiscoverability: '/settings/discoverability',
  CreateConfiguration: '/settings/create-ai-provider',
  CreateConfigurationWithType: '/settings/create-ai-provider/:credentialType',
  CreatePersonalToken: '/settings/create-personal-token',
  EditConfiguration: '/settings/edit-ai-provider/:uid',
  ProjectContext: '/settings/project-context',
  ProjectContextEdit: '/settings/project-context/edit',
  Artifacts: '/artifacts',
  CreateBucket: '/artifacts/create-bucket',
  EditBucket: '/artifacts/edit-bucket',

  McpAuthPage: '/mcp-auth-callback',
  AuthCallbackPage: '/auth-callback',
  SharedConversation: '/shared/chat/:token',

  Onboarding: '/onboarding',
  HelpCenter: '/help-center',
  EliteaCatalog: '/elitea-catalog',
  // Legacy path kept as a redirect source to EliteaCatalog.
  AgentHub: '/agents-hub',
};

export const BLOCK_NAV_PATTERNS = [
  RouteDefinitions.CreateApplication,
  RouteDefinitions.ApplicationsDetail,
  `${RouteDefinitions.ApplicationsDetail}/:versionId`,
  RouteDefinitions.ApplicationsEvaluateSuite,
  RouteDefinitions.CreateSkill,
  RouteDefinitions.SkillsDetail,
  `${RouteDefinitions.SkillsDetail}/:versionId`,
  RouteDefinitions.UserPublicApplicationDetail,
  RouteDefinitions.CreatePersonalToken,
  RouteDefinitions.CreateConfiguration,
  RouteDefinitions.CreateConfigurationWithType,
  RouteDefinitions.EditConfiguration,
  RouteDefinitions.PipelineDetail,
  `${RouteDefinitions.PipelineDetail}/:versionId`,
  RouteDefinitions.PipelineEvaluateSuite,
  RouteDefinitions.CreatePipeline,
  RouteDefinitions.CreateSchedule,
  RouteDefinitions.ScheduleDetail,
  RouteDefinitions.ApplicationsCreateSchedule,
  RouteDefinitions.ApplicationsScheduleDetail,
  RouteDefinitions.PipelineCreateSchedule,
  RouteDefinitions.PipelineScheduleDetail,
  RouteDefinitions.ToolkitIndexCreateSchedule,
  RouteDefinitions.ToolkitIndexScheduleDetail,
  RouteDefinitions.CreateWebhook,
  RouteDefinitions.WebhookDetail,
  RouteDefinitions.ApplicationsCreateWebhook,
  RouteDefinitions.ApplicationsWebhookDetail,
  RouteDefinitions.PipelineCreateWebhook,
  RouteDefinitions.PipelineWebhookDetail,
  RouteDefinitions.CreateToolkitType,
  RouteDefinitions.ToolkitDetail,
  RouteDefinitions.ToolkitIndex,
  RouteDefinitions.CreateMCP,
  RouteDefinitions.CreateMCPType,
  RouteDefinitions.MCPDetail,
  RouteDefinitions.CreateCredentialFromMain,
  RouteDefinitions.CreateCredentialTypeFromMain,
  RouteDefinitions.EditCredentialFromMain,
  RouteDefinitions.Chat,
  RouteDefinitions.ChatConversation,
  RouteDefinitions.ProjectContextEdit,
  RouteDefinitions.SettingsProjectGeneral,
];

/**
 * Check if a path should block navigation with unsaved changes.
 * Accepts either a route pattern (e.g. '/chat/:conversationId')
 * or an actual pathname (e.g. '/chat/abc-123').
 */
export const shouldBlockNavWithUnsavedChanges = path => {
  // Direct pattern match (used during route definition)
  if (BLOCK_NAV_PATTERNS.includes(path)) {
    return true;
  }
  return false;
};

export const PathSessionMap = {
  [RouteDefinitions.Chat]: 'Chats',
  // [RouteDefinitions.Profile]: 'Profile',
  [RouteDefinitions.Settings]: 'Settings',
  [RouteDefinitions.CreatePersonalToken]: 'New personal token',
  [RouteDefinitions.CreateCredentialFromMain]: 'New Credential',
  [RouteDefinitions.Applications]: 'Agents',
  [RouteDefinitions.Skills]: 'Skills',
  [RouteDefinitions.Pipelines]: 'Pipelines',
  [RouteDefinitions.Schedules]: 'Schedules',
  [RouteDefinitions.Webhooks]: 'Webhooks',
  [RouteDefinitions.Toolkits]: 'Toolkits & Indexes',
  [RouteDefinitions.Apps]: 'Apps',
  [RouteDefinitions.Credentials]: 'Credentials',
  [RouteDefinitions.HelpCenter]: 'Help Center',
};

export const getBasename = () => {
  return DEV ? '' : VITE_BASE_URI;
};

export default RouteDefinitions;
