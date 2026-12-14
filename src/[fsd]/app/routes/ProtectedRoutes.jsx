import { Suspense, memo, useCallback, useEffect, useMemo, useState } from 'react';

import ReactGA from 'react-ga4';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';

import CatalogRedirect from '@/[fsd]/app/routes/CatalogRedirect';
import IndexRoute from '@/[fsd]/app/routes/IndexRoute';
import IntegrationGuard from '@/[fsd]/app/routes/IntegrationGuard';
import LegacyCatalogRedirect from '@/[fsd]/app/routes/LegacyCatalogRedirect';
import PageTitleSetter from '@/[fsd]/app/routes/PageTitleSetter';
import ProtectedRoute from '@/[fsd]/app/routes/ProtectedRoute';
import RemountOnEntityChange from '@/[fsd]/app/routes/RemountOnEntityChange';
import SkillsGuard from '@/[fsd]/app/routes/SkillsGuard';
import { ChunkHelpers } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { SECTION_MODES } from '@/[fsd]/widgets/section-page/lib/constants';
import { useLazyPermissionListQuery, useLazyPublicPermissionListQuery } from '@/api/auth';
import { useLazyAuthorDetailsQuery } from '@/api/social.js';
import {
  CredentialsTabs,
  MISSING_ENVS,
  PERMISSIONS,
  PERSONAL_SPACE_PERIOD_FOR_NEW_USER,
  SkillsTabs,
  ToolkitsTabs,
} from '@/common/constants';
import RouteChangeResetSearch from '@/components/RouteChangeResetSearch';
import LoadingPage from '@/pages/LoadingPage';
import Page404 from '@/pages/Page404.jsx';
import RouteDefinitions from '@/routes';
import { actions as chatActions } from '@/slices/chat';

