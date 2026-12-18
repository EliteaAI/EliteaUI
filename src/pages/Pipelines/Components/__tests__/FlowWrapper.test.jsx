// @vitest-environment jsdom
import { createRef, forwardRef } from 'react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render } from '@testing-library/react';

import FlowWrapper from '../FlowWrapper';

const mocks = vi.hoisted(() => ({ editorProps: null, editorRef: null }));

vi.mock('@/[fsd]/features/pipelines/flow-editor/ui', () => {
  const FlowEditor = forwardRef((props, ref) => {
    mocks.editorProps = props;
    mocks.editorRef = ref;
    return null;
  });
  FlowEditor.displayName = 'FlowEditor';
  return { FlowEditor };
});
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useIsSmallWindow: () => ({ isSmallWindow: false }) }));
vi.mock('@/common/constants.js', () => ({ PipelineEditorMode: { Flow: 'flow' } }));
vi.mock('@xyflow/react', () => ({ ReactFlowProvider: ({ children }) => children }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.editorProps = null;
});
afterEach(cleanup);

describe('FlowWrapper', () => {
  it('lets the editor be edited and shows full cards by default', () => {
    render(<FlowWrapper mode="flow" />);

    expect(mocks.editorProps.readOnly).toBe(false);
    expect(mocks.editorProps.miniCardsOnly).toBe(false);
  });

  it('hands the read-only and mini-cards switches of the AI wizard on to the editor', () => {
    render(
      <FlowWrapper
        mode="flow"
        readOnly
        miniCardsOnly
      />,
    );

    expect(mocks.editorProps.readOnly).toBe(true);
    expect(mocks.editorProps.miniCardsOnly).toBe(true);
  });

  it('passes the other props and the ref on', () => {
    const ref = createRef();
    const onNodeIssuesChange = vi.fn();
    render(
      <FlowWrapper
        ref={ref}
        mode="flow"
        disabled
        isVisible={false}
        onNodeIssuesChange={onNodeIssuesChange}
      />,
    );

    expect(mocks.editorRef).toBe(ref);
    expect(mocks.editorProps.disabled).toBe(true);
    expect(mocks.editorProps.isVisible).toBe(false);
    expect(mocks.editorProps.onNodeIssuesChange).toBe(onNodeIssuesChange);
  });
});
