import { describe, expect, it } from 'vitest';

import {
  flagSupersededMentionSkillActions,
  hasUnresolvedSkillAction,
  isUnappliedSkillLoad,
  markUnappliedSkillLoads,
  mentionSkillActions,
} from '../mentionSkillTrace.helpers';

// (#7864) a load_skill call that served nothing must not be drawn as the skill running

const SKILLS_META = { toolkit_name: 'skills', toolkit_type: 'internal', display_name: 'Skills' };

const liveLoad = (skill, toolOutputs) => ({
  id: 'run-1',
  name: 'load_skill',
  toolInputs: { skill },
  toolOutputs,
  toolMeta: SKILLS_META,
});

const reloadedLoad = (skill, id = 'trace_step_1') => ({
  id,
  name: 'load_skill',
  toolMeta: { ...SKILLS_META, loaded_skill: skill },
});

const USER_ONLY =
  'Skill "deploy-demo-qa1" can only be started by the user, by typing ~deploy-demo-qa1 in their message.';

describe('isUnappliedSkillLoad (live output)', () => {
  it.each([
    ['user-only refusal', USER_ONLY],
    [
      'unknown name',
      'No skill named "nope" is available to this agent. Call search_skills to find the exact name.',
    ],
    ['unavailable', 'Skill "deploy-demo-qa1" could not be loaded: it is no longer accessible.'],
  ])('flags a %s', (_, output) => {
    expect(isUnappliedSkillLoad(liveLoad('deploy-demo-qa1', output))).toBe(true);
  });

  it.each([
    ['served', 'Skill "greet" is now active. Follow these instructions'],
    [
      'already loaded',
      'Skill "greet" is already loaded — its instructions are already in this conversation.',
    ],
    ['already active (older SDK)', 'Skill "greet" is already active for this turn.'],
  ])('keeps a %s skill', (_, output) => {
    expect(isUnappliedSkillLoad(liveLoad('greet', output))).toBe(false);
  });

  it('keeps a running call whose outcome has not arrived', () => {
    expect(isUnappliedSkillLoad(liveLoad('greet', undefined))).toBe(false);
    expect(isUnappliedSkillLoad(liveLoad('greet', ''))).toBe(false);
  });

  it('keeps the chip synthesized for a ~mention', () => {
    const [mention] = mentionSkillActions([], [{ name: 'greet' }], '2026-12-03');
    expect(isUnappliedSkillLoad(mention)).toBe(false);
  });

  it('ignores other skills-toolkit tools and other toolkits', () => {
    expect(isUnappliedSkillLoad({ ...liveLoad('greet', USER_ONLY), name: 'read_skill_file' })).toBe(false);
    expect(
      isUnappliedSkillLoad({ ...liveLoad('greet', USER_ONLY), toolMeta: { toolkit_name: 'jira' } }),
    ).toBe(false);
  });

  it('synthesizes the ~mention chip next to a load of that skill that served nothing', () => {
    const errored = { ...reloadedLoad('style-demo'), isError: true };
    expect(mentionSkillActions([errored], [{ name: 'style-demo' }], '2026-12-03')).toHaveLength(1);
    expect(mentionSkillActions([reloadedLoad('style-demo')], [{ name: 'style-demo' }], '2026-12-03')).toEqual(
      [],
    );
  });

  it('honours the reload flag', () => {
    expect(isUnappliedSkillLoad({ ...reloadedLoad('greet'), skillNotApplied: true })).toBe(true);
  });
});

