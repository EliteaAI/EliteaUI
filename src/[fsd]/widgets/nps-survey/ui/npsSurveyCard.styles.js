/**
 * The frame, the scroll box, the score row and the buttons that the step card and the one-card layout share.
 * @type {MuiSx}
 */
export const npsSurveyCardStyles = {
  card: ({ palette }) => ({
    position: 'relative',
    paddingTop: '1rem',
    paddingBottom: '1.5rem',
    paddingLeft: '1.5rem',
    paddingRight: '1.5rem',
    borderRadius: '1rem',
    background: palette.components.npsSurvey.background,
    border: `0.0625rem solid ${palette.components.npsSurvey.border}`,
    width: '100%',
    boxSizing: 'border-box',
    // The questions scroll and the buttons stay visible, even in a short window
    maxHeight: 'calc(100vh - 3rem)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  }),
  scrollArea: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
    // room for the keyboard focus ring of the answers
    padding: '0.25rem',
    margin: '-0.25rem',
  },
  title: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
    color: palette.text.alwaysDark,
    textAlign: 'center',
    width: '100%',
  }),
  scoresSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    width: '100%',
  },
  scoresRow: {
    display: 'flex',
    gap: '0.25rem',
    flexWrap: 'wrap',
  },
  labelsRow: {
    display: 'flex',
    justifyContent: 'space-between',
    width: '100%',
  },
  actionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    alignItems: 'center',
    width: '100%',
  },
  notNowBtn: ({ palette }) => ({
    background: palette.components.npsSurvey.button.secondary.default,
    color: palette.text.alwaysDark,
    '&:hover': {
      background: palette.components.npsSurvey.button.secondary.hover,
    },
    '&:active': {
      background: palette.components.npsSurvey.button.secondary.pressed,
      border: 'none',
    },
  }),
  submitBtn: ({ palette }) => ({
    background: palette.components.npsSurvey.button.primary.default,
    color: palette.text.alwaysWhite,
    '&:hover': {
      background: palette.components.npsSurvey.button.primary.hover,
    },
    '&:active': {
      background: palette.components.npsSurvey.button.primary.pressed,
    },
    '&:disabled': {
      background: palette.components.npsSurvey.button.primary.disabled,
      color: palette.text.alwaysWhite,
    },
  }),
};
