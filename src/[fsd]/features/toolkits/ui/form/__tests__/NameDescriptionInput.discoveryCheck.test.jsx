// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import NameDescriptionInput from '../NameDescriptionInput';

const api = vi.hoisted(() => ({
  check: undefined,
  isError: false,
  queryArgs: undefined,
  queryOptions: undefined,
}));

vi.mock('@/[fsd]/features/settings/api', () => ({
  useDiscoveryCheckQuery: (queryArgs, queryOptions) => {
    api.queryArgs = queryArgs;
    api.queryOptions = queryOptions;
    return { currentData: api.check, isError: api.isError };
  },
}));
vi.mock('@/[fsd]/features/settings/ui/discoverability', () => ({
  DiscoveryCheckNotice: props => (
    <div
      data-testid="discovery-check-notice"
      data-entity-type={props.entityType}
      data-entity-id={props.entityId}
      data-refresh-key={props.refreshKey}
    />
  ),
  DiscoverySwitch: props => (
    <div
      data-testid="discovery-switch"
      data-toolkit-id={props.toolkitId}
      data-disabled={String(Boolean(props.disabled))}
    />
  ),
}));
// A type whose schema has its own name property, so the form hides Description
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useToolkitNameProp: () => ({ toolkitNameProp: 'repository', nameIsRequired: false }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFieldFocus: () => ({ toggleFieldFocus: vi.fn(), isFocused: () => false }),
  useSelectedProjectId: () => 2,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: { StyledInputEnhancer: props => <div data-testid={props.inputProps['data-testid']} /> },
  Text: { CharacterCounter: () => null },
}));
vi.mock('@/[fsd]/shared/ui/icon', () => ({ EntityIcon: () => null }));
vi.mock('@/hooks/toolkit/useIconMetaTooltipType.js', () => ({ useIconMetaTooltipType: () => null }));

const renderInput = (props = {}) => {
  const editField = vi.fn();
  render(
    <NameDescriptionInput
      type="github"
      name="GitHub"
      description="gh"
      editField={editField}
      toolkitId={36}
      showDiscoveryCheck
      discoveryCheckRefreshKey="GitHub|gh"
      {...props}
    />,
  );
  return editField;
};

describe('toolkit name and description block with the discovery check', () => {
  beforeEach(() => {
    api.check = undefined;
    api.isError = false;
  });
  afterEach(cleanup);

  it('keeps Description hidden for a type that hides it while the check does not fail', () => {
    api.check = { state: 'pending', kind: 'toolkit' };
    renderInput();
    expect(screen.queryByTestId('toolkit-form-description-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('discovery-check-notice')).toBeInTheDocument();
  });

  it('shows Description for that type while the toolkit needs rework', () => {
    api.check = { state: 'needs_rework', kind: 'toolkit' };
    renderInput();
    expect(screen.getByTestId('toolkit-form-description-input')).toBeInTheDocument();
  });

  it('keeps Description hidden when the check could not be read', () => {
    api.check = { state: 'needs_rework', kind: 'toolkit' };
    api.isError = true;
    renderInput();
    expect(screen.queryByTestId('toolkit-form-description-input')).not.toBeInTheDocument();
  });

  it('offers the auto-discovery switch of the saved toolkit, read-only with the form', () => {
    renderInput({ disabled: true });

    expect(screen.getByTestId('discovery-switch').dataset).toMatchObject({
      toolkitId: '36',
      disabled: 'true',
    });
  });

  it('offers no auto-discovery switch for a toolkit that is not saved yet', () => {
    renderInput({ toolkitId: undefined });

    expect(screen.queryByTestId('discovery-switch')).not.toBeInTheDocument();
  });

  it('hands the notice the saved toolkit', () => {
    api.check = { state: 'needs_rework', kind: 'toolkit' };
    renderInput({ disabled: false });

    const notice = screen.getByTestId('discovery-check-notice');
    expect(api.queryArgs).toEqual({ projectId: 2, entityType: 'toolkit', entityId: 36 });
    expect(notice.dataset).toMatchObject({
      entityType: 'toolkit',
      entityId: '36',
      refreshKey: 'GitHub|gh',
    });
  });

  it.each([
    ['the chat-side editor, which does not ask for it', { showDiscoveryCheck: false }],
    ['a toolkit that is not saved yet', { toolkitId: undefined }],
  ])('reads no check and shows no notice in %s', (_case, props) => {
    api.check = { state: 'needs_rework', kind: 'toolkit' };
    renderInput(props);
    expect(api.queryOptions.skip).toBe(true);
    expect(screen.queryByTestId('discovery-check-notice')).not.toBeInTheDocument();
  });
});
