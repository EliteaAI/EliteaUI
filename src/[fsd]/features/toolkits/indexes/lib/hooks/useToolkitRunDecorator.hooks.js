import { useMemo } from 'react';

import { buildRunHistoryRowDecorator } from '@/[fsd]/features/toolkits/indexes/lib/helpers/indexRunRow.helpers';
import { decorateMcpRow } from '@/[fsd]/features/toolkits/indexes/lib/helpers/mcpRunRow.helpers';

/** Labels the rows of a toolkit or MCP run, for its list and for the page of one run. */
export const useToolkitRunDecorator = ({ isMCP, indexRunLookup, isIndexRunsLoading }) =>
  useMemo(
    () =>
      isMCP
        ? decorateMcpRow
        : buildRunHistoryRowDecorator({ lookup: indexRunLookup, isLookupReady: !isIndexRunsLoading }),
    [isMCP, indexRunLookup, isIndexRunsLoading],
  );
