import { memo } from 'react';

import { Typography } from '@mui/material';

import ComplexityInfo from '@/[fsd]/features/settings/ui/complexity/components/ComplexityInfo';
import { InfoPopover, infoPopoverTextSx } from '@/[fsd]/shared/ui/info-popover';

import { ABOUT, PROJECT_QUALITY_TABS } from '../lib/constants/projectQuality.constants';

// The ⓘ of the header: what the open tab shows
const ProjectQualityAbout = memo(props => {
  const { tab } = props;
  const isComplexity = tab === PROJECT_QUALITY_TABS.complexity;
  const about = ABOUT[tab];

  return (
    <InfoPopover
      label={isComplexity ? 'About Complexity' : about.title}
      title={isComplexity ? 'How complexity is counted' : about.title}
      testIdPrefix="project-quality-about"
      autoOpen={false}
    >
      {isComplexity ? (
        <ComplexityInfo />
      ) : (
        about.lines.map(([term, text]) => (
          <Typography
            key={term ?? text}
            variant="bodySmall"
            sx={infoPopoverTextSx}
          >
            {term && <strong>{term}: </strong>}
            {text}
          </Typography>
        ))
      )}
    </InfoPopover>
  );
});

ProjectQualityAbout.displayName = 'ProjectQualityAbout';

export default ProjectQualityAbout;
