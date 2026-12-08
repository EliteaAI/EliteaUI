import { useCallback, useMemo } from 'react';

import {
  COMPARE_MESSAGES,
  buildLocalNestedFetcher,
  buildPublicCompareKey,
  extractAgentCompareDataForPublic,
  extractPublicAgentCompareData,
  findPublicParentApplicationId,
  loadNestedAgents,
  matchNestedAgents,
  resolveLinkedPublicVersionName,
} from '@/[fsd]/entities/compare-versions';
import {
  useLazyGetApplicationSkillsQuery,
  useLazySkillDetailsQuery,
  useLazySkillListQuery,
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
 * @param {boolean} options.open the dialog is open: the public versions are only requested then
 * @param {Function} [options.onLeftVersionLoaded] called with the stored detail of the forked agent's version
 */
export const useComparePublicAgentVersions = ({
  projectId,
  applicationId,
  versionMeta,
  versions,
  open,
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
  const { toastError } = useToast();

  const {
    data: publicApplication,
    error: publicError,
    isFetching: isLoadingPublicVersions,
  } = usePublicApplicationDetailsQuery(
    { applicationId: publicApplicationId },
    { skip: !open || !publicApplicationId },
  );

  // Embedded versions are the copies of sub-agents: only the versions published for the catalog are offered
  const publicVersions = useMemo(
    () =>
      (publicApplication?.versions ?? []).filter(version => version.status === CollectionStatus.Published),
    [publicApplication?.versions],
  );

  const loadVersions = useCallback(
    async (leftId, rightId) => {
      const publicVersion = publicVersions.find(version => version.id === rightId);
      if (!publicVersion) throw new Error('The public version is not available');

      // The attached skills of the public version only come with the runtime payload, which also rewrites the
      // `~skill` mentions of its instructions: it is read for the skills alone. Without it the rest still compares.
      const readPublicSkills = () =>
        fetchPublicApplication(
          { applicationId: publicApplicationId, versionName: publicVersion.name, runtime: true },
          PREFER_CACHED_RESULT,
        )
          .unwrap()
          .then(response => getPublicVersionDetail(response)?.attached_skills ?? [])
          .catch(() => []);

      const [leftDetail, publicResponse, leftSkills, publicSkills] = await Promise.all([
        fetchLocalVersion({ projectId, applicationId, versionId: leftId }, PREFER_CACHED_RESULT).unwrap(),
        fetchPublicApplication(
          { applicationId: publicApplicationId, versionName: publicVersion.name },
          PREFER_CACHED_RESULT,
        ).unwrap(),
        fetchLocalSkills({ projectId, appVersionId: leftId }).unwrap(),
        readPublicSkills(),
      ]);
      const rightDetail = getPublicVersionDetail(publicResponse);
      onLeftVersionLoaded?.(leftDetail);

      const fetchLocalChild = buildLocalNestedFetcher(fetchLocalVersion, projectId);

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
        return { data: extractPublicAgentCompareData(detail), tools: detail.tools };
      };

      // A branch that cannot be read is kept as unavailable by the loader, so the rest still compares
      const [leftNested, rightNested] = await Promise.all([
        loadNestedAgents({ tools: leftDetail.tools, fetchChild: fetchLocalChild }),
        loadNestedAgents({ tools: rightDetail.tools, fetchChild: fetchPublicChild }),
      ]);

      return {
        leftData: extractAgentCompareDataForPublic({ ...leftDetail, skills: leftSkills?.skills ?? [] }),
        rightData: extractPublicAgentCompareData(rightDetail, publicSkills),
        leftVersionMeta: pickMeta(leftDetail),
        rightVersionMeta: pickMeta(rightDetail),
        nestedRows: matchNestedAgents(leftNested, rightNested),
      };
    },
    [
      applicationId,
      fetchLocalSkills,
      fetchLocalVersion,
      fetchPublicApplication,
      onLeftVersionLoaded,
      projectId,
      publicApplicationId,
      publicVersions,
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
    isLoadingPublicVersions,
    publicLoadError: publicError ? COMPARE_MESSAGES.publicLoadFailed : '',
    loadVersions,
  };
};