describe('markUnappliedSkillLoads (reload)', () => {
  it('flags a stamped load the message never applied and keeps an applied one', () => {
    const [refused, served] = markUnappliedSkillLoads(
      [reloadedLoad('deploy-demo-qa1', 'trace_step_1'), reloadedLoad('Greet', 'trace_step_2')],
      [{ name: 'greet', skill_id: 4 }],
    );
    expect(refused.skillNotApplied).toBe(true);
    expect(served.skillNotApplied).toBeUndefined();
  });

  it('leaves everything alone when the message predates invoked_skills', () => {
    const actions = [reloadedLoad('deploy-demo-qa1')];
    expect(markUnappliedSkillLoads(actions, undefined)).toBe(actions);
  });

  it('keeps the identity, so ~mention chips are still synthesized next to a refused load', () => {
    const marked = markUnappliedSkillLoads([reloadedLoad('deploy-demo-qa1')], []);
    expect(hasUnresolvedSkillAction(marked)).toBe(false);
  });

  it('leaves unstamped legacy rows and non-skill actions alone', () => {
    const legacy = { id: 'trace_step_3', name: 'load_skill', toolMeta: SKILLS_META };
    const other = { id: 'trace_step_4', name: 'search', toolMeta: { toolkit_name: 'jira' } };
    const [a, b] = markUnappliedSkillLoads([legacy, other], []);
    expect(a.skillNotApplied).toBeUndefined();
    expect(b.skillNotApplied).toBeUndefined();
  });
});

describe('flagSupersededMentionSkillActions (live)', () => {
  const mention = () => mentionSkillActions([], [{ name: 'style-demo' }], '2026-12-03')[0];
  const visibleIds = actions =>
    flagSupersededMentionSkillActions(actions)
      .filter(action => !action.hiddenBySkillCall)
      .map(action => action.id);
  const load = (id, overrides) => ({ ...liveLoad('style-demo', undefined), id, ...overrides });
  const REFUSED = { toolOutputs: 'No skill named "style-demo" is available to this agent.' };
  const APPLIED = { toolOutputs: 'Skill "style-demo" is already loaded — its instructions are here.' };

  it('flags the chip in place, so positions of the steps after it never shift', () => {
    const actions = [mention(), load('run-1')];
    const flagged = flagSupersededMentionSkillActions(actions);
    expect(flagged.map(action => action.id)).toEqual(['mention-skill-style-demo', 'run-1']);
    expect(flagged[0].hiddenBySkillCall).toBe(true);
    expect(flagged[1]).toBe(actions[1]);
  });

  it('hides the chip while a load of its skill runs, so a Stop leaves one Skill chip', () => {
    expect(visibleIds([mention(), load('run-1')])).toEqual(['run-1']);
  });

  it('hides the chip once a load of its skill is in effect', () => {
    expect(visibleIds([mention(), load('run-1', APPLIED)])).toEqual(['run-1']);
  });

  it.each([
    ['refused', REFUSED],
    ['errored', { status: 'error', isError: true }],
  ])('shows the chip in place when the load is %s', (_, outcome) => {
    expect(visibleIds([mention(), load('run-1', outcome)])).toEqual(['mention-skill-style-demo', 'run-1']);
  });

  it.each([
    ['A refused, B running', [REFUSED, {}], ['run-1', 'run-2']],
    ['A refused, B applied', [REFUSED, APPLIED], ['run-1', 'run-2']],
    ['A applied, B refused', [APPLIED, REFUSED], ['run-1', 'run-2']],
    ['both refused', [REFUSED, REFUSED], ['mention-skill-style-demo', 'run-1', 'run-2']],
  ])('handles overlapping loads: %s', (_, [first, second], expected) => {
    expect(visibleIds([mention(), load('run-1', first), load('run-2', second)])).toEqual(expected);
  });

  it('hides the chip for a skill file call of that skill', () => {
    expect(
      visibleIds([mention(), { ...load('run-1', { toolOutputs: 'file body' }), name: 'read_skill_file' }]),
    ).toEqual(['run-1']);
  });

  it('keeps the chip of another skill and other toolkits alone', () => {
    const other = {
      id: 'run-2',
      name: 'search',
      toolInputs: { skill: 'style-demo' },
      toolMeta: { toolkit_name: 'jira' },
    };
    expect(visibleIds([mention(), { ...liveLoad('other', undefined), id: 'run-1' }, other])).toEqual([
      'mention-skill-style-demo',
      'run-1',
      'run-2',
    ]);
  });
});
