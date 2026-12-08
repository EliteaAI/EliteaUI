import RouteDefinitions, { PathSessionMap } from '@/routes';

// The page of one run: its own date names the crumb, passed in by the page (`currentLabel`)
const runCrumb = parent => ({ parent, fallbackLabel: 'Run' });

/**
 * Breadcrumb trail declarations keyed by route pattern — a page joins the trail by adding one entry here.
 * `fallbackLabel` applies only while its crumb is the current one; an ancestor whose label cannot be
 * resolved yet is hidden together with its separator, preserving how the per-page breadcrumbs behaved.
 */
export const BREADCRUMB_REGISTRY = {
  [RouteDefinitions.AppsApplications]: { label: 'Applications' },
  [RouteDefinitions.AppDetail]: {
    parent: RouteDefinitions.AppsApplications,
    entityName: true,
    fallbackLabel: 'Application',
    testId: 'app-detail-title',
  },
  [RouteDefinitions.ToolkitsWithTab]: { label: PathSessionMap[RouteDefinitions.Toolkits] },
  [RouteDefinitions.MCPsWithTab]: { label: 'MCPs' },

  [RouteDefinitions.ToolkitDetail]: {
    parent: RouteDefinitions.ToolkitsWithTab,
    entityName: true,
    fallbackLabel: 'Edit Toolkit',
    testId: 'toolkit-detail-title',
  },
  [RouteDefinitions.ToolkitRunHistory]: {
    parent: RouteDefinitions.ToolkitDetail,
    label: 'Run History',
  },
  [RouteDefinitions.ToolkitRun]: runCrumb(RouteDefinitions.ToolkitRunHistory),
  [RouteDefinitions.ToolkitTest]: {
    parent: RouteDefinitions.ToolkitDetail,
    label: 'Test Toolkit',
  },
  [RouteDefinitions.ToolkitIndexNew]: {
    parent: RouteDefinitions.ToolkitDetail,
    label: 'New Index',
  },
  [RouteDefinitions.ToolkitIndex]: {
    parent: RouteDefinitions.ToolkitDetail,
    getLabel: params => params.indexName ?? '',
    fallbackLabel: 'Index',
  },
  [RouteDefinitions.ToolkitIndexHistory]: {
    parent: RouteDefinitions.ToolkitIndex,
    label: 'History',
  },
  [RouteDefinitions.ToolkitIndexSearch]: {
    parent: RouteDefinitions.ToolkitIndex,
    label: 'Search',
  },
  [RouteDefinitions.ToolkitIndexCreateSchedule]: {
    parent: RouteDefinitions.ToolkitIndex,
    label: 'Add Schedule',
  },
  [RouteDefinitions.ToolkitIndexScheduleDetail]: {
    parent: RouteDefinitions.ToolkitIndex,
    label: 'Edit Schedule',
  },

  [RouteDefinitions.MCPDetail]: {
    parent: RouteDefinitions.MCPsWithTab,
    entityName: true,
    fallbackLabel: 'Edit MCP',
    testId: 'toolkit-detail-title',
  },
  [RouteDefinitions.MCPRunHistory]: {
    parent: RouteDefinitions.MCPDetail,
    label: 'Run History',
  },
  [RouteDefinitions.MCPRun]: runCrumb(RouteDefinitions.MCPRunHistory),
  [RouteDefinitions.MCPTest]: {
    parent: RouteDefinitions.MCPDetail,
    label: 'Test MCP',
  },
  [RouteDefinitions.ApplicationsWithTab]: { label: PathSessionMap[RouteDefinitions.Applications] },
  [RouteDefinitions.CreateApplication]: { parent: RouteDefinitions.ApplicationsWithTab, label: 'New Agent' },
  [RouteDefinitions.ApplicationsDetail]: {
    parent: RouteDefinitions.ApplicationsWithTab,
    entityName: true,
    fallbackLabel: 'Edit Agent',
    testId: 'agent-detail-title',
  },
  [RouteDefinitions.ApplicationsRunHistory]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'Run History',
  },
  [RouteDefinitions.ApplicationsRun]: runCrumb(RouteDefinitions.ApplicationsRunHistory),
  [RouteDefinitions.ApplicationsRunAnalytics]: {
    parent: RouteDefinitions.ApplicationsRunHistory,
    label: 'Analytics',
  },
  [RouteDefinitions.ApplicationsEvaluate]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'Evaluation',
  },
  [RouteDefinitions.ApplicationsEvaluateSuite]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'Evaluation',
  },
  [RouteDefinitions.ApplicationsEvaluateDatasets]: {
    parent: RouteDefinitions.ApplicationsEvaluate,
    label: 'Manage Datasets',
  },
  [RouteDefinitions.ApplicationsEvaluateDimensions]: {
    parent: RouteDefinitions.ApplicationsEvaluate,
    label: 'Manage Dimensions',
  },
  [RouteDefinitions.ApplicationsEvaluateHistory]: {
    parent: RouteDefinitions.ApplicationsEvaluate,
    label: 'Results History',
  },
  [RouteDefinitions.ApplicationsEvaluateHistoryAnalytics]: {
    parent: RouteDefinitions.ApplicationsEvaluateHistory,
    label: 'Analytics',
  },
  [RouteDefinitions.ApplicationsCreateSchedule]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'New Schedule',
  },
  [RouteDefinitions.ApplicationsScheduleDetail]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'Edit Schedule',
  },
  [RouteDefinitions.ApplicationsCreateWebhook]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'New Webhook',
  },
  [RouteDefinitions.ApplicationsWebhookDetail]: {
    parent: RouteDefinitions.ApplicationsDetail,
    label: 'Edit Webhook',
  },

  [RouteDefinitions.SkillsWithTab]: { label: PathSessionMap[RouteDefinitions.Skills] },
  [RouteDefinitions.CreateSkill]: { parent: RouteDefinitions.SkillsWithTab, label: 'New Skill' },
  [RouteDefinitions.SkillsDetail]: {
    parent: RouteDefinitions.SkillsWithTab,
    entityName: true,
    fallbackLabel: 'Edit Skill',
    testId: 'skill-detail-title',
  },
  [RouteDefinitions.SkillRunHistory]: {
    parent: RouteDefinitions.SkillsDetail,
    label: 'Run History',
  },
  [RouteDefinitions.SkillRun]: runCrumb(RouteDefinitions.SkillRunHistory),
  [RouteDefinitions.SkillsRunAnalytics]: {
    parent: RouteDefinitions.SkillRunHistory,
    label: 'Analytics',
  },
  // The Catalog became Skills' Discover tab
  [RouteDefinitions.SkillsDiscover]: { label: PathSessionMap[RouteDefinitions.Skills] },
  [RouteDefinitions.CatalogSkill]: {
    parent: RouteDefinitions.SkillsDiscover,
    entityName: true,
    fallbackLabel: 'Skill',
  },
  [RouteDefinitions.CatalogSkillRunHistory]: {
    parent: RouteDefinitions.CatalogSkill,
    label: 'Run History',
  },
  [RouteDefinitions.CatalogSkillRun]: runCrumb(RouteDefinitions.CatalogSkillRunHistory),
  [RouteDefinitions.CatalogSkillRunAnalytics]: {
    parent: RouteDefinitions.CatalogSkillRunHistory,
    label: 'Analytics',
  },

  [RouteDefinitions.PipelinesWithTab]: { label: PathSessionMap[RouteDefinitions.Pipelines] },
  [RouteDefinitions.CreatePipeline]: { parent: RouteDefinitions.PipelinesWithTab, label: 'New Pipeline' },
  [RouteDefinitions.PipelineDetail]: {
    parent: RouteDefinitions.PipelinesWithTab,
    entityName: true,
    fallbackLabel: 'Edit Pipeline',
    testId: 'pipeline-detail-title',
  },
  [RouteDefinitions.PipelineRunHistory]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'Run History',
  },
  [RouteDefinitions.PipelineRun]: runCrumb(RouteDefinitions.PipelineRunHistory),
  [RouteDefinitions.PipelineRunAnalytics]: {
    parent: RouteDefinitions.PipelineRunHistory,
    label: 'Analytics',
  },
  [RouteDefinitions.PipelineEvaluate]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'Evaluation',
  },
  [RouteDefinitions.PipelineEvaluateSuite]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'Evaluation',
  },
  [RouteDefinitions.PipelineEvaluateDatasets]: {
    parent: RouteDefinitions.PipelineEvaluate,
    label: 'Manage Datasets',
  },
  [RouteDefinitions.PipelineEvaluateDimensions]: {
    parent: RouteDefinitions.PipelineEvaluate,
    label: 'Manage Dimensions',
  },
  [RouteDefinitions.PipelineEvaluateHistory]: {
    parent: RouteDefinitions.PipelineEvaluate,
    label: 'Results History',
  },
  [RouteDefinitions.PipelineEvaluateHistoryAnalytics]: {
    parent: RouteDefinitions.PipelineEvaluateHistory,
    label: 'Analytics',
  },
  [RouteDefinitions.PipelineCreateSchedule]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'New Schedule',
  },
  [RouteDefinitions.PipelineScheduleDetail]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'Edit Schedule',
  },
  [RouteDefinitions.PipelineCreateWebhook]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'New Webhook',
  },
  [RouteDefinitions.PipelineWebhookDetail]: {
    parent: RouteDefinitions.PipelineDetail,
    label: 'Edit Webhook',
  },

  [RouteDefinitions.Schedules]: { label: PathSessionMap[RouteDefinitions.Schedules] },
  [RouteDefinitions.Monitoring]: { label: PathSessionMap[RouteDefinitions.Monitoring] },
  [RouteDefinitions.CreateSchedule]: { parent: RouteDefinitions.Schedules, label: 'New schedule' },
  [RouteDefinitions.ScheduleDetail]: {
    parent: RouteDefinitions.Schedules,
    entityName: true,
    fallbackLabel: 'Edit schedule',
  },
  [RouteDefinitions.Webhooks]: { label: PathSessionMap[RouteDefinitions.Webhooks] },
  [RouteDefinitions.CreateWebhook]: { parent: RouteDefinitions.Webhooks, label: 'New webhook' },
  [RouteDefinitions.WebhookDetail]: {
    parent: RouteDefinitions.Webhooks,
    entityName: true,
    fallbackLabel: 'Edit webhook',
  },
};
