import { SKILL_START_MODE } from '@/[fsd]/features/skill/lib/constants';
import { ChatParticipantType } from '@/common/constants';

const SKILL_PARTICIPANT = ChatParticipantType.Skills;
const USER_INVOCABLE_KEY = 'user-invocable';
const MODEL_INVOCATION_OFF_KEY = 'disable-model-invocation';
const USER_INVOCABLE_META = 'user_invocable';
const ARGUMENT_HINT_KEY = 'argument-hint';
const ARGUMENT_HINT_META = 'argument_hint';
const VERSION_META_KEYS = [USER_INVOCABLE_META, ARGUMENT_HINT_META];

export const userInvocableMeta = versionDetails =>
  versionDetails?.meta?.frontmatter?.[USER_INVOCABLE_KEY] === false ? { [USER_INVOCABLE_META]: false } : {};

const hintAsText = value => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    const items = value.map(hintAsText).filter(Boolean);
    return items.length ? `[${items.join(', ')}]` : '';
  }
  if (typeof value === 'object')
    return Object.entries(value)
      .map(([key, item]) => [key, hintAsText(item)])
      .filter(([, item]) => item)
      .map(([key, item]) => `${key}: ${item}`)
      .join(', ');
  return String(value).trim();
};

export const argumentHintText = value => {
  return hintAsText(value) || undefined;
};

export const argumentHintMeta = versionDetails => {
  const text = argumentHintText(versionDetails?.meta?.frontmatter?.[ARGUMENT_HINT_KEY]);
  return text ? { [ARGUMENT_HINT_META]: text } : {};
};

export const skillVersionMeta = versionDetails => ({
  ...userInvocableMeta(versionDetails),
  ...argumentHintMeta(versionDetails),
});

export const withSkillVersionMeta = (meta, versionDetails) => ({
  ...Object.fromEntries(Object.entries(meta || {}).filter(([key]) => !VERSION_META_KEYS.includes(key))),
  ...skillVersionMeta(versionDetails),
});

export const hasSkillVersionMetaChanged = (meta, versionDetails) => {
  const nextMeta = skillVersionMeta(versionDetails);
  return VERSION_META_KEYS.some(key => meta?.[key] !== nextMeta[key]);
};

export const isUserInvocable = item => item?.[USER_INVOCABLE_META] !== false;

export const skillStartMode = versionDetails => {
  const frontmatter = versionDetails?.meta?.frontmatter;
  if (frontmatter?.[USER_INVOCABLE_KEY] === false) return SKILL_START_MODE.assistantOnly;
  if (frontmatter?.[MODEL_INVOCATION_OFF_KEY] === true) return SKILL_START_MODE.byName;
  return SKILL_START_MODE.direct;
};

export const skillComposerPlaceholder = (activeParticipant, fallback) => {
  if (activeParticipant?.entity_name !== SKILL_PARTICIPANT) return fallback;
  const { name, [ARGUMENT_HINT_META]: hint } = activeParticipant.meta || {};
  return name && hint ? `~${name} ${hint}` : fallback;
};