const AnalyticsContainer = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/analytics/AnalyticsContainer'),
);
const UsageContainer = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/usage/UsageContainer'),
);
const ComplexityContainer = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/complexity/ComplexityContainer'),
);
const DiscoverabilityContainer = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/discoverability/DiscoverabilityContainer'),
);
const ComplexityDetailContainer = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/complexity/ComplexityDetailContainer'),
);
const AppDetail = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/apps/AppDetail'));
const Apps = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/apps/Apps'));
const McpAuthPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/mcp'));
const SchedulesPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/schedules'));
const ScheduleDetailPage = ChunkHelpers.lazyWithRetry(() =>
  import('@/[fsd]/pages/schedules').then(module => ({ default: module.ScheduleDetailPage })),
);
const CreateSchedulePage = ChunkHelpers.lazyWithRetry(() =>
  import('@/[fsd]/pages/schedules').then(module => ({ default: module.CreateSchedulePage })),
);
const MonitoringPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/monitoring'));
const Resources = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/resources'));
const Settings = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings'));
const AIConfiguration = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/AIProviders'));
const CreatePersonalToken = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/settings/CreatePersonalToken'),
);
const EnvironmentSettings = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/settings/EnvironmentSettings'),
);
const TokensSettings = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/PersonalTokens'));
const Secrets = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/Secrets'));
const ProjectGovernance = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/settings/ProjectGovernance'),
);
const ProjectContext = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/ProjectContext'));
const ProjectContextEdit = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/settings/ProjectContextEdit'),
);
const ProjectGeneralPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/ProjectGeneral'));
const ServicePromptsPage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/settings/ServicePromptsPage'),
);
const Users = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/settings/Users'));
const AgentsPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/agent/AgentsPage'));
const CreateApplication = ChunkHelpers.lazyWithRetry(() => import('@/pages/Applications/CreateApplication'));
const EditApplication = ChunkHelpers.lazyWithRetry(() => import('@/pages/Applications/EditApplication.jsx'));
const AgentEvaluatePage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/agent-evaluate/AgentEvaluatePage'),
);
const AgentEvaluateDatasetsPage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/agent-evaluate/AgentEvaluateDatasetsPage'),
);
const AgentEvaluateDimensionsPage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/agent-evaluate/AgentEvaluateDimensionsPage'),
);
const AgentEvaluateHistoryPage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/agent-evaluate/AgentEvaluateHistoryPage'),
);
const AgentEvaluateHistoryAnalyticsPage = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/agent-evaluate/AgentEvaluateHistoryAnalyticsPage'),
);
const Skills = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/Skills'));
const CreateSkill = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/CreateSkill'));
const EditSkill = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/EditSkill'));
const SkillRunHistory = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/SkillRunHistory'));
const SkillRun = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/SkillRun'));
const SkillRunAnalytics = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/skills/SkillRunAnalytics'));
const CatalogSkillRedirect = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/skills/CatalogSkillRedirect'),
);
const Artifacts = ChunkHelpers.lazyWithRetry(() => import('@/pages/Artifacts/Artifacts'));
const CreateBucket = ChunkHelpers.lazyWithRetry(() => import('@/pages/Artifacts/CreateBucket'));
const CreateCredentialFromMain = ChunkHelpers.lazyWithRetry(
  () => import('@/pages/Credentials/CreateCredential'),
);
const CredentialsPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/credentials/CredentialsPage'));
const EditCredentialFromMain = ChunkHelpers.lazyWithRetry(() => import('@/pages/Credentials/EditCredential'));
const ChatWrapper = ChunkHelpers.lazyWithRetry(() => import('@/pages/NewChat/index'));
const NotificationCenter = ChunkHelpers.lazyWithRetry(
  () => import('@/pages/NotificationCenter/NotificationCenter'),
);
const Onboarding = ChunkHelpers.lazyWithRetry(() => import('@/pages/Onboarding/Onboarding'));
const CreatePipeline = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/pipeline/CreatePipelinePage'));
const EditPipeline = ChunkHelpers.lazyWithRetry(() => import('@/pages/Pipelines/EditPipeline'));
const PipelinesPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/pipeline/PipelinesPage'));
const ProjectSwitcher = ChunkHelpers.lazyWithRetry(() => import('@/pages/ProjectSwitcher.jsx'));
const CreateToolkit = ChunkHelpers.lazyWithRetry(() => import('@/pages/Toolkits/CreateToolkit'));
const EditToolkit = ChunkHelpers.lazyWithRetry(() => import('@/pages/Toolkits/EditToolkit'));
const ToolkitsPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/toolkit/ToolkitsPage'));
const AgentRunHistory = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/agent/AgentRunHistory'));
const AgentRun = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/agent/AgentRun'));
const AgentRunAnalytics = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/agent/AgentRunAnalytics'));
const PipelineRunAnalytics = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/pipeline/PipelineRunAnalytics'),
);
const PipelineRunHistory = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/pages/pipeline/PipelineRunHistory'),
);
const ToolkitRunHistory = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/toolkit/ToolkitRunHistory'));
const ToolkitRun = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/toolkit/ToolkitRun'));
const ToolkitTest = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/toolkit/ToolkitTest'));
const CreateIndex = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/indexes/CreateIndex'));
const RunIndex = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/indexes/RunIndex'));
const IndexHistoryPage = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/indexes/IndexHistoryPage'));
const IndexSearch = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/pages/indexes/IndexSearch'));
const UserPublic = ChunkHelpers.lazyWithRetry(() => import('@/pages/UserPublic/UserPublic'));
const Profile = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/features/settings/ui/profile/Profile'));
const Preferences = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/preference/Preferences'),
);
const AIPersonality = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/settings/ui/ai-personality/AIPersonality'),
);
const Memory = ChunkHelpers.lazyWithRetry(() => import('@/[fsd]/features/settings/ui/memory/Memory'));

let userInfoTimer = undefined;

