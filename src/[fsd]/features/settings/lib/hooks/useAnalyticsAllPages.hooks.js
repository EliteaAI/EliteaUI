import { useEffect, useMemo, useState } from 'react';

// The list endpoints give at most 100 rows a page. The tiles of a tab add up the whole period and the table sorts
// and searches in the browser, so the pages are read one after another until the last one (or the cap below).
export const ALL_PAGES_SIZE = 100;
export const ALL_PAGES_LIMIT = 10;

const EMPTY = { key: null, chunks: [], stamp: null };

// `useQuery` is one of the RTK Query list hooks; `args` has no limit or offset.
// `data` is null until every page of THESE arguments has arrived, so a half-read list is never shown.
// Once the list is complete only its last page stays subscribed. When that page is fetched again with the same
// arguments (Refresh, or a tag invalidation) the list is read again from the first page, so every page is up to date.
export const useAnalyticsAllPages = (useQuery, args, skip = false) => {
  const key = useMemo(() => JSON.stringify(args), [args]);
  const [state, setState] = useState(EMPTY);

  const chunks = state.key === key ? state.chunks : EMPTY.chunks;
  const total = chunks[0]?.total ?? 0;
  const complete =
    chunks.length > 0 && (chunks.length * ALL_PAGES_SIZE >= total || chunks.length >= ALL_PAGES_LIMIT);
  // Once complete, the last page stays subscribed (and cached)
  const pageIndex = complete ? chunks.length - 1 : chunks.length;

  const result = useQuery(
    { ...args, limit: ALL_PAGES_SIZE, offset: pageIndex * ALL_PAGES_SIZE },
    { skip: skip || !args.projectId },
  );
  const { currentData, isFetching, isError, fulfilledTimeStamp } = result;

  useEffect(() => {
    if (skip || isFetching || !currentData) return;
    setState(previous => {
      const base = previous.key === key ? previous : { key, chunks: [], stamp: null };
      // The page that stays subscribed was fetched again: a single page is replaced, a longer list starts over
      if (base.chunks.length === pageIndex + 1 && base.stamp !== fulfilledTimeStamp)
        return pageIndex === 0
          ? { key, chunks: [currentData], stamp: fulfilledTimeStamp }
          : { key, chunks: [], stamp: null };
      if (base.chunks.length !== pageIndex) return previous.key === key ? previous : base;
      return { key, chunks: [...base.chunks, currentData], stamp: fulfilledTimeStamp };
    });
  }, [skip, isFetching, currentData, fulfilledTimeStamp, key, pageIndex]);

  const data = useMemo(
    () =>
      complete
        ? {
            head: chunks[0],
            rows: chunks.flatMap(chunk => chunk.rows ?? []),
            total,
            truncated: chunks.length * ALL_PAGES_SIZE < total,
          }
        : null,
    [complete, chunks, total],
  );

  return { data, isFetching: !skip && !complete, isError };
};

// One list of the page for the selected range and the same number of days before it. The pair is kept with the
// arguments it was read for and given out only for them: while another project or range loads there is no pair, so
// the tab shows its loading state instead of the numbers of the project or range before.
export const useAnalyticsCollection = ({
  useQuery,
  args,
  previousArgs,
  skip = false,
  withPrevious = true,
}) => {
  const current = useAnalyticsAllPages(useQuery, args, skip);
  const before = useAnalyticsAllPages(useQuery, previousArgs, skip || !withPrevious);

  const key = useMemo(
    () => JSON.stringify([args, previousArgs, withPrevious]),
    [args, previousArgs, withPrevious],
  );
  const [last, setLast] = useState(null);
  useEffect(() => {
    if (current.data && (!withPrevious || before.data))
      setLast({ key, pair: { current: current.data, before: withPrevious ? before.data : null } });
  }, [key, current.data, before.data, withPrevious]);

  return {
    shown: last?.key === key ? last.pair : null,
    isFetching: current.isFetching || before.isFetching,
    isError: current.isError || before.isError,
  };
};
