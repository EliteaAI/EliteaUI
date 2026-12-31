import { useCallback, useMemo } from 'react';

import {
  COMPARE_MESSAGES,
  buildLocalNestedFetcher,
  buildPublicCompareKey,
  enrichPublicSkill,
  extractAgentCompareDataForPublic,
  extractPublicAgentCompareData,
  findPublicParentApplicationId,
  loadNestedAgents,
  loadSkillsOrUnknown,
  matchNestedAgents,
  pairNestedSkillsByOrigin,
  pairSkillsByOrigin,
  resolveLinkedPublicVersionName,
  unknownSkillPlaceholder,
} from '@/[fsd]/entities/compare-versions';
import {
  useLazyGetApplicationSkillsQuery,
  useLazySkillDetailsQuery,
  useLazySkillListQuery,
  useLazySkillVersionFilesQuery,
  useResolveDefaultSkillModel,
  withDefaultSkillModelForCompare,
} from '@/[fsd]/features/skill';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyGetApplicationVersionDetailQuery,
  useLazyPublicApplicationDetailsQuery,
  usePublicApplicationDetailsQuery,
} from '@/api/applications';
import { CollectionStatus, PUBLIC_PROJECT_ID } from '@/common/constants';

const PREFER_CACHED_RESULT = true;

const pickMeta = detail => ({
  id: detail.id,
  name: detail.name,
  created_at: detail.created_at,
  author: detail.author,
  author_name: detail.author_name,
  author_email: detail.author_email,
  // A published version of this project is locked: its skills cannot be changed
  status: detail.status,
});

const getPublicVersionDetail = response => response?.version_details ?? response;

/**
 * Compare a version of a forked agent with a published version of the public agent it was forked from.
 *
 * Nothing is saved here: the public side is only read, and the version of the forked agent is saved by the caller's
 * save hook (`onLeftVersionLoaded` hands it the version just read). The public side is read from the catalog endpoint,
 * which also serves the copies of its sub-agents (they live in the public project and are not listed in the catalog)
 * and keeps its toolkits as definitions in the version meta.
 *
 * @param {object} options
 * @param {number|string} options.projectId the project of the forked agent
 * @param {number|string} options.applicationId the forked agent
 * @param {object} options.versionMeta the meta of the open version: it says which public agent it was forked from
 * @param {object[]} options.versions the versions of the forked agent
 * @param {boolean} [options.enabled] the agent can be compared to a public one: the public versions are only requested
 * then. They are requested before the dialog opens, as the comparison is only offered when one is published.
 * @param {Function} [options.onLeftVersionLoaded] called with the stored detail of the forked agent's version
 */
