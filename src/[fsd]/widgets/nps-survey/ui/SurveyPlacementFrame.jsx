import { memo } from 'react';

import { SURVEY_PLACEMENT } from '../lib/constants';
import SurveyCenterFrame from './SurveyCenterFrame';
import SurveyCornerFrame from './SurveyCornerFrame';
import SurveyTopFrame from './SurveyTopFrame';

const PLACEMENT_FRAMES = {
  [SURVEY_PLACEMENT.top]: SurveyTopFrame,
  [SURVEY_PLACEMENT.center]: SurveyCenterFrame,
  [SURVEY_PLACEMENT.bottomRight]: SurveyCornerFrame,
};

/** Puts the survey card (or the thank-you message) in the place chosen for the survey. */
const SurveyPlacementFrame = memo(props => {
  const { placement, open, children } = props;

  const Frame = PLACEMENT_FRAMES[placement] ?? SurveyCornerFrame;

  return <Frame open={open}>{children}</Frame>;
});

SurveyPlacementFrame.displayName = 'SurveyPlacementFrame';

export default SurveyPlacementFrame;
