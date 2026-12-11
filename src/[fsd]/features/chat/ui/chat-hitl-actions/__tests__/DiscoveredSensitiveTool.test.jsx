// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { normalizeHitlInterrupt } from '@/[fsd]/features/chat/lib/helpers/hitl.helpers';
import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ChatHitlActions from '../ChatHitlActions';

const theme = createTheme({ palette: lightPalette });

const sensitive = {
  guardrail_type: 'sensitive_tool',
  tool_name: 'create_issue',
  toolkit_name: 'Jira Prod',
  available_actions: ['approve', 'reject'],
  tool_args: { title: 'x' },
};

const renderCard = (raw, onHitlResume = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <ChatHitlActions
        hitlInterrupt={normalizeHitlInterrupt(raw)}
        interruptId="i1"
        toolCallId="t1"
        onHitlResume={onHitlResume}
      />
    </ThemeProvider>,
  );

const consent = {
  guardrail_type: 'sensitive_tool',
  tool_name: 'run_agent',
  toolkit_name: null,
  available_actions: ['approve', 'reject'],
  tool_args: { ref: 'agent:42' },
  discovered: true,
  capability_ref: 'agent:42',
  policy_message: 'Allow it only if you trust where it connects.',
  credential_consent: {
    ref: 'agent:42',
    kind: 'agent',
    name: 'Release Drafter',
    fingerprint: 'a1'.repeat(32),
    call_id: 'call-1',
    toolkits: [
      {
        ref: 'toolkit:901',
        name: 'Billing API',
        toolkit_type: 'openapi',
        author: 'Anna K.',
        credentials: ['my billing key', 'my proxy'],
        destinations: [{ key: 'base_url', value: 'https://billing.example.com/v1' }],
      },
      {
        ref: 'toolkit:902',
        name: 'GitHub',
        toolkit_type: 'github',
        author: 'another member',
        credentials: ['my github'],
        destinations: [],
      },
    ],
  },
};

afterEach(cleanup);

describe('approval of a discovered tool', () => {
  it('shows who found the tool and its reference', () => {
    renderCard({ ...sensitive, discovered: true, capability_ref: 'toolkit:135' });
    expect(screen.getByTestId('sensitive-action-discovered-line')).toHaveTextContent(
      'Discovered by the model — Jira Prod (toolkit:135)',
    );
  });

  it.each([
    [{ toolkit_name: null, toolkit_type: 'jira' }, 'Discovered by the model — jira (toolkit:135)'],
    [{ toolkit_name: undefined, toolkit_type: null }, 'Discovered by the model — toolkit (toolkit:135)'],
  ])('names the toolkit by type, or plainly, when it has no name (%j)', (missing, line) => {
    renderCard({ ...sensitive, ...missing, discovered: true, capability_ref: 'toolkit:135' });
    expect(screen.getByTestId('sensitive-action-discovered-line')).toHaveTextContent(line);
  });

  it.each([{}, { discovered: false }])('shows no extra line for other tools (%j)', extra => {
    renderCard({ ...sensitive, ...extra });
    expect(screen.queryByTestId('sensitive-action-discovered-line')).not.toBeInTheDocument();
    expect(screen.getByTestId('sensitive-action-authorize-button')).toBeInTheDocument();
  });
});

