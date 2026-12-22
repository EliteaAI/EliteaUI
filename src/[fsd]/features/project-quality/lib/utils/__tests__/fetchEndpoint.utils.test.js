import { describe, expect, it, vi } from 'vitest';

import { fetchAllRows, fetchEndpoint } from '../fetchEndpoint.utils';

const makeEndpoint = pages => {
  const unsubscribe = vi.fn();
  const initiate = vi.fn(args => ({
    unwrap: () => Promise.resolve(pages[args.offset / 100] ?? { rows: [], total: 0 }),
    unsubscribe,
  }));
  return { initiate, unsubscribe };
};
const dispatch = action => action;

describe('fetchEndpoint', () => {
  it('reads one fresh answer and lets go of the subscription', async () => {
    const endpoint = makeEndpoint([{ rows: [1], total: 1 }]);
    const answer = await fetchEndpoint(dispatch, endpoint, { offset: 0 });
    expect(answer).toEqual({ rows: [1], total: 1 });
    expect(endpoint.initiate).toHaveBeenCalledWith({ offset: 0 }, { forceRefetch: true });
    expect(endpoint.unsubscribe).toHaveBeenCalled();
  });

  it('lets go of the subscription when the request fails', async () => {
    const unsubscribe = vi.fn();
    const endpoint = { initiate: () => ({ unwrap: () => Promise.reject(new Error('x')), unsubscribe }) };
    await expect(fetchEndpoint(dispatch, endpoint, {})).rejects.toThrow('x');
    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe('fetchAllRows', () => {
  it("asks pages of 100 one after another until the total, keeping the first answer's other fields", async () => {
    const endpoint = makeEndpoint([
      { rows: Array.from({ length: 100 }, (_, index) => index), total: 130, meta: { as_of: 'x' } },
      { rows: Array.from({ length: 30 }, (_, index) => 100 + index), total: 130 },
    ]);
    const answer = await fetchAllRows(dispatch, endpoint, { projectId: 3 });
    expect(answer.rows).toHaveLength(130);
    expect(answer.meta).toEqual({ as_of: 'x' });
    expect(endpoint.initiate.mock.calls.map(([args]) => [args.limit, args.offset])).toEqual([
      [100, 0],
      [100, 100],
    ]);
  });

  it('stops on an empty page', async () => {
    const endpoint = makeEndpoint([{ rows: [], total: 5 }]);
    expect((await fetchAllRows(dispatch, endpoint, {})).rows).toEqual([]);
    expect(endpoint.initiate).toHaveBeenCalledTimes(1);
  });
});
