// The small label over a tile's number: 11 px, grey. Capitals on the Analytics tiles and the failed-calls strip.
export const tileLabelSx = ({ palette }) => ({
  color: palette.text.metrics || palette.text.disabled,
  fontSize: '0.6875rem',
  textTransform: 'uppercase',
});
