import { memo } from 'react';

import { PROJECT_QUALITY_TABS } from '../lib/constants/projectQuality.constants';
import QualityOverview from './QualityOverview';
import QualityComplexity from './complexity/QualityComplexity';
import QualityDiscoverability from './discoverability/QualityDiscoverability';
import QualityMonitoring from './monitoring/QualityMonitoring';

// The open tab's body
const ProjectQualityContent = memo(props => {
  const { tab, tabIds, slot, canManage, onOpenTab } = props;

  switch (tab) {
    case PROJECT_QUALITY_TABS.monitoring:
      return <QualityMonitoring slot={slot} />;
    case PROJECT_QUALITY_TABS.complexity:
      return <QualityComplexity slot={slot} />;
    case PROJECT_QUALITY_TABS.discoverability:
      return <QualityDiscoverability />;
    default:
      return (
        <QualityOverview
          tabIds={tabIds}
          canManage={canManage}
          onOpenTab={onOpenTab}
        />
      );
  }
});

ProjectQualityContent.displayName = 'ProjectQualityContent';

export default ProjectQualityContent;
