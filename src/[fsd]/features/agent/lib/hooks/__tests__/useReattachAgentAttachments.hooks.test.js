// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useReattachAgentAttachments } from '../useReattachAgentAttachments.hooks';

const mocks = vi.hoisted(() => ({
  associateToolkit: vi.fn(),
  updateApplicationRelation: vi.fn(),
  updateSkillRelation: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock('@/[fsd]/features/skill/api', () => ({
  useUpdateSkillRelationMutation: () => [mocks.updateSkillRelation],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastWarning: mocks.toastWarning }),
}));
vi.mock('@/api', () => ({
  useToolkitAssociateMutation: () => [mocks.associateToolkit],
  useUpdateApplicationRelationMutation: () => [mocks.updateApplicationRelation],
}));

const ok = () => ({ unwrap: () => Promise.resolve({}) });
const fail = () => ({ unwrap: () => Promise.reject(new Error('no')) });

const toolkit = { kind: 'toolkit', toolkitId: 8, entityId: 2, versionId: 50, selectedTools: ['a', 'b'] };
const application = {
  kind: 'application',
  applicationId: 7,
  applicationProjectId: 9,
  applicationVersionId: 70,
  entityId: 2,
  versionId: 50,
};
const skill = { kind: 'skill', skillId: 4, skillProjectId: 3, skillVersionId: 11, versionId: 50 };

const run = entries => renderHook(() => useReattachAgentAttachments()).result.current(entries);

describe('useReattachAgentAttachments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.associateToolkit.mockImplementation(ok);
    mocks.updateApplicationRelation.mockImplementation(ok);
    mocks.updateSkillRelation.mockImplementation(ok);
  });

  it('attaches a toolkit again with the tools it had selected', async () => {
    await run([toolkit]);

    expect(mocks.associateToolkit).toHaveBeenCalledWith({
      projectId: 3,
      toolkitId: 8,
      entity_version_id: 50,
      entity_id: 2,
      entity_type: 'agent',
      has_relation: true,
      selected_tools: ['a', 'b'],
    });
  });

  it('attaches an agent or pipeline and a skill again', async () => {
    await run([application, skill]);

    expect(mocks.updateApplicationRelation).toHaveBeenCalledWith({
      projectId: 9,
      selectedApplicationId: 7,
      selectedVersionId: 70,
      application_id: 2,
      version_id: 50,
      has_relation: true,
    });
    expect(mocks.updateSkillRelation).toHaveBeenCalledWith({
      projectId: 3,
      skillId: 4,
      entity_version_id: 50,
      skill_version_id: 11,
      has_relation: true,
    });
  });

  it('does nothing without entries', async () => {
    await run([]);

    expect(mocks.associateToolkit).not.toHaveBeenCalled();
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  it('warns once about what could not be added back and never throws', async () => {
    mocks.associateToolkit.mockImplementation(fail);
    mocks.updateSkillRelation.mockImplementation(fail);

    await expect(run([toolkit, application, skill])).resolves.toBeUndefined();

    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);
    expect(mocks.toastWarning).toHaveBeenCalledWith(expect.stringContaining('2 tool(s) removed by AI'));
  });
});
