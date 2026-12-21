// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useCreateAgentFromDraft } from '../useCreateAgentFromDraft.hooks';

const mocks = vi.hoisted(() => ({
  createApplication: vi.fn(),
  associateToolkit: vi.fn(),
  updateRelation: vi.fn(),
  fetchDetails: vi.fn(),
  attachSkills: vi.fn(),
  refetchLimit: vi.fn(),
  setBlockNav: vi.fn(),
  navigate: vi.fn(),
  toastWarning: vi.fn(),
  variableNames: [],
  order: [],
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/[fsd]/entities/version', () => ({ LATEST_VERSION_NAME: 'latest' }));
vi.mock('@/[fsd]/features/agent/lib/helpers', () => ({
  conversationStartersHelpers: { isConversationStartersLimitError: e => e?.limit === true },
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  AutoRoutingConstants: { MODEL_SURFACES: { agent: 'agent' } },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastWarning: mocks.toastWarning }),
}));
vi.mock('@/[fsd]/shared/lib/utils', () => ({
  defaultModelForSurface: () => ({ model_name: 'm' }),
  generateLLMSettings: () => ({ model_name: 'm' }),
}));
vi.mock('@/api', () => ({
  useApplicationCreateMutation: () => [mocks.createApplication],
  useLazyApplicationDetailsQuery: () => [mocks.fetchDetails],
  useListModelsQuery: () => ({ data: { items: [] } }),
  useToolkitAssociateMutation: () => [mocks.associateToolkit],
  useUpdateApplicationRelationMutation: () => [mocks.updateRelation],
}));
vi.mock('@/common/applicationUtils', () => ({ filterEmptyStrings: list => (list || []).filter(Boolean) }));
vi.mock('@/common/constants', () => ({
  PrivateApplicationTabs: ['all'],
  SearchParams: { DestTab: 'tab', ViewMode: 'view' },
  ViewMode: { Owner: 'owner' },
}));
vi.mock('@/common/utils', () => ({
  buildErrorMessage: () => 'err',
  contextResolver: () => mocks.variableNames,
}));
vi.mock('@/hooks/application/useAgentPipelineAssociation', () => ({ mapAssociationError: () => 'mapped' }));
vi.mock('@/hooks/useNavBlocker', () => ({ default: () => ({ setBlockNav: mocks.setBlockNav }) }));
vi.mock('@/routes', () => ({ default: { Applications: '/agents' } }));
vi.mock('../useAttachSuggestedSkills.hooks', () => ({ useAttachSuggestedSkills: () => mocks.attachSkills }));
vi.mock('../useConversationStartersLimit.hooks', () => ({
  useRefetchConversationStartersLimit: () => mocks.refetchLimit,
}));

const unwrapping = value => ({ unwrap: () => Promise.resolve(value) });

const VALUES = {
  values: {
    name: ' Bot ',
    description: 'd',
    instructions: 'i',
    welcome_message: 'w',
    conversation_starters: ['a', ''],
  },
  selected: { toolkits: [], applications: [], skills: [] },
};

const render = (options, formik = null) =>
  renderHook(() => useCreateAgentFromDraft(options), {
    wrapper: ({ children }) => createElement(FormikContext.Provider, { value: formik }, children),
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.order.length = 0;
  mocks.variableNames = [];
  mocks.createApplication.mockReturnValue(unwrapping({ id: 9, name: 'Bot', version_details: { id: 90 } }));
  mocks.attachSkills.mockResolvedValue([]);
});

const run = async (hook, args = VALUES) => {
  await act(async () => {
    await hook.result.current(args);
  });
  await act(async () => {
    vi.runAllTimers();
  });
};

describe('useCreateAgentFromDraft', () => {
  it('creates the agent with the trimmed name and the filled starters', async () => {
    const hook = render();
    await run(hook);

    const payload = mocks.createApplication.mock.calls[0][0];
    expect(payload.projectId).toBe(2);
    expect(payload.name).toBe('Bot');
    expect(payload.versions[0].conversation_starters).toEqual(['a']);
    expect(payload.versions[0].tools).toEqual([]);
  });

  it('keeps the tags, icon and step limit the user set on the create page', async () => {
    const hook = render();
    await run(hook, {
      ...VALUES,
      formValues: {
        version_details: {
          tags: [{ name: 'support' }],
          meta: { icon_meta: { url: 'icon.png' }, step_limit: 40 },
        },
      },
    });

    const version = mocks.createApplication.mock.calls[0][0].versions[0];
    expect(version.tags).toEqual([{ name: 'support' }]);
    expect(version.meta).toEqual({ icon_meta: { url: 'icon.png' }, step_limit: 40 });
  });

  it('keeps the values of the variables the user set on the create page', async () => {
    mocks.variableNames = ['team', 'tone'];
    const hook = render();
    await run(hook, {
      ...VALUES,
      formValues: { version_details: { variables: [{ name: 'team', value: 'payments' }] } },
    });

    expect(mocks.createApplication.mock.calls[0][0].versions[0].variables).toEqual([
      { name: 'team', value: 'payments' },
      { name: 'tone', value: '' },
    ]);
  });

  it('drops a variable that is no longer in the instructions and starts new ones empty', async () => {
    mocks.variableNames = ['tone'];
    const hook = render();
    await run(hook, {
      ...VALUES,
      formValues: { version_details: { variables: [{ name: 'team', value: 'payments' }] } },
    });

    expect(mocks.createApplication.mock.calls[0][0].versions[0].variables).toEqual([
      { name: 'tone', value: '' },
    ]);
  });

  it('releases the create form before opening the new agent when there is no callback', async () => {
    const formik = { initialValues: { name: '' }, resetForm: vi.fn() };
    const hook = render({}, formik);
    await run(hook);

    expect(formik.resetForm).toHaveBeenCalledWith({ values: { name: '' } });
    expect(mocks.setBlockNav).toHaveBeenCalledWith(false);
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(mocks.navigate.mock.calls[0][0].pathname).toBe('/agents/all/9');
    expect(mocks.navigate.mock.calls[0][1]).toMatchObject({ replace: true });
  });

  it('opens the new agent from the list page, where there is no form', async () => {
    const hook = render();
    await run(hook);

    expect(mocks.setBlockNav).toHaveBeenCalledWith(false);
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
  });

  it('hands the agent to the callback last, without resetting the form or navigating', async () => {
    const formik = { initialValues: {}, resetForm: vi.fn() };
    const onAgentCreated = vi.fn(() => mocks.order.push('callback'));
    mocks.attachSkills.mockImplementation(async () => mocks.order.push('skills'));
    const hook = render({ onAgentCreated }, formik);
    await run(hook, { ...VALUES, selected: { toolkits: [], applications: [], skills: [{ id: 1 }] } });

    expect(mocks.order).toEqual(['skills', 'callback']);
    expect(onAgentCreated).toHaveBeenCalledWith({ id: 9, name: 'Bot', version_details: { id: 90 } });
    expect(formik.resetForm).not.toHaveBeenCalled();
    expect(mocks.setBlockNav).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('associates the selected toolkits and applications with the new version', async () => {
    mocks.associateToolkit.mockReturnValue(unwrapping({}));
    mocks.fetchDetails.mockResolvedValue({ data: { version_details: { id: 55 } } });
    mocks.updateRelation.mockReturnValue(unwrapping({}));
    const hook = render();
    await run(hook, {
      ...VALUES,
      selected: { toolkits: [{ id: 3 }], applications: [{ id: 4 }], skills: [] },
    });

    expect(mocks.associateToolkit).toHaveBeenCalledWith(
      expect.objectContaining({ toolkitId: 3, entity_version_id: 90, entity_id: 9, has_relation: true }),
    );
    expect(mocks.updateRelation).toHaveBeenCalledWith(
      expect.objectContaining({ selectedApplicationId: 4, application_id: 9, version_id: 90 }),
    );
  });

  it('refetches the starters limit and rethrows when the limit was exceeded', async () => {
    const error = { limit: true };
    mocks.createApplication.mockReturnValue({ unwrap: () => Promise.reject(error) });
    const hook = render();

    await expect(hook.result.current(VALUES)).rejects.toBe(error);
    expect(mocks.refetchLimit).toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
