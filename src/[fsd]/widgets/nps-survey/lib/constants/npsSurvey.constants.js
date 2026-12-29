export const NPS_THANK_YOU_DELAY_MS = 3000;
export const FADE_TIMEOUT = 400;

export const PHASE = {
  idle: 'idle',
  active: 'active',
  thankyou: 'thankyou',
  hidden: 'hidden',
};

export const QUESTION_TYPE = {
  slider: 'slider',
  radio: 'radio',
  checkbox: 'checkbox',
  text: 'open',
};

// Same strings as the platform banner placements and the admin survey form
export const SURVEY_PLACEMENT = {
  top: 'top',
  center: 'center',
  bottomRight: 'bottom_right',
};

export const DEFAULT_SURVEY_PLACEMENT = SURVEY_PLACEMENT.bottomRight;

export const NPS_LAYOUT = 'nps';
export const NPS_SCORE_MIN = 0;
export const NPS_SCORE_MAX = 10;

export const DEFAULT_REASON_MAX_LENGTH = 600;

export const SCORE_BAND = {
  low: 'low',
  mid: 'mid',
  high: 'high',
};

export const NPS_MORE_QUESTIONS_ANNOUNCEMENT = 'More questions are shown below. All of them are optional.';
export const NPS_SUBMIT_ERROR_MESSAGE = 'Your feedback was not sent. Try again.';

// Read by screen readers only (the @mui/utils visuallyHidden rule, in rem)
export const VISUALLY_HIDDEN = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '0.0625rem',
  margin: '-0.0625rem',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '0.0625rem',
};
