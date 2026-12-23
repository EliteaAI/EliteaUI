import { describe, expect, it } from 'vitest';

import { getDefaultTools } from '../mcp.helpers';

describe('getDefaultTools', () => {
  it('selects every tool when none must be switched on', () => {
    expect(getDefaultTools({ args_schemas: { read: {}, write: {} } })).toEqual(['read', 'write']);
    expect(getDefaultTools({ items: { enum: ['read'] } })).toEqual(['read']);
    expect(getDefaultTools(undefined)).toEqual([]);
  });

  it('leaves out the tools the schema marks as opt-in', () => {
    const schema = { args_schemas: { read: {}, graph_request: {} }, opt_in_tools: ['graph_request'] };

    expect(getDefaultTools(schema)).toEqual(['read']);
  });
});
