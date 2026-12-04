import { describe, expect, it, vi } from 'vitest';

import { enhanceToolkitData, prettifyToolkitConversation } from '../toolkits.helpers';

vi.mock('@/common/toolkitUtils', () => ({ getToolIconByType: vi.fn() }));
vi.mock('@/common/constants', () => ({ BLOCKED_TOOLKITS: [] }));
vi.mock('@/pages/Applications/Components/Tools/consts', () => ({
  ToolTypes: { application: { value: 'application' } },
}));
vi.mock('@/[fsd]/features/credentials', () => ({
  CredentialNameHelpers: { extraCredentialName: name => name },
}));
vi.mock('@/[fsd]/shared/lib/helpers', async () => {
  const { getToolkitSchema, isLocalMcpToolkit } = await vi.importActual(
    '@/[fsd]/shared/lib/helpers/mcp.helpers',
  );
  return { getToolkitSchema, isLocalMcpToolkit };
});

const conversationWith = content => [
  {
    message_items: [{ item_details: { content } }],
  },
];

const prettify = content =>
  prettifyToolkitConversation(conversationWith(content))[0].message_items[0].item_details.content;

describe('prettifyToolkitConversation — tool call messages', () => {
  it('renders JSON-formatted parameters structured', () => {
    const params = {
      index_name: 'docs',
      clean_index: false,
      cql: null,
      chunking_config: { '.md': { max_tokens: 512 } },
    };
    const message = `Calling tool 'index_data' with parameters: ${JSON.stringify(params)}`;

    const result = prettify(message);

    expect(result).toBe(`Calling 'index_data' with parameters:\n\n\n${JSON.stringify(params, null, 2)}\n`);
  });

  it('still parses the legacy k=v format', () => {
    const message = "Calling tool 'search_index' with parameters: query='release status', limit=5, cql=None";

    const result = prettify(message);

    expect(result).toContain('"query": "release status"');
    expect(result).toContain('"limit": 5');
    expect(result).toContain('"cql": null');
  });

  it('salvages Python-repr dict values persisted before the JSON write-side fix', () => {
    const message =
      "Calling tool 'index_data' with parameters: branch=None, clean_index=True, " +
      "chunking_config={'.png': {'max_tokens': 512, 'strategy': None}}";

    const result = prettify(message);

    expect(result).toContain('"branch": null');
    expect(result).toContain('"clean_index": true');
    expect(result).toContain('"max_tokens": 512');
    expect(result).toContain('"strategy": null');
    expect(result).not.toContain("'.png'");
  });

  it('never rewrites None/True/False inside quoted user text while salvaging', () => {
    const message =
      "Calling tool 'index_data' with parameters: " +
      "chunking_config={'prompt': 'Return None if the answer is not True', 'strategy': None}";

    const result = prettify(message);

    expect(result).toContain('"prompt": "Return None if the answer is not True"');
    expect(result).toContain('"strategy": null');
  });

  it('salvages repr strings Python quoted with double quotes for their apostrophes', () => {
    const message =
      "Calling tool 'index_data' with parameters: whitelist={'mode': 'strict', 'note': \"don't stop\"}";

    const result = prettify(message);

    expect(result).toContain('"mode": "strict"');
    expect(result).toContain('"note": "don\'t stop"');
  });

  it('keeps a repr value verbatim when normalization cannot make it JSON', () => {
    const message = "Calling tool 'index_data' with parameters: whitelist={'broken': datetime(2020}";

    const result = prettify(message);

    expect(result).toContain("{'broken': datetime(2020}");
  });

  it('leaves plain messages untouched', () => {
    expect(prettify('just text')).toBe('just text');
  });
});

describe('enhanceToolkitData — indexes_count', () => {
  const indexableSchema = {
    properties: { selected_tools: { items: { enum: ['get_issue', 'index_data'] } } },
  };
  const plainSchema = { properties: { selected_tools: { items: { enum: ['get_issue'] } } } };
  const schemas = { jira: indexableSchema, outlook: plainSchema };

  const enhance = (toolkits, isMCP = false) => enhanceToolkitData(toolkits, schemas, {}, isMCP);

  it('defaults indexes_count to 0 for an indexable type without a backend count', () => {
    expect(enhance([{ type: 'jira', indexes_count: null }])[0].indexes_count).toBe(0);
    expect(enhance([{ type: 'jira' }])[0].indexes_count).toBe(0);
  });

  it('keeps the backend count when it is present', () => {
    expect(enhance([{ type: 'jira', indexes_count: 3 }])[0].indexes_count).toBe(3);
  });

  it('leaves indexes_count empty for a type without index tools', () => {
    expect(enhance([{ type: 'outlook', indexes_count: null }])[0].indexes_count).toBeNull();
    expect(enhance([{ type: 'unknown' }])[0].indexes_count).toBeUndefined();
  });

  it('leaves indexes_count empty for MCPs', () => {
    expect(enhance([{ type: 'jira' }], true)[0].indexes_count).toBeUndefined();
  });
});
