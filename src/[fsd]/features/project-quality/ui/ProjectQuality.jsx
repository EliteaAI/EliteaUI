import { memo, useCallback, useMemo, useState } from 'react';

import { useSearchParams } from 'react-router-dom';

import { Box, CircularProgress } from '@mui/material';

import { useCanManageProjectSettings } from '@/[fsd]/features/settings/lib/hooks';
import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';

import { buildTabSearch } from '../lib/helpers/projectQuality.helpers';
import { useProjectQualityTabs } from '../lib/hooks/useProjectQualityTabs.hooks';
import ProjectQualityContent from './ProjectQualityContent';
import ProjectQualityExportButton from './ProjectQualityExportButton';
import ProjectQualityHeader from './ProjectQualityHeader';
import ProjectQualityTabs from './ProjectQualityTabs';

// One Settings page in place of Complexity, Monitoring and Discoverability: a header (the open tab's controls, Export,
// ⓘ), the tabs, and the tab. The open tab and its list state live in the address.
const ProjectQuality = memo(() => {
  const [, setSearchParams] = useSearchParams();
  const { tabs, tab, isLoading } = useProjectQualityTabs();
  const { canManageSettings } = useCanManageProjectSettings();
  // The header's place for the open tab's controls: a state, so the tab renders into it once it exists
  const [slot, setSlot] = useState(null);
  const tabIds = useMemo(() => tabs.map(item => item.id), [tabs]);
  const styles = projectQualityStyles();

  // A tab starts from its own address: the other tabs' list state is dropped; `filters` carry what to filter it by
  const handleOpenTab = useCallback(
    ({ tab: next, ...filters }) => setSearchParams(buildTabSearch(next, filters)),
    [setSearchParams],
  );
  const handleTabChange = useCallback(next => handleOpenTab({ tab: next }), [handleOpenTab]);

  return (
    <DrawerPage data-testid="project-quality-page">
      <ProjectQualityHeader
        tab={tab}
        slotRef={setSlot}
        exportButton={isLoading ? null : <ProjectQualityExportButton tabIds={tabIds} />}
      />
      {isLoading ? (
        <Box sx={styles.loading}>
          <CircularProgress size="1.5rem" />
        </Box>
      ) : (
        <>
          <ProjectQualityTabs
            tabs={tabs}
            value={tab}
            onChange={handleTabChange}
          />
          <Box sx={styles.content}>
            <ProjectQualityContent
              tab={tab}
              tabIds={tabIds}
              slot={slot}
              canManage={canManageSettings}
              onOpenTab={handleOpenTab}
            />
          </Box>
        </>
      )}
    </DrawerPage>
  );
});

ProjectQuality.displayName = 'ProjectQuality';

/** @type {MuiSx} */
const projectQualityStyles = () => ({
  content: { flex: 1, overflow: 'auto', padding: '1.5rem' },
  loading: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' },
});

export default ProjectQuality;
