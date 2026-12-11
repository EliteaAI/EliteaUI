/** @type {MuiSx} */
export const sensitiveCardStyles = {
  sensitiveContainer: ({ palette }) => ({
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    padding: '0.625rem 0.75rem',
    gap: '0.375rem',
    borderRadius: '0.625rem',
    background: palette.background.surface.interactive.active,
    border: `0.0625rem solid ${palette.warning.main}`,
    alignItems: 'flex-start',
  }),
  sensitiveTitle: ({ palette }) => ({
    fontSize: '0.875rem',
    fontWeight: 600,
    lineHeight: '1.25rem',
    color: palette.warning.main,
  }),
  sensitiveActionBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.125rem',
  },
  sensitiveActionLabel: ({ palette }) => ({
    fontSize: '0.75rem',
    fontWeight: 400,
    color: palette.text.secondary,
  }),
  sensitiveActionName: ({ palette }) => ({
    fontSize: '0.875rem',
    fontWeight: 600,
    color: palette.text.primary,
  }),
  sensitivePolicy: ({ palette }) => ({
    fontSize: '0.8125rem',
    fontWeight: 400,
    lineHeight: '1.25rem',
    color: palette.text.secondary,
    fontStyle: 'italic',
  }),
  buttonContainer: {
    display: 'flex',
    gap: '0.625rem',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  buttonIcon: {
    '& .MuiButton-startIcon': {
      color: 'white',
    },
  },
};
