// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChatParticipantType, PUBLIC_PROJECT_ID } from '@/common/constants';
import { cleanup, render } from '@testing-library/react';

import ParticipantStatusRunner from '../ParticipantStatusRunner';

const validation = vi.hoisted(() => ({ current: { hasMisconfigurationErrors: false }, storedLogin: {} }));
const storedLoginArgs = vi.hoisted(() => ({ current: null }));

vi.mock('@/[fsd]/features/chat/participants/lib/hooks', () => ({
  useParticipantValidation: () => validation.current,
  useParticipantMcpStatus: () => ({}),
  useParticipantToolAvailability: () => ({ someToolsAreUnavailable: false, blockedToolkitNames: [] }),
  useParticipantStoredLogin: args => {
    storedLoginArgs.current = args;
    return validation.storedLogin;
  },
  useParticipantOpenApiOAuth: () => ({}),
}));

const skill = (projectId, overrides = {}) => ({
  entity_name: ChatParticipantType.Skills,
  entity_meta: { id: 5, project_id: projectId },
  entity_settings: { version_id: 41 },
  meta: { name: 'writer', is_available: true },
  ...overrides,
});

const statusOf = (participant, originalDetails, hasFetchedDetails = true) => {
  const setParticipantStatus = vi.fn();
  render(
    <ParticipantStatusRunner
      cacheKey="key"
      participant={participant}
      originalDetails={originalDetails}
      hasFetchedDetails={hasFetchedDetails}
      setParticipantStatus={setParticipantStatus}
      updateDetails={vi.fn()}
    />,
  );
  return setParticipantStatus.mock.calls.at(-1)[1];
};

describe('ParticipantStatusRunner skill states', () => {
  afterEach(() => cleanup());

  it('keeps an available skill enabled and error free', () => {
    const status = statusOf(skill(2), { id: 5, versions: [{ id: 41 }] });

    expect(status).toMatchObject({
      hasError: false,
      shouldDisableThisItem: false,
      isSkillGone: false,
      isSkillVersionUnavailable: false,
    });
  });

  it('flags a skill without any version left as gone, not as a published agent', () => {
    const status = statusOf(skill(PUBLIC_PROJECT_ID), {});

    expect(status).toMatchObject({ hasError: true, isSkillGone: true, isPublishedAgentGone: false });
  });

  it('flags a pinned version that is no longer listed', () => {
    const status = statusOf(skill(PUBLIC_PROJECT_ID), { id: 5, versions: [{ id: 42 }] });

    expect(status).toMatchObject({
      hasError: true,
      isSkillVersionUnavailable: true,
      isVersionUnavailable: false,
    });
  });

  it('trusts the backend availability before the details arrive', () => {
    const status = statusOf(skill(2, { meta: { name: 'writer', is_available: false } }), {}, false);

    expect(status).toMatchObject({ hasError: true, isSkillVersionUnavailable: true, isSkillGone: false });
  });
});

describe('ParticipantStatusRunner sign-in-only validation (#7585)', () => {
  afterEach(() => {
    validation.current = { hasMisconfigurationErrors: false };
    cleanup();
  });

  it('publishes a sign-in-only participant as still warned but able to chat', () => {
    const connectionNotice = {
      message: 'Sign in to Dataverse to connect this credential.',
      requiresAuthorization: true,
    };
    validation.current = { hasMisconfigurationErrors: true, connectionNotice, signInOnly: true };

    const status = statusOf(
      {
        entity_name: ChatParticipantType.Applications,
        entity_meta: { id: 222, project_id: 2 },
        entity_settings: {},
      },
      { id: 222, versions: [{ id: 338 }] },
    );

    expect(status).toMatchObject({
      hasError: true,
      hasMisconfigurationErrors: true,
      signInOnly: true,
      connectionNotice,
    });
  });
});

describe('ParticipantStatusRunner stored login (#7494)', () => {
  afterEach(() => {
    validation.current = { hasMisconfigurationErrors: false };
    validation.storedLogin = {};
    cleanup();
  });

  const agent = { entity_name: ChatParticipantType.Applications, entity_meta: { id: 1, project_id: 2 } };

  it('hands the credentials validation rejected to the stored login state', () => {
    const authorizationErrors = [{ configuration_title: 'mail', configuration_type: 'outlook' }];
    validation.current = { hasMisconfigurationErrors: true, signInOnly: true, authorizationErrors };

    statusOf(agent, {});

    expect(storedLoginArgs.current.authorizationErrors).toBe(authorizationErrors);
  });

  it('puts the way to validate again in the status, with whether a sign-in is all that is missing', () => {
    const revalidate = vi.fn();
    validation.current = { hasMisconfigurationErrors: true, signInOnly: true };
    validation.storedLogin = {
      storedLoginLoggedOut: { toolkitType: 'outlook', label: 'Outlook' },
      revalidate,
    };

    const status = statusOf(agent, {});

    expect(status).toMatchObject({ hasError: true, signInOnly: true, onStoredLoginChange: revalidate });
  });
});
