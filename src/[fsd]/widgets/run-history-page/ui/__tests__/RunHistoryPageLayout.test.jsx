// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import RunHistoryPageLayout from '../RunHistoryPageLayout';

const breadcrumbProps = vi.hoisted(() => ({ current: null }));

vi.mock('@/[fsd]/features/settings', () => ({
  DrawerPageHeader: ({ title }) => <div data-testid="header">{title}</div>,
}));

vi.mock('@/[fsd]/shared/ui/breadcrumbs', () => ({
  default: props => {
    breadcrumbProps.current = props;
    return <span data-testid="crumbs" />;
  },
}));

afterEach(() => cleanup());

describe('RunHistoryPageLayout', () => {
  it('puts the breadcrumbs in the header and the page below it', () => {
    render(
      <RunHistoryPageLayout>
        <span data-testid="body" />
      </RunHistoryPageLayout>,
    );

    expect(screen.getByTestId('header')).toContainElement(screen.getByTestId('crumbs'));
    expect(screen.getByTestId('body')).toBeInTheDocument();
  });

  it('gives the breadcrumbs the entity name and the label of the current page', () => {
    render(
      <RunHistoryPageLayout
        entityName="My skill"
        currentLabel="01-08-2026, 10:00 AM"
      >
        <span />
      </RunHistoryPageLayout>,
    );

    expect(breadcrumbProps.current).toEqual({
      entityName: 'My skill',
      currentLabel: '01-08-2026, 10:00 AM',
    });
  });
});
