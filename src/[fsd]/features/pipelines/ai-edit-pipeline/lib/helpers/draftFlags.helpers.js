import { filterEmptyStrings } from '@/common/applicationUtils';

// The draft as it will be applied: a field whose "Apply changes" / "Use suggested" flag is off is left out,
// so the current value stays. A field the draft does not have is left out too.
export const applyDraftFlags = (draftData, flags) => ({
  ...draftData,
  name: flags.name ? draftData?.name : undefined,
  description: flags.description ? draftData?.description : undefined,
  pipeline_yaml: flags.pipeline_yaml ? draftData?.pipeline_yaml : undefined,
  welcome_message: flags.welcome_message ? draftData?.welcome_message : undefined,
  conversation_starters: flags.conversation_starters
    ? filterEmptyStrings(draftData?.conversation_starters)
    : undefined,
});

// What the Summary step shows: the draft value when applied, the current value otherwise
export const mergeDraftWithCurrent = (draftData, currentValues, flags) => {
  const details = currentValues?.version_details || {};

  return {
    name: flags.name ? (draftData?.name ?? '') : (currentValues?.name ?? ''),
    description: flags.description ? (draftData?.description ?? '') : (currentValues?.description ?? ''),
    pipeline_yaml: flags.pipeline_yaml ? (draftData?.pipeline_yaml ?? '') : (details.instructions ?? ''),
    welcome_message: flags.welcome_message
      ? (draftData?.welcome_message ?? '')
      : (details.welcome_message ?? ''),
    conversation_starters: flags.conversation_starters
      ? (draftData?.conversation_starters ?? [])
      : (details.conversation_starters ?? []),
  };
};
