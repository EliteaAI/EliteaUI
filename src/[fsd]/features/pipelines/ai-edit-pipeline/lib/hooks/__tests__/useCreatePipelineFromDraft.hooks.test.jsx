// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useCreatePipelineFromDraft } from '../useCreatePipelineFromDraft.hooks';

const mocks = vi.hoisted(() => ({
  createApplication: vi.fn(),
  attachSkills: vi.fn(),
  refetchLimit: vi.fn(),
  setBlockNav: vi.fn(),
  navigate: vi.fn(),
  dispatch: vi.fn(),
  buildPayload: vi.fn(),
  order: [],
}));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/slices/pipeline', () => ({
  actions: { markPipelineSaved: () => ({ type: 'markPipelineSaved' }) },
}));
vi.mock('@/[fsd]/features/agent/lib/helpers', () => ({
  conversationStartersHelpers: { isConversationStartersLimitError: e => e?.limit === true },
}));
vi.mock('@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks', () => ({
  useRefetchConversationStartersLimit: () => mocks.refetchLimit,
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/constants', () => ({
  FlowEditorConstants: { ORIENTATION: { vertical: 'vertical' } },
}));
vi.mock('@/[fsd]/features/pipelines/lib/helpers/applicationCreatePayload.helpers', () => ({
  buildApplicationCreatePayload: args => {
    mocks.buildPayload(args);
    return { name: args.values.name };
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 2 }));
vi.mock('@/api/applications', () => ({ useApplicationCreateMutation: () => [mocks.createApplication] }));
vi.mock('@/common/constants', () => ({
  PrivateApplicationTabs: ['all'],
  SearchParams: { DestTab: 'tab', ViewMode: 'view' },
  ViewMode: { Owner: 'owner' },
}));
vi.mock('@/hooks/useNavBlocker', () => ({ default: () => ({ setBlockNav: mocks.setBlockNav }) }));
vi.mock('@/pages/Applications/useApplicationInitialValues', () => ({
  useCreateApplicationInitialValues: () => ({
    initialValues: { name: '', version_details: { llm_settings: { model: 'm' }, meta: { step_limit: 25 } } },
  }),
}));
vi.mock('@/routes', () => ({ default: { Pipelines: '/pipelines' } }));
vi.mock('../useAttachSkills.hooks', () => ({ useAttachSkills: () => mocks.attachSkills }));

const unwrapping = value => ({ unwrap: () => Promise.resolve(value) });

const DRAFT = {
  values: {
    name: 'Flow',
    description: 'd',
    pipeline_yaml: 'nodes: []',
    welcome_message: 'hi',
    conversation_starters: ['a'],
  },
  tools: [{ id: 5 }],
  skills: [{ id: 7 }],
};

const render = (formik = null) =>
  renderHook(() => useCreatePipelineFromDraft(), {
    wrapper: ({ children }) => createElement(FormikContext.Provider, { value: formik }, children),
  });

const run = async (hook, args = DRAFT) => {
  await act(async () => {
    await hook.result.current(args);
  });
  await act(async () => {
    vi.runAllTimers();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.order.length = 0;
  mocks.createApplication.mockReturnValue(unwrapping({ id: 9, name: 'Flow', version_details: { id: 90 } }));
  mocks.attachSkills.mockResolvedValue(undefined);
});

describe('useCreatePipelineFromDraft', () => {
  it('builds the payload from the create page defaults and the merged draft', async () => {
    await run(render());

    const { values, isPipeline, yamlCode, orientation } = mocks.buildPayload.mock.calls[0][0];
    expect(isPipeline).toBe(true);
    expect(yamlCode).toBe('nodes: []');
    expect(orientation).toBe('vertical');
    expect(values.version_details).toMatchObject({
      instructions: 'nodes: []',
      tools: [{ id: 5 }],
      welcome_message: 'hi',
      conversation_starters: ['a'],
      llm_settings: { model: 'm' },
      meta: { step_limit: 25 },
    });
    expect(mocks.createApplication).toHaveBeenCalledWith({ projectId: 2, name: 'Flow' });
  });

  it('keeps what the user set on the create page: tags, icon, step limit and notes', async () => {
    await run(render(), {
      ...DRAFT,
      formValues: {
        name: 'Typed name',
        version_details: {
          tags: [{ name: 'ops' }],
          notes: 'remember',
          meta: { icon_meta: { url: 'icon.png' }, step_limit: 40 },
        },
      },
    });

    const { values } = mocks.buildPayload.mock.calls[0][0];
    // The draft decides the name, the YAML and the other fields it generated
    expect(values.name).toBe('Flow');
    expect(values.version_details).toMatchObject({
      tags: [{ name: 'ops' }],
      notes: 'remember',
      meta: { icon_meta: { url: 'icon.png' }, step_limit: 40 },
      instructions: 'nodes: []',
      llm_settings: { model: 'm' },
    });
  });

  it('attaches the skills to the new version after the pipeline exists', async () => {
    mocks.createApplication.mockImplementation(() => {
      mocks.order.push('create');
      return unwrapping({ id: 9, name: 'Flow', version_details: { id: 90 } });
    });
    mocks.attachSkills.mockImplementation(async () => mocks.order.push('skills'));
    await run(render());

    expect(mocks.order).toEqual(['create', 'skills']);
    expect(mocks.attachSkills).toHaveBeenCalledWith([{ id: 7 }], 90);
  });

  it('releases the create form, then opens the new pipeline', async () => {
    const formik = { initialValues: { name: 'start' }, resetForm: vi.fn() };
    await run(render(formik));

    expect(formik.resetForm).toHaveBeenCalledWith({ values: { name: 'start' } });
    expect(mocks.setBlockNav).toHaveBeenCalledWith(false);
    expect(mocks.navigate.mock.calls[0][0].pathname).toBe('/pipelines/all/9');
    expect(mocks.navigate.mock.calls[0][1]).toMatchObject({ replace: true });
  });

  it('marks the pipeline as saved before the form is released, so the tab bar does not block the redirect', async () => {
    const formik = {
      initialValues: { name: 'start' },
      resetForm: vi.fn(() => mocks.order.push('release')),
    };
    mocks.dispatch.mockImplementation(action => mocks.order.push(action.type));
    await run(render(formik));

    expect(mocks.order.indexOf('markPipelineSaved')).toBeGreaterThanOrEqual(0);
    expect(mocks.order.indexOf('markPipelineSaved')).toBeLessThan(mocks.order.indexOf('release'));
  });

  it('does not mark the pipeline as saved when the create fails', async () => {
    mocks.createApplication.mockReturnValue({ unwrap: () => Promise.reject({ status: 400 }) });
    const hook = render();

    await act(async () => {
      await expect(hook.result.current(DRAFT)).rejects.toBeDefined();
    });

    expect(mocks.dispatch).not.toHaveBeenCalled();
  });

  it('opens the new pipeline from the list page, where there is no form', async () => {
    await run(render());

    expect(mocks.setBlockNav).toHaveBeenCalledWith(false);
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
  });

  it('does not attach skills or navigate when the create fails, and refreshes the starters limit', async () => {
    const error = { limit: true };
    mocks.createApplication.mockReturnValue({ unwrap: () => Promise.reject(error) });
    const hook = render();

    await act(async () => {
      await expect(hook.result.current(DRAFT)).rejects.toBe(error);
    });

    expect(mocks.refetchLimit).toHaveBeenCalledTimes(1);
    expect(mocks.attachSkills).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('does not refresh the starters limit on other errors', async () => {
    mocks.createApplication.mockReturnValue({ unwrap: () => Promise.reject({ status: 400 }) });
    const hook = render();

    await act(async () => {
      await expect(hook.result.current(DRAFT)).rejects.toBeDefined();
    });

    expect(mocks.refetchLimit).not.toHaveBeenCalled();
  });
});
