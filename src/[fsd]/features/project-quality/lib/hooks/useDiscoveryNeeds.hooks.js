import { useMemo } from 'react';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

import { DISCOVERY_NEEDS } from '../constants/projectQuality.constants';

const { CHECK_STATES, DEFAULT_SORT } = DiscoverabilityConstants;

const askFor = (projectId, item) => ({
  projectId,
  kind: item.kind,
  check: CHECK_STATES.needsRework,
  search: '',
  ...DEFAULT_SORT,
  limit: 1,
  offset: 0,
});

// The «What needs you» chips of Discoverability: one only when some entity of its kind needs rework, so a chip never
// leads to an empty table. The server counts only by check, not by kind, so each chip asks for one row of its own.
// The chip in use stays, so it can be taken off.
export const useDiscoveryNeeds = ({ activeId }) => {
  const projectId = useSelectedProjectId();
  const options = { skip: !projectId, refetchOnMountOrArgChange: true };
  // one call per chip, in the order of DISCOVERY_NEEDS (a fixed list, so the hooks keep their order)
  const [agent, pipeline, skill, toolkit, mcp] = DISCOVERY_NEEDS;
  const found = [
    useDiscoveryChecksQuery(askFor(projectId, agent), options).currentData?.total,
    useDiscoveryChecksQuery(askFor(projectId, pipeline), options).currentData?.total,
    useDiscoveryChecksQuery(askFor(projectId, skill), options).currentData?.total,
    useDiscoveryChecksQuery(askFor(projectId, toolkit), options).currentData?.total,
    useDiscoveryChecksQuery(askFor(projectId, mcp), options).currentData?.total,
  ];

  return useMemo(
    () => DISCOVERY_NEEDS.filter((item, index) => item.id === activeId || found[index] > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, ...found],
  );
};