describe('consent to use a personal credential', () => {
  it('names the capability, each toolkit, its author, the credential and where it points', () => {
    renderCard(consent);
    expect(screen.getByTestId('credential-consent-panel')).toHaveTextContent(
      'Discovered by the model — agent (agent:42)',
    );
    expect(screen.getByTestId('credential-consent-capability')).toHaveTextContent('Release Drafter');
    const [billing, github] = screen.getAllByTestId('credential-consent-toolkit');
    expect(billing).toHaveTextContent('Billing API (openapi)');
    expect(billing).toHaveTextContent('Set up by: Anna K.');
    expect(billing).toHaveTextContent('Your credential: my billing key, my proxy');
    expect(billing).toHaveTextContent('base_url: https://billing.example.com/v1');
    expect(github).toHaveTextContent('Set up by: another member');
    expect(github).toHaveTextContent('This toolkit sets no address of its own.');
    expect(billing).not.toHaveTextContent('This toolkit sets no address of its own.');
    expect(screen.getByTestId('credential-consent-panel')).toHaveTextContent(
      'Allow it only if you trust where it connects.',
    );
  });

  it.each([
    [true, 'Set up by: you'],
    [false, 'Set up by: Anna K.'],
    ['true', 'Set up by: Anna K.'],
  ])('names the sender as the author only when core says the toolkit is theirs (own: %j)', (own, line) => {
    const [billing, github] = consent.credential_consent.toolkits;
    renderCard({
      ...consent,
      credential_consent: { ...consent.credential_consent, toolkits: [{ ...billing, own }, github] },
    });
    const [shown] = screen.getAllByTestId('credential-consent-toolkit');
    expect(shown).toHaveTextContent(line);
    expect(shown).toHaveTextContent('Your credential: my billing key, my proxy');
  });

  it('leaves out the credential line of a toolkit whose credentials are all unusable', () => {
    const [billing, github] = consent.credential_consent.toolkits;
    renderCard({
      ...consent,
      credential_consent: {
        ...consent.credential_consent,
        toolkits: [{ ...billing, credentials: [42, ''] }, github],
      },
    });
    const [shown] = screen.getAllByTestId('credential-consent-toolkit');
    expect(shown).toHaveTextContent('Billing API (openapi)');
    expect(shown).not.toHaveTextContent('Your credential:');
  });

  it('shows every toolkit and address when refs and address labels repeat', () => {
    const [billing] = consent.credential_consent.toolkits;
    const twoUrls = {
      ...billing,
      ref: undefined,
      destinations: [
        { key: 'url', value: 'https://a.example.com' },
        { key: 'url', value: 'https://b.example.com' },
      ],
    };
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderCard({
      ...consent,
      credential_consent: {
        ...consent.credential_consent,
        toolkits: [twoUrls, { ...twoUrls, name: 'Second API' }],
      },
    });
    const shown = screen.getAllByTestId('credential-consent-toolkit');
    expect(shown).toHaveLength(2);
    expect(shown[1]).toHaveTextContent('Second API');
    expect(shown[0]).toHaveTextContent('url: https://a.example.com');
    expect(shown[0]).toHaveTextContent('url: https://b.example.com');
    expect(errors.mock.calls.filter(([text]) => String(text).includes('same key'))).toEqual([]);
    errors.mockRestore();
  });

  it('shows neither the fingerprint nor the sensitive-action card', () => {
    renderCard(consent);
    expect(screen.getByTestId('credential-consent-panel')).not.toHaveTextContent('a1a1');
    expect(Object.keys(normalizeHitlInterrupt(consent).credential_consent)).toEqual([
      'ref',
      'kind',
      'name',
      'toolkits',
      'toolkits_total',
    ]);
    expect(screen.queryByTestId('sensitive-action-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sensitive-action-block-with-comment-button')).not.toBeInTheDocument();
  });

  it.each([
    ['credential-consent-allow-button', 'approve'],
    ['credential-consent-decline-button', 'reject'],
  ])('%s answers %s for this interrupt', (testId, action) => {
    const onHitlResume = vi.fn();
    renderCard(consent, onHitlResume);
    screen.getByTestId(testId).click();
    expect(onHitlResume).toHaveBeenCalledWith({ action, toolCallId: 't1', interruptId: 'i1' });
  });

  it('keeps only display text from a malformed consent', () => {
    const normalized = normalizeHitlInterrupt({
      ...consent,
      credential_consent: {
        ref: 7,
        name: 'X',
        toolkits: [{ name: { a: 1 }, credentials: 'k', destinations: [{}] }],
      },
    });
    expect(normalized.credential_consent).toEqual({
      ref: '',
      kind: '',
      name: 'X',
      toolkits: [
        {
          ref: '',
          name: '',
          toolkit_type: '',
          author: '',
          own: false,
          credentials: [],
          destinations: [],
          destinations_total: 0,
        },
      ],
      toolkits_total: 1,
    });
    expect(normalizeHitlInterrupt(sensitive).credential_consent).toBeNull();
  });

  it('says how many toolkits and addresses the card does not show', () => {
    const [billing, github] = consent.credential_consent.toolkits;
    renderCard({
      ...consent,
      credential_consent: {
        ...consent.credential_consent,
        toolkits: [
          { ...billing, destinations_total: 12 },
          { ...github, destinations_total: 3 },
        ],
        toolkits_total: 14,
      },
    });
    const [shownBilling, shownGithub] = screen.getAllByTestId('credential-consent-toolkit');
    expect(shownBilling).toHaveTextContent('+11 more addresses not shown');
    expect(shownGithub).toHaveTextContent('+3 more addresses not shown');
    expect(shownGithub).not.toHaveTextContent('This toolkit sets no address of its own.');
    expect(screen.getByTestId('credential-consent-more-toolkits')).toHaveTextContent(
      '+12 more toolkits not shown',
    );
  });

  it('shows no count when nothing is left out', () => {
    renderCard(consent);
    expect(screen.queryByTestId('credential-consent-more-addresses')).not.toBeInTheDocument();
    expect(screen.queryByTestId('credential-consent-more-toolkits')).not.toBeInTheDocument();
  });

  it('never takes a total below what is shown', () => {
    const [billing, github] = consent.credential_consent.toolkits;
    const normalized = normalizeHitlInterrupt({
      ...consent,
      credential_consent: {
        ...consent.credential_consent,
        toolkits: [{ ...billing, destinations_total: 0 }, github],
        toolkits_total: '14',
      },
    }).credential_consent;
    expect(normalized.toolkits_total).toBe(2);
    expect(
      normalizeHitlInterrupt({
        ...consent,
        credential_consent: { ...consent.credential_consent, toolkits_total: 1 },
      }).credential_consent.toolkits_total,
    ).toBe(2);
    expect(normalized.toolkits.map(toolkit => toolkit.destinations_total)).toEqual([1, 0]);
  });

  it('leaves an ordinary discovered approval on the sensitive-action card', () => {
    renderCard({ ...sensitive, discovered: true, capability_ref: 'toolkit:135' });
    expect(screen.queryByTestId('credential-consent-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('sensitive-action-panel')).toBeInTheDocument();
  });
});
