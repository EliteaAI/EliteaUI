import { memo, useMemo } from 'react';

import { ToolItemCard } from '@/[fsd]/entities/edit-entity-with-ai';
import { SKILL_VERSION_MISSING_MESSAGE } from '@/[fsd]/features/skill/lib/constants';
import {
  useSuggestedApplicationValidation,
  useToolValidation,
  useToolkitItemValidation,
} from '@/[fsd]/features/toolkits/lib/hooks';
import { ToolValidationBanner } from '@/[fsd]/features/toolkits/ui/tool-validation-banner';
import { Banner } from '@/[fsd]/shared/ui';

const TOOLKIT_ENTITY_TYPES = ['toolkit', 'mcp'];
const APPLICATION_ENTITY_TYPES = ['agent', 'pipeline'];

/**
 * A tool item of the AI windows that shows a warning under the card when the tool is invalid, because a
 * version with an invalid tool cannot be created. The warning blocks nothing.
 *
 * - A toolkit or MCP (attached or only suggested) is checked by its own validation API.
 * - An agent or pipeline the entity has attached shows the errors the version validation found for it
 *   (`validationScope` names that version, `toolRecordId` the tool). One that is only suggested is validated
 *   as the version it would be attached with.
 * - A skill warns the way `SkillCard` does: when the version it is attached with no longer exists.
 */
const ValidatedToolItemCard = memo(props => {
  const { item, entityType, validationScope, ...restProps } = props;
  const { projectId, applicationId, versionId } = validationScope || {};

  const isToolkit = TOOLKIT_ENTITY_TYPES.includes(entityType);

  const toolkitValidation = useToolkitItemValidation({
    projectId: item.project_id ?? item.settings?.project_id ?? projectId,
    toolkitId: isToolkit ? item.id : undefined,
  });

  // The version errors are keyed by the id of the tool record. An agent or pipeline is shown by the id of the
  // application it points to, so only an attached one (it has `toolRecordId`) can be looked up.
  const versionTool = useMemo(() => {
    if (entityType === 'skill') return { ...item, id: null };
    if (entityType === 'agent' || entityType === 'pipeline')
      return { ...item, id: item.toolRecordId ?? null };
    return item;
  }, [item, entityType]);

  const versionValidation = useToolValidation({ projectId, applicationId, versionId, tool: versionTool });

  const isSuggestedApplication =
    APPLICATION_ENTITY_TYPES.includes(entityType) && (item.toolRecordId ?? null) === null;
  const suggestedProjectId = item.project_id ?? projectId;
  const suggestedTool = useSuggestedApplicationValidation({
    projectId: suggestedProjectId,
    applicationId: isSuggestedApplication ? item.id : undefined,
    entityType,
    item,
  });
  const suggestedValidation = useToolValidation({
    projectId: suggestedProjectId,
    applicationId: isSuggestedApplication ? item.id : undefined,
    versionId: suggestedTool?.settings?.application_version_id,
    tool: suggestedTool ?? versionTool,
  });

  const validation =
    [toolkitValidation, isSuggestedApplication ? suggestedValidation : versionValidation].find(
      result => result.validationInfo,
    ) ?? versionValidation;

  const getFooter = () => {
    if (entityType === 'skill') {
      return item.version_missing ? (
        <Banner.BannerMessage message={SKILL_VERSION_MISSING_MESSAGE} />
      ) : undefined;
    }
    if (!validation.validationInfo) return undefined;
    return (
      <ToolValidationBanner
        tool={versionTool}
        validation={validation}
      />
    );
  };
  const footer = getFooter();

  return (
    <ToolItemCard
      {...restProps}
      item={item}
      entityType={entityType}
      footer={footer}
    />
  );
});

ValidatedToolItemCard.displayName = 'ValidatedToolItemCard';

export default ValidatedToolItemCard;