export const useComparePublicAgentVersions = ({
  projectId,
  applicationId,
  versionMeta,
  versions,
  enabled = true,
  onLeftVersionLoaded,
}) => {
  const publicApplicationId = useMemo(
    () => findPublicParentApplicationId({ versionMeta, versions, publicProjectId: PUBLIC_PROJECT_ID }),
    [versionMeta, versions],
  );

  const [fetchLocalVersion] = useLazyGetApplicationVersionDetailQuery();
  const [fetchPublicApplication] = useLazyPublicApplicationDetailsQuery();
  const [fetchLocalSkills] = useLazyGetApplicationSkillsQuery();
  const [fetchSkillList] = useLazySkillListQuery();
  const [fetchSkillDetails] = useLazySkillDetailsQuery();
  const [fetchSkillFiles] = useLazySkillVersionFilesQuery();
  const { toastError } = useToast();
  const resolveDefaultSkillModel = useResolveDefaultSkillModel();

  const {
    data: publicApplication,
    error: publicError,
    isFetching: isLoadingPublicVersions,
  } = usePublicApplicationDetailsQuery(
    { applicationId: publicApplicationId },
    { skip: !enabled || !publicApplicationId },
  );

  // Embedded versions are the copies of sub-agents: only the versions published for the catalog are offered.
  // A public agent that has none, or that no longer exists, cannot be compared to.
  const publicVersions = useMemo(
    () =>
      (publicApplication?.versions ?? []).filter(version => version.status === CollectionStatus.Published),
    [publicApplication?.versions],
  );

  // The attached skills of a published version: they only come with its runtime payload, which also rewrites the
  // `~skill` mentions of its instructions, so it is read for the skills alone. A failed read gives `null`: the skills
  // are unknown, and are never taken for "none".
  const readPublicRuntimeSkills = useCallback(
    (publicAppId, versionName) =>
      fetchPublicApplication({ applicationId: publicAppId, versionName, runtime: true }, PREFER_CACHED_RESULT)
        .unwrap()
        .then(response => getPublicVersionDetail(response)?.attached_skills ?? [])
        .catch(() => null),
    [fetchPublicApplication],
  );

  // A public skill is read from the public project that owns it, at the version the public agent links to, for the run
  // settings and the files its runtime payload does not carry. A skill that cannot be read keeps what it has.
  const loadPublicSkillsContent = useCallback(
    async (skills, withRunSettingsDefaults) => {
      if (!skills.length) return [];
      return Promise.all(
        skills.map(async skill => {
          const ownerProjectId = skill.skill_project_id ?? PUBLIC_PROJECT_ID;
          const key = {
            projectId: ownerProjectId,
            skillId: skill.skill_id,
            versionId: skill.skill_version_id,
          };
          const [details, files] = await Promise.all([
            fetchSkillDetails(key, PREFER_CACHED_RESULT)
              .unwrap()
              .catch(() => null),
            fetchSkillFiles(key, PREFER_CACHED_RESULT)
              .unwrap()
              .catch(() => null),
          ]);
          return enrichPublicSkill(skill, details, files, withRunSettingsDefaults);
        }),
      );
    },
    [fetchSkillDetails, fetchSkillFiles],
  );

  const loadVersions = useCallback(
    async (leftId, rightId) => {
      const publicVersion = publicVersions.find(version => version.id === rightId);
      if (!publicVersion) throw new Error('The public version is not available');

      const readPublicSkills = () => readPublicRuntimeSkills(publicApplicationId, publicVersion.name);

      // A skill that saved no model is shown with the default one, so it is compared with it. The default is waited for
      // here: a comparison loaded without it would judge a skill by its stored values and show another status.
      const defaultModel = await resolveDefaultSkillModel();
      const withRunSettingsDefaults = runSettings =>
        withDefaultSkillModelForCompare(runSettings, defaultModel);

      const [leftDetail, publicResponse, publicSkills] = await Promise.all([
        fetchLocalVersion({ projectId, applicationId, versionId: leftId }, PREFER_CACHED_RESULT).unwrap(),
        fetchPublicApplication(
          { applicationId: publicApplicationId, versionName: publicVersion.name },
          PREFER_CACHED_RESULT,
        ).unwrap(),
        readPublicSkills(),
      ]);
      const rightDetail = getPublicVersionDetail(publicResponse);
      onLeftVersionLoaded?.(leftDetail);

      const skillApi = { fetchSkills: fetchLocalSkills, fetchSkillDetails, fetchSkillFiles };
      const fetchLocalChild = buildLocalNestedFetcher(
        fetchLocalVersion,
        projectId,
        skillApi,
        withRunSettingsDefaults,
      );

      // A sub-agent of the public version is a copy in the public project: it is read there, by its application.
      // The endpoint answers with the copy's newest version unless it is asked for one by name, so the version the
      // public version links to is found in that first answer and read when it is another one.
      const fetchPublicChild = async tool => {
        const copyApplicationId = tool.settings.application_id;
        let response = await fetchPublicApplication(
          { applicationId: copyApplicationId },
          PREFER_CACHED_RESULT,
        ).unwrap();
        const linkedVersionName = resolveLinkedPublicVersionName(
          response,
          tool.settings.application_version_id,
        );
        if (linkedVersionName) {
          response = await fetchPublicApplication(
            { applicationId: copyApplicationId, versionName: linkedVersionName },
            PREFER_CACHED_RESULT,
          ).unwrap();
        }
        const detail = getPublicVersionDetail(response);
        // The skills of the copy come with its runtime payload, which the copy is read with for them alone
        const copySkills = await readPublicRuntimeSkills(copyApplicationId, linkedVersionName ?? detail.name);
        // A copy whose skills cannot be read is not compared: the loader keeps it as unavailable
        if (copySkills === null) throw new Error('The skills of the public sub-agent cannot be read');
        const skills = await loadPublicSkillsContent(copySkills, withRunSettingsDefaults);
        return {
          data: extractPublicAgentCompareData(detail, skills),
          tools: detail.tools,
          forkPipelines: detail.meta?.fork_pipelines,
        };
      };

      // A branch that cannot be read is kept as unavailable by the loader, so the rest still compares
      const [leftNested, rightNested, leftSkills, rightSkills] = await Promise.all([
        loadNestedAgents({ tools: leftDetail.tools, fetchChild: fetchLocalChild }),
        loadNestedAgents({
          tools: rightDetail.tools,
          forkPipelines: rightDetail.meta?.fork_pipelines,
          fetchChild: fetchPublicChild,
        }),
        loadSkillsOrUnknown({
          api: skillApi,
          projectId,
          appVersionId: leftId,
          withRunSettingsDefaults,
        }),
        publicSkills === null
          ? [unknownSkillPlaceholder()]
          : loadPublicSkillsContent(publicSkills, withRunSettingsDefaults),
      ]);

      return {
        leftData: extractAgentCompareDataForPublic({
          ...leftDetail,
          skills: pairSkillsByOrigin(leftSkills, rightSkills),
        }),
        rightData: extractPublicAgentCompareData(rightDetail, rightSkills),
        leftVersionMeta: pickMeta(leftDetail),
        rightVersionMeta: pickMeta(rightDetail),
        // A renamed fork of a public skill pairs with its original in the sub-agents too
        nestedRows: matchNestedAgents(pairNestedSkillsByOrigin(leftNested, rightNested), rightNested),
      };
    },
    [
      applicationId,
      fetchLocalSkills,
      fetchLocalVersion,
      fetchPublicApplication,
      fetchSkillDetails,
      fetchSkillFiles,
      loadPublicSkillsContent,
      onLeftVersionLoaded,
      projectId,
      publicApplicationId,
      publicVersions,
      readPublicRuntimeSkills,
      resolveDefaultSkillModel,
    ],
  );

  // The skill of this project to attach in place of a public one: the skill with the same name, at the version named
  // like the public one, or else at its default version. A project without one has to fork or import it first.
  const resolveLocalSkill = useCallback(
    async publicSkill => {
      try {
        const list = await fetchSkillList({
          projectId,
          params: { query: publicSkill.name },
        }).unwrap();
        const local = (list?.rows ?? []).find(row => row.name === publicSkill.name);
        if (!local) {
          toastError(COMPARE_MESSAGES.publicSkillNoLocalCopy(publicSkill.name));
          return null;
        }
        const detail = await fetchSkillDetails({ projectId, skillId: local.id }).unwrap();
        const localVersions = detail?.versions ?? [];
        const version =
          localVersions.find(item => item.name === publicSkill.version_name) ??
          localVersions.find(item => item.id === detail?.default_version_id) ??
          localVersions[0];
        if (!version) {
          toastError(COMPARE_MESSAGES.publicSkillNoLocalCopy(publicSkill.name));
          return null;
        }
        const resolved = {
          skill_id: local.id,
          id: local.id,
          name: local.name,
          description: local.description,
          icon_meta: local.icon_meta,
          version_id: version.id,
          version_name: version.name,
          entityType: 'skill',
        };
        return { ...resolved, matchKey: buildPublicCompareKey(resolved) };
      } catch {
        toastError(COMPARE_MESSAGES.publicSkillResolveFailed);
        return null;
      }
    },
    [fetchSkillList, fetchSkillDetails, projectId, toastError],
  );

  return {
    resolveLocalSkill,
    publicApplicationId,
    publicVersions,
    hasPublishedPublicVersion: publicVersions.length > 0,
    isLoadingPublicVersions,
    publicLoadError: publicError ? COMPARE_MESSAGES.publicLoadFailed : '',
    loadVersions,
  };
};