const ProtectedRoutes = memo(() => {
  const location = useLocation();
  const dispatch = useDispatch();

  const [getUserDetails] = useLazyAuthorDetailsQuery();
  const projectId = useSelectedProjectId();

  const user = useSelector(state => state.user);

  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [getUserPermissions] = useLazyPermissionListQuery();
  const [getPublicUserPermissions] = useLazyPublicPermissionListQuery();

  useEffect(() => {
    ReactGA.isInitialized &&
      ReactGA.send({ hitType: 'pageview', page: decodeURI(location.pathname) + location.search });

    // eslint-disable-next-line no-console
    console.debug('Google analytics init:', ReactGA.isInitialized);
  }, [location]);

  useEffect(() => {
    if (!MISSING_ENVS.length) {
      if (!user.id) getUserDetails();

      if (currentProjectId !== projectId && projectId) {
        getUserPermissions(projectId);
        setCurrentProjectId(projectId);
      }

      if (!user.publicPermissions || !user.publicPermissions.length) getPublicUserPermissions();
    }
  }, [getPublicUserPermissions, user, getUserDetails, projectId, getUserPermissions, currentProjectId]);

  useEffect(() => {
    getPublicUserPermissions();
    dispatch(chatActions.resetStreamingInfo());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!MISSING_ENVS.length && !user.personal_project_id) getUserDetails();
  }, [location, user.personal_project_id, getUserDetails]);

  useEffect(() => {
    if (!MISSING_ENVS.length && !user.personal_project_id && !userInfoTimer) {
      userInfoTimer = setTimeout(() => {
        getUserDetails();
      }, PERSONAL_SPACE_PERIOD_FOR_NEW_USER);
    }
  }, [user.personal_project_id, getUserDetails]);

  useEffect(() => {
    if (user.personal_project_id && userInfoTimer) {
      clearTimeout(userInfoTimer);
      userInfoTimer = undefined;
    }
  }, [user.personal_project_id]);

  const getIndexElement = useCallback(
    relativePath => (
      <Navigate
        to={relativePath + location.search}
        state={location.state}
        replace
      />
    ),
    [location.search, location.state],
  );

  const routes = useMemo(
    () => [
      /* onboarding */
      { path: RouteDefinitions.Onboarding, element: <Onboarding /> },
      { path: RouteDefinitions.HelpCenter, element: <Resources /> },
      { path: RouteDefinitions.EliteaCatalog, element: <CatalogRedirect /> },
      { path: RouteDefinitions.AgentHub, element: <LegacyCatalogRedirect /> },

      /* chat */
      { path: RouteDefinitions.Chat, element: <ChatWrapper /> },
      { path: RouteDefinitions.ChatConversation, element: <ChatWrapper /> },

      /* applications */
      { path: RouteDefinitions.Applications, element: getIndexElement(SECTION_MODES.project) },
      { path: RouteDefinitions.CreateApplication, element: <CreateApplication /> },
      { path: RouteDefinitions.ApplicationsWithTab, element: <AgentsPage /> },
      {
        path: RouteDefinitions.ApplicationsDetail,
        element: (
          <RemountOnEntityChange>
            <EditApplication />
          </RemountOnEntityChange>
        ),
      },
      { path: RouteDefinitions.ApplicationsRunHistory, element: <AgentRunHistory /> },
      { path: RouteDefinitions.ApplicationsRun, element: <AgentRun /> },
      { path: RouteDefinitions.ApplicationsRunAnalytics, element: <AgentRunAnalytics /> },
      { path: RouteDefinitions.ApplicationsEvaluate, element: <AgentEvaluatePage /> },
      { path: RouteDefinitions.ApplicationsEvaluateSuite, element: <AgentEvaluatePage /> },
      { path: RouteDefinitions.ApplicationsEvaluateDatasets, element: <AgentEvaluateDatasetsPage /> },
      { path: RouteDefinitions.ApplicationsEvaluateDimensions, element: <AgentEvaluateDimensionsPage /> },
      { path: RouteDefinitions.ApplicationsEvaluateHistory, element: <AgentEvaluateHistoryPage /> },
      {
        path: RouteDefinitions.ApplicationsEvaluateHistoryAnalytics,
        element: <AgentEvaluateHistoryAnalyticsPage />,
      },
      {
        path: RouteDefinitions.ApplicationsCreateSchedule,
        element: <CreateSchedulePage entityType="agent" />,
        requiredPermissions: [PERMISSIONS.schedules.create],
      },
      {
        path: RouteDefinitions.ApplicationsScheduleDetail,
        element: <ScheduleDetailPage entityType="agent" />,
        requiredPermissions: [PERMISSIONS.schedules.details],
      },
      {
        path: RouteDefinitions.ApplicationsCreateWebhook,
        element: (
          <CreateSchedulePage
            entityType="agent"
            kind="webhook"
          />
        ),
        requiredPermissions: [PERMISSIONS.schedules.create],
      },
      {
        path: RouteDefinitions.ApplicationsWebhookDetail,
        element: (
          <ScheduleDetailPage
            entityType="agent"
            kind="webhook"
          />
        ),
        requiredPermissions: [PERMISSIONS.schedules.details],
      },

      /* skills — hidden for public projects */
      { path: RouteDefinitions.Skills, element: <SkillsGuard>{getIndexElement(SkillsTabs[0])}</SkillsGuard> },
      {
        path: RouteDefinitions.CreateSkill,
        element: (
          <SkillsGuard>
            <CreateSkill />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.SkillsWithTab,
        element: (
          <SkillsGuard>
            <Skills />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.SkillsDetail,
        element: (
          <SkillsGuard>
            <EditSkill />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.SkillRunHistory,
        element: (
          <SkillsGuard>
            <SkillRunHistory />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.SkillRun,
        element: (
          <SkillsGuard>
            <SkillRun />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.SkillsRunAnalytics,
        element: (
          <SkillsGuard>
            <SkillRunAnalytics />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.CatalogSkill,
        element: (
          <SkillsGuard>
            <CatalogSkillRedirect />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.CatalogSkillRunHistory,
        element: (
          <SkillsGuard>
            <SkillRunHistory isCatalogSkill />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.CatalogSkillRun,
        element: (
          <SkillsGuard>
            <SkillRun isCatalogSkill />
          </SkillsGuard>
        ),
      },
      {
        path: RouteDefinitions.CatalogSkillRunAnalytics,
        element: (
          <SkillsGuard>
            <SkillRunAnalytics isCatalogSkill />
          </SkillsGuard>
        ),
      },

      /* pipelines */
      { path: RouteDefinitions.Pipelines, element: getIndexElement(SECTION_MODES.project) },
      { path: RouteDefinitions.CreatePipeline, element: <CreatePipeline /> },
      { path: RouteDefinitions.PipelinesWithTab, element: <PipelinesPage /> },
      {
        path: RouteDefinitions.PipelineDetail,
        element: (
          <RemountOnEntityChange>
            <EditPipeline />
          </RemountOnEntityChange>
        ),
      },

      { path: RouteDefinitions.PipelineRunHistory, element: <PipelineRunHistory /> },
      { path: RouteDefinitions.PipelineRun, element: <AgentRun isPipeline /> },
      { path: RouteDefinitions.PipelineRunAnalytics, element: <PipelineRunAnalytics /> },
      { path: RouteDefinitions.PipelineEvaluate, element: <AgentEvaluatePage /> },
      { path: RouteDefinitions.PipelineEvaluateSuite, element: <AgentEvaluatePage /> },
      { path: RouteDefinitions.PipelineEvaluateDatasets, element: <AgentEvaluateDatasetsPage /> },
      { path: RouteDefinitions.PipelineEvaluateDimensions, element: <AgentEvaluateDimensionsPage /> },
      { path: RouteDefinitions.PipelineEvaluateHistory, element: <AgentEvaluateHistoryPage /> },
      {
        path: RouteDefinitions.PipelineEvaluateHistoryAnalytics,
        element: <AgentEvaluateHistoryAnalyticsPage />,
      },
      {
        path: RouteDefinitions.PipelineCreateSchedule,
        element: <CreateSchedulePage entityType="pipeline" />,
        requiredPermissions: [PERMISSIONS.schedules.create],
      },
      {
        path: RouteDefinitions.PipelineScheduleDetail,
        element: <ScheduleDetailPage entityType="pipeline" />,
        requiredPermissions: [PERMISSIONS.schedules.details],
      },
      {
        path: RouteDefinitions.PipelineCreateWebhook,
        element: (
          <CreateSchedulePage
            entityType="pipeline"
            kind="webhook"
          />
        ),
        requiredPermissions: [PERMISSIONS.schedules.create],
      },
      {
        path: RouteDefinitions.PipelineWebhookDetail,
        element: (
          <ScheduleDetailPage
            entityType="pipeline"
            kind="webhook"
          />
        ),
        requiredPermissions: [PERMISSIONS.schedules.details],
      },

      /* credentials */
      { path: RouteDefinitions.Credentials, element: getIndexElement(CredentialsTabs[0]) },
      { path: RouteDefinitions.CredentialsWithTab, element: <CredentialsPage /> },
      { path: RouteDefinitions.CreateCredentialFromMain, element: <CreateCredentialFromMain /> },
      { path: RouteDefinitions.CreateCredentialTypeFromMain, element: <CreateCredentialFromMain /> },
      { path: RouteDefinitions.EditCredentialFromMain, element: <EditCredentialFromMain /> },

      /* tools */
      { path: RouteDefinitions.Toolkits, element: getIndexElement(ToolkitsTabs[0]) },
      { path: RouteDefinitions.CreateToolkit, element: <CreateToolkit /> },
      { path: RouteDefinitions.CreateToolkitType, element: <CreateToolkit /> },
      { path: RouteDefinitions.ToolkitsWithTab, element: <ToolkitsPage /> },
      { path: RouteDefinitions.ToolkitDetail, element: <EditToolkit /> },
      { path: RouteDefinitions.ToolkitRunHistory, element: <ToolkitRunHistory /> },
      { path: RouteDefinitions.ToolkitRun, element: <ToolkitRun /> },
      { path: RouteDefinitions.ToolkitTest, element: <ToolkitTest /> },
      { path: RouteDefinitions.ToolkitIndexNew, element: <CreateIndex /> },
      { path: RouteDefinitions.ToolkitIndex, element: <RunIndex /> },
      { path: RouteDefinitions.ToolkitIndexHistory, element: <IndexHistoryPage /> },
      { path: RouteDefinitions.ToolkitIndexSearch, element: <IndexSearch /> },
      {
        path: RouteDefinitions.ToolkitIndexCreateSchedule,
        element: <CreateSchedulePage entityType="toolkit_index" />,
        requiredPermissions: [PERMISSIONS.schedules.create],
      },
      {
        path: RouteDefinitions.ToolkitIndexScheduleDetail,
        element: <ScheduleDetailPage entityType="toolkit_index" />,
        requiredPermissions: [PERMISSIONS.schedules.details],
      },

      /* mcp */
      { path: RouteDefinitions.MCPs, element: getIndexElement(ToolkitsTabs[0]) },
      { path: RouteDefinitions.CreateMCP, element: <CreateToolkit isMCP={true} /> },
      { path: RouteDefinitions.CreateMCPType, element: <CreateToolkit isMCP={true} /> },
      { path: RouteDefinitions.MCPsWithTab, element: <ToolkitsPage isMCP /> },
      { path: RouteDefinitions.MCPDetail, element: <EditToolkit isMCP={true} /> },
      { path: RouteDefinitions.MCPRunHistory, element: <ToolkitRunHistory /> },
      { path: RouteDefinitions.MCPRun, element: <ToolkitRun /> },
      { path: RouteDefinitions.MCPTest, element: <ToolkitTest /> },

      /* apps */
      { path: RouteDefinitions.Apps, element: <Apps /> },
      { path: RouteDefinitions.CreateApp, element: <CreateToolkit isApplication={true} /> },
      { path: RouteDefinitions.CreateAppType, element: <CreateToolkit isApplication={true} /> },
      { path: RouteDefinitions.AppsWithTab, element: <Apps /> },
      { path: RouteDefinitions.AppDetail, element: <AppDetail /> },

      // user public
      { path: RouteDefinitions.UserPublicWithTab, element: <UserPublic /> },
      {
        path: RouteDefinitions.UserPublicApplicationDetail,
        element: (
          <RemountOnEntityChange>
            <EditApplication />
          </RemountOnEntityChange>
        ),
      },
      {
        path: RouteDefinitions.UserPublicPipelineDetail,
        element: (
          <RemountOnEntityChange>
            <EditPipeline />
          </RemountOnEntityChange>
        ),
      },
      { path: RouteDefinitions.UserPublicToolkitDetail, element: <EditToolkit /> },
      { path: RouteDefinitions.UserPublicMCPDetail, element: <EditToolkit isMCP /> },
      { path: RouteDefinitions.UserPublicAppDetail, element: <AppDetail /> },

      // artifacts
      { path: RouteDefinitions.Artifacts, element: <Artifacts /> },
      { path: RouteDefinitions.CreateBucket, element: <CreateBucket /> },

      // MCP OAuth callback
      { path: RouteDefinitions.McpAuthPage, element: <McpAuthPage /> },
    ],
    [getIndexElement],
  );

  return (
    <Suspense fallback={<LoadingPage />}>
      <Routes>
        <Route
          element={
            <>
              <PageTitleSetter />
              <Outlet />
            </>
          }
        >
          <Route
            index
            element={<IndexRoute />}
          />
          {routes.map(({ path, element, requiredPermissions }) => (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute requiredPermissions={requiredPermissions}>
                  <>
                    <RouteChangeResetSearch />
                    {element}
                  </>
                </ProtectedRoute>
              }
            >
              {(path.endsWith('/:agentId') || path.endsWith('/:skillId')) && (
                <Route
                  path=":version"
                  element={<></>}
                />
              )}
            </Route>
          ))}
          <Route
            path={RouteDefinitions.Settings}
            element={<Settings />}
          >
            <Route
              index
              element={
                <Navigate
                  to="project-general"
                  replace
                />
              }
            />
            <Route
              path="ai-providers"
              element={<AIConfiguration />}
            />
            <Route
              path="environment"
              element={<EnvironmentSettings />}
            />
            <Route
              path="project-general"
              element={<ProjectGeneralPage />}
            />
            <Route path="project-context">
              <Route
                index
                element={<ProjectContext />}
              />
              <Route
                path="edit"
                element={<ProjectContextEdit />}
              />
            </Route>
            <Route
              path="prompts"
              element={<ServicePromptsPage />}
            />
            <Route
              path="tokens"
              element={<TokensSettings />}
            />
            <Route
              path="secrets"
              element={<Secrets />}
            />
            <Route
              path="governance"
              element={
                <ProtectedRoute
                  requiredPermissions={[
                    PERMISSIONS.governance.bindingsView,
                    PERMISSIONS.governance.mandatesView,
                    PERMISSIONS.governance.credentialsView,
                    PERMISSIONS.governance.request,
                  ]}
                >
                  <ProjectGovernance />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.Schedules}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.list]}>
                  <SchedulesPage key="cron" />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.CreateSchedule}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.create]}>
                  <CreateSchedulePage />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.ScheduleDetail}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.details]}>
                  <ScheduleDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.Webhooks}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.list]}>
                  <SchedulesPage
                    key="webhook"
                    kind="webhook"
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.CreateWebhook}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.create]}>
                  <CreateSchedulePage kind="webhook" />
                </ProtectedRoute>
              }
            />
            <Route
              path={RouteDefinitions.WebhookDetail}
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.schedules.details]}>
                  <ScheduleDetailPage kind="webhook" />
                </ProtectedRoute>
              }
            />
            <Route
              path="users"
              element={<Users />}
            />
            <Route
              path="analytics"
              element={<AnalyticsContainer />}
            />
            <Route
              path="usage"
              element={<UsageContainer />}
            />
            <Route
              path="complexity"
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.complexity.view]}>
                  <ComplexityContainer />
                </ProtectedRoute>
              }
            />
            <Route
              path="complexity/:entityProjectId/:entityId"
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.complexity.view]}>
                  <ComplexityDetailContainer />
                </ProtectedRoute>
              }
            />
            <Route
              path="monitoring"
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.monitoring.read]}>
                  <MonitoringPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="discoverability"
              element={
                <ProtectedRoute requiredPermissions={[PERMISSIONS.discoverability.view]}>
                  <DiscoverabilityContainer />
                </ProtectedRoute>
              }
            />
            <Route
              path="profile"
              element={<Profile />}
            />
            <Route
              path="preferences"
              element={<Preferences />}
            />
            <Route
              path="ai-personality"
              element={<AIPersonality />}
            />
            <Route
              path="memory"
              element={<Memory />}
            />
            <Route
              path="notifications"
              element={<NotificationCenter />}
            />
            <Route
              path={'create-ai-provider'}
              element={
                <IntegrationGuard>
                  <CreateCredentialFromMain
                    title="New AI Provider"
                    typeSelectorTitle="Select the AI Provider Type"
                    showCategory={false}
                    searchPlaceholder="Search"
                    forceShowTitle
                  />
                </IntegrationGuard>
              }
            />
            <Route
              path={'create-ai-provider/:credentialType'}
              element={
                <IntegrationGuard>
                  <CreateCredentialFromMain
                    title="New AI Provider"
                    typeSelectorTitle="Select the AI Provider Type"
                    showCategory={false}
                    searchPlaceholder="Search"
                    forceShowTitle
                  />
                </IntegrationGuard>
              }
            />
            <Route
              path={'edit-ai-provider/:credential_uid'}
              element={
                <EditCredentialFromMain
                  title="Configuration"
                  forceShowTitle
                />
              }
            />
            <Route
              path={'create-personal-token'}
              element={<CreatePersonalToken />}
            />
          </Route>

          <Route
            path="/:projectId/*"
            element={<ProjectSwitcher />}
          />
          <Route
            path="*"
            element={<Page404 />}
          />
        </Route>
      </Routes>
    </Suspense>
  );
});

ProtectedRoutes.displayName = 'ProtectedRoutes';

export default ProtectedRoutes;
