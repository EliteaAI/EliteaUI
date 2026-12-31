import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version/lib/constants';

import { toRunSettingsPayload } from './skillRunSettings.helpers';

/**
 * The `skillCreate` mutation argument for a new skill and its first (latest) version. Shared by the create
 * page and Build with AI so the two cannot drift apart.
 *
 * `versionDetails` is the form's `version_details`: what the user set on the create page (tags, icon meta,
 * run settings) is kept.
 */
export const buildCreateSkillPayload = ({ projectId, name, description, instructions, versionDetails }) => ({
  projectId,
  name: (name || '').trim(),
  description: (description || '').trim(),
  versions: [
    {
      name: LATEST_VERSION_NAME,
      instructions: instructions || '',
      tags: versionDetails?.tags || [],
      meta: versionDetails?.meta || {},
      run_settings: toRunSettingsPayload(versionDetails?.run_settings),
    },
  ],
});
