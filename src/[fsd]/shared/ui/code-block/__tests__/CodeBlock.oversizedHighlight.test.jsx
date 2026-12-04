// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useCheckIsBlockEditing: () => ({ isBlockEditing: false, blockId: 'block' }),
  useToast: () => ({ toastInfo: vi.fn() }),
}));
vi.mock('@/components/MarkdownTableBlock', () => ({ useShouldDisableEditCanvas: () => false }));
vi.mock('@/hooks/chat/useCopyEventHandlers', () => ({
  default: () => ({ onClickCopy: vi.fn(), onClickDownload: vi.fn() }),
}));

const { default: CodeBlock } = await import('../CodeBlock');

const theme = createTheme({ palette: lightPalette });

const wholeCsvFileAsOneChunkSearchResult = () =>
  JSON.stringify([{ page_content: 'id,name,city\n1,Alice,Paris\n'.repeat(1_500_000), score: 0.42 }], null, 2);

describe('CodeBlock with content too large for the syntax highlighter', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the content as plain text instead of crashing the surrounding content', () => {
    const text = wholeCsvFileAsOneChunkSearchResult();

    render(
      <ThemeProvider theme={theme}>
        <div data-testid="sibling">rest of the chat</div>
        <CodeBlock markedToken={{ lang: 'json', text }} />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('sibling')).toBeInTheDocument();
    expect(document.querySelector('pre').textContent).toContain('"score": 0.42');
  });
});
