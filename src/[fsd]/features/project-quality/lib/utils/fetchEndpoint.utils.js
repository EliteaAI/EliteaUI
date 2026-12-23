import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';

const { EXPORT_PAGE_SIZE } = ComplexityConstants;

// One answer of an RTK Query endpoint, read fresh (not from the cache) outside a component
export const fetchEndpoint = async (dispatch, endpoint, args) => {
  const subscription = dispatch(endpoint.initiate(args, { forceRefetch: true }));
  try {
    return await subscription.unwrap();
  } finally {
    subscription.unsubscribe();
  }
};

// Every row of a paged list: pages asked one after another until the answer's total. The first page's other fields
// (meta, counts) come back with the rows.
export const fetchAllRows = async (dispatch, endpoint, args) => {
  const rows = [];
  let total = Infinity;
  let first = null;
  while (rows.length < total) {
    const page = await fetchEndpoint(dispatch, endpoint, {
      ...args,
      limit: EXPORT_PAGE_SIZE,
      offset: rows.length,
    });
    first = first ?? page;
    total = page?.total ?? 0;
    if (!page?.rows?.length) break;
    rows.push(...page.rows);
  }
  return { ...first, rows };
};
