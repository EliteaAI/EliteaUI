// Every row of a paged list: pages of 100 asked one after another until the answer's total, as ComplexityContainer's
// export does (fetchAllRows). The Overview tile of Complexity counts its labels over all of them, and the workbook
// takes all of them. Kept while the arguments stay the same; null while loading.
import { useEffect, useState } from 'react';

import { useStore } from 'react-redux';

import { EXPORT_PAGE_SIZE } from './projectQuality.constants';

export const fetchAllRows = async (dispatch, endpoint, args) => {
  const rows = [];
  let total = Infinity;
  let first = null;
  while (rows.length < total) {
    const subscription = dispatch(
      endpoint.initiate({ ...args, limit: EXPORT_PAGE_SIZE, offset: rows.length }, { forceRefetch: true }),
    );
    try {
      const page = await subscription.unwrap();
      first = first ?? page;
      total = page?.total ?? 0;
      if (!page?.rows?.length) break;
      rows.push(...page.rows);
    } finally {
      subscription.unsubscribe();
    }
  }
  return { ...first, rows };
};

export const useAllRows = (endpoint, args, skip) => {
  const store = useStore();
  const [result, setResult] = useState(null);
  const key = JSON.stringify(args);
  useEffect(() => {
    if (skip) return undefined;
    let alive = true;
    setResult(null);
    fetchAllRows(store.dispatch, endpoint, JSON.parse(key))
      .then(answer => alive && setResult(answer))
      .catch(() => alive && setResult({ error: true, rows: [] }));
    return () => {
      alive = false;
    };
  }, [endpoint, key, skip, store]);
  return result;
};
